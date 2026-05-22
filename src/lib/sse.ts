// ─── SSE helpers ──────────────────────────────────────────────────────────────
// Server-side: encode events into the wire format.
// Client-side: parse raw SSE text into typed events.

const enc = new TextEncoder();

/**
 * Encode a single SSE event as bytes.
 * Format:  event: <name>\ndata: <json>\n\n
 */
export function sseBytes(event: string, data: unknown): Uint8Array {
  return enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

// ─── Client-side parser ───────────────────────────────────────────────────────

export interface ParsedEvent {
  event: string;
  data: unknown;
}

/**
 * Parse a raw SSE buffer string into discrete events.
 * Returns { events, remainder } where remainder is any incomplete trailing chunk
 * that should be prepended to the next read.
 */
export function parseSseChunk(raw: string): {
  events: ParsedEvent[];
  remainder: string;
} {
  const events: ParsedEvent[] = [];
  let buf = raw;

  let sep: number;
  while ((sep = buf.indexOf('\n\n')) !== -1) {
    const block = buf.slice(0, sep);
    buf = buf.slice(sep + 2);

    const evMatch = block.match(/^event: (.+)$/m);
    const dataMatch = block.match(/^data: (.+)$/m);
    if (!evMatch || !dataMatch) continue;

    try {
      events.push({ event: evMatch[1], data: JSON.parse(dataMatch[1]) });
    } catch {
      // Malformed JSON — skip silently
    }
  }

  return { events, remainder: buf };
}
