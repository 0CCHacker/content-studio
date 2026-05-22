import { NextRequest } from 'next/server';
import { getVertex, MODEL_ID } from '@/lib/vertex';
import { checkRate, getClientIp } from '@/lib/ratelimit';
import { GenerateSchema } from '@/lib/schema';
import { buildPrompt } from '@/lib/prompt';
import { sseBytes } from '@/lib/sse';
import { TOKEN_CAPS } from '@/lib/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  // ── 1. Rate limit ──────────────────────────────────────────────────────────
  const ip = getClientIp(req);
  const rl = await checkRate(ip);
  if (!rl.ok) {
    return new Response(
      JSON.stringify({
        error: `Daily generation limit reached (30/day). Try again after ${new Date(rl.resetMs).toUTCString()}.`,
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } },
    );
  }

  // ── 2. Parse + validate input ──────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const parsed = GenerateSchema.safeParse(body);
  if (!parsed.success) {
    const messages = parsed.error.issues.map((i) => i.message).join(', ');
    return new Response(JSON.stringify({ error: messages }), {
      status: 422,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { brief, contentType, tone, length } = parsed.data;

  // ── 3. Build prompt ────────────────────────────────────────────────────────
  const { systemInstruction, userMessage } = buildPrompt(brief, contentType, tone, length);
  const maxOutputTokens = TOKEN_CAPS[length];

  // ── 4. Stream from Gemini via SSE ──────────────────────────────────────────
  const readable = new ReadableStream({
    async start(controller) {
      try {
        const vertex = getVertex();
        const model = vertex.getGenerativeModel({
          model: MODEL_ID,
          generationConfig: {
            maxOutputTokens,
            temperature: 0.8,
          },
          systemInstruction: {
            role: 'system',
            parts: [{ text: systemInstruction }],
          },
        });

        const streamResult = await model.generateContentStream({
          contents: [{ role: 'user', parts: [{ text: userMessage }] }],
        });

        for await (const chunk of streamResult.stream) {
          const text = chunk.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
          if (text) {
            controller.enqueue(sseBytes('delta', text));
          }
        }

        controller.enqueue(sseBytes('done', {}));
      } catch (err) {
        // Do not leak stack traces to the client — log server-side only
        console.error('[generate] stream error:', err instanceof Error ? err.message : err);
        controller.enqueue(sseBytes('error', { message: 'Content generation failed. Please try again.' }));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
