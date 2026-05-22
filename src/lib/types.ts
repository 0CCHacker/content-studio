// ─── Domain types ────────────────────────────────────────────────────────────

export type ContentType = 'blog' | 'product' | 'social';
export type Tone = 'professional' | 'friendly' | 'bold' | 'playful';
export type Length = 'short' | 'medium' | 'long';

export interface GenerateInput {
  brief: string;
  contentType: ContentType;
  tone: Tone;
  length: Length;
}

// ─── SSE event shapes ─────────────────────────────────────────────────────────

export type SseEvent =
  | { type: 'delta'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

// ─── Token caps per length ────────────────────────────────────────────────────

export const TOKEN_CAPS: Record<Length, number> = {
  short: 512,
  medium: 1024,
  long: 2048,
};
