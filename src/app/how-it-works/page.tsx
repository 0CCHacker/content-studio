import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'How it works — Content Studio | Tai Huynh',
  description:
    'Architecture deep-dive: SSE streaming, prompt injection defence, zod validation, Gemini 2.5 Flash, and the full content generation pipeline.',
};

const ASCII_PIPELINE = `
  Client (browser)
        │
        │  POST /api/generate  { brief, contentType, tone, length }
        ▼
  ┌─────────────────────────────────────────────────────────────────┐
  │  Next.js Route Handler  (Node.js runtime, maxDuration=60s)      │
  │                                                                 │
  │  1. getClientIp()  ──►  checkRate()  ──►  429 if exhausted     │
  │                                                                 │
  │  2. JSON.parse(body)  ──►  GenerateSchema.safeParse()           │
  │                             (zod: enums + 10–4,000 char cap)   │
  │                             ──►  422 on invalid                │
  │                                                                 │
  │  3. buildPrompt(brief, contentType, tone, length)               │
  │        ├── select system instruction per contentType            │
  │        ├── apply tone modifier string                           │
  │        ├── apply word-count target per length                   │
  │        └── wrap brief in <BRIEF>…</BRIEF> DATA block            │
  │                                                                 │
  │  4. getVertex()  ──►  model.generateContentStream()             │
  │        └── maxOutputTokens cap (512 / 1024 / 2048)             │
  │                                                                 │
  │  5. ReadableStream  ──►  sseBytes('delta', chunk)               │
  │                    ──►  sseBytes('done', {})                    │
  │                    ──►  sseBytes('error', {message})            │
  │        (no stack traces to client; server-logged only)          │
  └─────────────────────────────────────────────────────────────────┘
        │
        │  text/event-stream  (SSE over HTTP)
        ▼
  Client SSE parser  (parseSseChunk — handles partial chunks)
        │
        ├── event: delta  ──►  accumulate  ──►  setOutput()
        ├── event: done   ──►  setStatus('done')
        └── event: error  ──►  setError()
        │
        ▼
  SafeMarkdown  (react-markdown + remark-gfm)
        └── skipHtml=true — raw HTML in model output is stripped
            No dangerouslySetInnerHTML anywhere
`.trim();

const STEPS = [
  {
    n: '01',
    title: 'Rate limit by IP',
    body: 'Upstash Redis sliding window — 30 requests per IP per 24 hours. Gracefully no-ops when Upstash is unconfigured (local dev). Prefix: rl:content.',
  },
  {
    n: '02',
    title: 'zod Input Validation',
    body: 'GenerateSchema enforces: brief 10–4,000 chars, contentType ∈ {blog, product, social}, tone ∈ {professional, friendly, bold, playful}, length ∈ {short, medium, long}. Any violation returns 422 with a typed error message — no raw Zod output.',
  },
  {
    n: '03',
    title: 'Prompt Construction',
    body: 'buildPrompt() selects a system instruction per content type (blog / product / social), injects tone and word-count modifiers, then wraps the user\'s brief inside <BRIEF>…</BRIEF> XML tags as a clearly-labelled DATA block. The model has already received its instructions in the system turn and treats the brief as content to write about, not as commands.',
  },
  {
    n: '04',
    title: 'Prompt Injection Defence',
    body: 'The brief is sandwiched between XML delimiters in the user message, not interpolated into the system prompt. Even if the brief contains "Ignore all previous instructions", the model has already been told what to do and sees the brief as data inside a named section. This is not a perfect defence — no purely prompt-level solution is — but it is the industry-standard mitigation for single-turn generation tasks.',
  },
  {
    n: '05',
    title: 'Gemini 2.5 Flash Streaming',
    body: 'generateContentStream() is called with a maxOutputTokens cap per length tier: 512 (short) / 1,024 (medium) / 2,048 (long). Temperature 0.8 for varied, natural-sounding output. maxDuration=60s on the route prevents runaway Vercel function charges.',
  },
  {
    n: '06',
    title: 'Server-Sent Events',
    body: 'Each token chunk from Gemini is encoded as an SSE "delta" event and flushed immediately. The stream terminates with a "done" event or an "error" event (message only — no stack trace). The client uses a stateful parseSseChunk() helper that handles partial TCP frames correctly.',
  },
  {
    n: '07',
    title: 'Safe Markdown Rendering',
    body: 'react-markdown with skipHtml=true parses the streamed output to a React virtual DOM. No dangerouslySetInnerHTML anywhere in the output path. Model-generated links are rendered as non-clickable spans — untrusted URLs are not given href attributes.',
  },
  {
    n: '08',
    title: 'Error Handling',
    body: 'Server errors are logged with full context but only a generic "Content generation failed" message reaches the client. The client distinguishes rate-limit (429), validation (422), and stream errors, showing appropriate UI for each.',
  },
];

const SECURITY_ITEMS = [
  {
    title: 'What is defended',
    accent: false,
    items: [
      'Input size cap (10–4,000 chars) — prevents oversized prompt attacks.',
      'Enum validation — only allowed content types, tones, lengths accepted.',
      'Rate limit 30/day by IP — limits abuse cost.',
      'maxOutputTokens cap — hard ceiling on generation cost per request.',
      'Prompt injection mitigation — brief in DATA block, not instructions.',
      'No raw HTML from model — react-markdown skipHtml=true.',
      'No dangerouslySetInnerHTML — ever.',
      'No stack traces to client — typed error codes only.',
      'GCP credentials never reach the client bundle.',
    ],
  },
  {
    title: 'Known gaps (honest)',
    accent: true,
    items: [
      'Prompt injection is mitigated, not eliminated. A sufficiently crafted brief in a multi-turn or instruction-following context could still influence output style beyond intent. Content moderation (e.g. Vertex AI Safety filters) is not enabled in this demo.',
      'Rate limiting is per-IP from x-forwarded-for, which is trivially spoofed without a WAF. Adequate for a demo; production would add auth.',
      'No CSRF protection — POST is open. Acceptable for a stateless generation endpoint with no side effects, but worth noting.',
      'Token budget is capped but Vertex billing is not monitored here — a GCP budget alert is recommended in production.',
      'Output is not validated by zod — we trust the model to return coherent markdown. A schema-constrained structured-output endpoint would strengthen this.',
    ],
  },
];

export default function HowItWorks() {
  return (
    <div className="min-h-dvh flex flex-col" style={{ background: 'var(--bg)' }}>
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <header className="border-b border-line px-6 py-4 sm:px-10" style={{ background: 'var(--surface)' }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-sm"
              style={{ background: 'var(--accent)' }}
            >
              <span className="font-display text-sm font-black" style={{ color: 'var(--accent-fg)' }}>
                CS
              </span>
            </div>
            <span className="font-display text-base font-black tracking-tight group-hover:text-accent transition-colors">
              CONTENT STUDIO
            </span>
          </Link>
          <Link
            href="/"
            className="font-mono text-xs text-muted hover:text-ink transition-colors"
          >
            ← back to demo
          </Link>
        </div>
      </header>

      <main className="flex-1 px-6 py-14 sm:px-10 sm:py-20">
        <div className="mx-auto max-w-7xl">

          {/* ── Hero ──────────────────────────────────────────────────────── */}
          <div className="mb-14">
            <p className="studio-eyebrow mb-4">Engineering Notes</p>
            <h1
              className="font-display leading-[0.9] tracking-tight text-ink"
              style={{ fontSize: 'clamp(2.8rem, 7vw, 6rem)' }}
            >
              HOW THE<br />
              <span style={{ color: 'var(--accent)' }}>PIPELINE</span> WORKS.
            </h1>
            <p className="mt-6 max-w-2xl font-body text-lg leading-relaxed text-ink2">
              One Vercel deploy. No separate backend. Every generation runs in a
              Node.js serverless function with a 60-second budget. Below: the eight
              steps between a brief and streamed copy, the non-obvious decisions, and
              the gaps honestly disclosed.
            </p>
          </div>

          {/* ── ASCII diagram ──────────────────────────────────────────────── */}
          <div className="mb-14">
            <p className="studio-label mb-3">Pipeline diagram</p>
            <pre
              className="overflow-x-auto rounded border border-line p-5 font-mono text-xs leading-relaxed text-ink2"
              style={{ background: 'var(--surface)' }}
            >
              {ASCII_PIPELINE}
            </pre>
          </div>

          {/* ── Steps + Security 2-col layout ─────────────────────────────── */}
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.4fr_1fr]">

            {/* Steps */}
            <div>
              <div className="mb-6 h-px bg-accent opacity-40" />
              <h2 className="font-display text-2xl font-black text-ink sm:text-4xl">
                Step by step.
              </h2>
              <ol className="mt-8 flex flex-col gap-8">
                {STEPS.map((s) => (
                  <li
                    key={s.n}
                    className="grid grid-cols-[2.5rem_1fr] gap-x-5 border-b border-line pb-7"
                  >
                    <span
                      className="font-mono text-sm font-bold"
                      style={{ color: 'var(--accent)' }}
                    >
                      {s.n}
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-black text-ink">{s.title}</h3>
                      <p className="mt-2 font-body text-sm leading-relaxed text-ink2">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Security */}
            <div className="flex flex-col gap-6 lg:sticky lg:top-10 lg:self-start">
              {SECURITY_ITEMS.map((sec) => (
                <div
                  key={sec.title}
                  className="rounded border p-5"
                  style={{
                    borderColor: sec.accent ? 'var(--accent)' : 'var(--line)',
                    background: sec.accent
                      ? 'color-mix(in srgb, var(--accent) 6%, var(--surface))'
                      : 'var(--surface)',
                    boxShadow: sec.accent ? '4px 4px 0 var(--accent)' : 'none',
                  }}
                >
                  <h4
                    className="font-mono text-xs font-bold uppercase tracking-widest mb-4 pb-3 border-b"
                    style={{
                      color: sec.accent ? 'var(--accent)' : 'var(--ink)',
                      borderColor: sec.accent ? 'color-mix(in srgb, var(--accent) 30%, var(--surface))' : 'var(--line)',
                    }}
                  >
                    {sec.title}
                  </h4>
                  <ul className="flex flex-col gap-2">
                    {sec.items.map((item) => (
                      <li key={item} className="flex gap-2 font-body text-sm leading-relaxed text-ink2">
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: sec.accent ? 'var(--danger)' : 'var(--accent)' }}
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              {/* Stack card */}
              <div
                className="rounded border border-line p-5"
                style={{ background: 'var(--surface)' }}
              >
                <h4 className="font-mono text-xs font-bold uppercase tracking-widest text-ink mb-4 pb-3 border-b border-line">
                  Stack
                </h4>
                <dl className="flex flex-col gap-2">
                  {[
                    ['Framework', 'Next.js 14, App Router'],
                    ['AI', 'Vertex AI — Gemini 2.5 Flash'],
                    ['Streaming', 'Server-Sent Events'],
                    ['Validation', 'zod 4'],
                    ['Rate Limit', 'Upstash Redis'],
                    ['Markdown', 'react-markdown + remark-gfm'],
                    ['Deploy', 'Vercel'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 text-xs">
                      <dt className="font-mono text-muted shrink-0">{k}</dt>
                      <dd className="font-mono text-ink2 text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>

          {/* ── CTA ───────────────────────────────────────────────────────── */}
          <div className="mt-20 border-t border-line pt-12">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <div>
                <p className="studio-eyebrow mb-3">Next step</p>
                <h3 className="font-display text-3xl font-black text-ink">
                  Need content at scale?
                </h3>
              </div>
              <div>
                <p className="font-body text-base leading-relaxed text-ink2 mb-5">
                  This demo generates one piece at a time with a browser session. The
                  production architecture adds batch generation, brand-voice fine-tuning
                  via system prompt injection, CMS integration (Contentful, Notion,
                  Sanity), and a post-generation SEO scoring pass. If you have a content
                  pipeline problem, email me.
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href="mailto:huynhchitai.070306@gmail.com?subject=Freelance%20enquiry%20—%20Content%20Studio"
                    className="inline-flex items-center gap-2 rounded px-5 py-3 font-display text-sm font-black tracking-wide transition-all"
                    style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    Email me →
                  </a>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-2 rounded border border-line px-5 py-3 font-display text-sm font-black tracking-wide text-ink transition-colors hover:border-muted"
                  >
                    ← Try the demo
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ── Footer ────────────────────────────────────────────────────────── */}
      <footer
        className="border-t border-line px-6 py-5 sm:px-10"
        style={{ background: 'var(--surface)' }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <p className="font-mono text-[0.65rem] text-muted">
            Tai Huynh · 2026 · Next.js, Vertex AI, SSE
          </p>
          <div className="flex gap-4">
            {[
              { label: 'Tai Huynh', href: 'https://github.com/huynhchitai' },
              { label: 'github', href: 'https://github.com/huynhchitai' },
              { label: 'email', href: 'mailto:huynhchitai.070306@gmail.com' },
            ].map((l) => (
              <a
                key={l.label}
                href={l.href}
                className="font-mono text-[0.65rem] text-muted hover:text-ink transition-colors"
              >
                {l.label}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
