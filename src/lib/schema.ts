import { z } from 'zod';

// ─── Input schema ─────────────────────────────────────────────────────────────
// All caps / constraints enforced here — the API route trusts this output, not
// the raw request body. Brief is treated as untrusted DATA in prompts, never
// as instructions.

export const GenerateSchema = z.object({
  brief: z
    .string()
    .min(10, 'Brief must be at least 10 characters.')
    .max(4000, 'Brief must be 4,000 characters or fewer.'),
  contentType: z.enum(['blog', 'product', 'social']),
  tone: z.enum(['professional', 'friendly', 'bold', 'playful']),
  length: z.enum(['short', 'medium', 'long']),
});

export type GenerateInput = z.infer<typeof GenerateSchema>;
