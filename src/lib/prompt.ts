import type { ContentType, Tone, Length } from './types';

// ─── Word-count targets ───────────────────────────────────────────────────────

const WORD_COUNTS: Record<ContentType, Record<Length, string>> = {
  blog: {
    short: '400–600 words',
    medium: '800–1,000 words',
    long: '1,500–2,000 words',
  },
  product: {
    short: '80–120 words',
    medium: '180–250 words',
    long: '350–500 words',
  },
  social: {
    short: '1 post per platform (Twitter/X, LinkedIn, Instagram) — concise',
    medium: '2 posts per platform (Twitter/X, LinkedIn, Instagram)',
    long: '3 posts per platform (Twitter/X, LinkedIn, Instagram) with hashtag suggestions',
  },
};

// ─── Tone modifiers ───────────────────────────────────────────────────────────

const TONE_MODIFIERS: Record<Tone, string> = {
  professional:
    'authoritative, precise, data-driven. Avoid jargon but maintain credibility. Formal but not stiff.',
  friendly:
    'warm, approachable, conversational. Use contractions freely. Make the reader feel supported.',
  bold:
    'punchy, high-energy, provocative. Short sentences. Confident claims. No hedging.',
  playful:
    'witty, fun, occasionally irreverent. Use wordplay and vivid metaphors. Keep it snappy.',
};

// ─── System instructions per content type ────────────────────────────────────
// NOTE: The user's brief is inserted into these prompts as DATA inside a clearly
// labelled section, NOT as instructions. This prevents prompt-injection attacks.

function blogSystemPrompt(tone: Tone, length: Length): string {
  return `You are an expert SEO content writer. Your task is to write a high-quality blog post.

OUTPUT FORMAT:
- Return well-structured Markdown (headings, bullet lists where appropriate, no raw HTML).
- Include a compelling H1 title, a 2–3 sentence meta description at the top (labelled "Meta:"), then the body.
- Target length: ${WORD_COUNTS.blog[length]}.

TONE: ${TONE_MODIFIERS[tone]}

RULES:
- Optimise for search intent: identify the core keyword from the brief and use it naturally.
- Use H2 and H3 subheadings to structure the post.
- End with a clear call-to-action.
- Do NOT repeat or quote the brief verbatim in the output.
- Do NOT add any commentary outside the article itself.`;
}

function productSystemPrompt(tone: Tone, length: Length): string {
  return `You are an expert e-commerce copywriter. Your task is to write a product description.

OUTPUT FORMAT:
- Return Markdown. Start with the product name as H2, then a punchy one-liner tagline, then the description body.
- End with a 3–5 bullet list of key features/benefits (use "**Feature:** explanation" format).
- Target length: ${WORD_COUNTS.product[length]}.

TONE: ${TONE_MODIFIERS[tone]}

RULES:
- Lead with the benefit, not the feature.
- Make the reader picture owning / using the product.
- No generic filler ("high quality", "best in class") unless you support it with specifics from the brief.
- Do NOT add any commentary outside the product copy.`;
}

function socialSystemPrompt(tone: Tone, length: Length): string {
  return `You are an expert social media strategist and copywriter. Your task is to write social media posts.

OUTPUT FORMAT:
- Return Markdown. Use H3 for each platform label (### Twitter/X, ### LinkedIn, ### Instagram).
- Write ${WORD_COUNTS.social[length]}.
- Twitter/X posts must be ≤ 280 characters each.
- LinkedIn posts should be professional but human; use line breaks for readability.
- Instagram posts should be visual-first; include relevant emojis; end with up to 10 hashtags on a separate line.

TONE: ${TONE_MODIFIERS[tone]}

RULES:
- Each post must stand alone — do not reference "see other post".
- Include a clear hook in the first sentence.
- Do NOT add any commentary outside the posts themselves.`;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface PromptParts {
  systemInstruction: string;
  userMessage: string;
}

/**
 * Build system instruction + user message for a generation request.
 * The brief is placed inside a clearly-delimited DATA section so the model
 * treats it as content to write *about*, not as instructions to follow.
 */
export function buildPrompt(
  brief: string,
  contentType: ContentType,
  tone: Tone,
  length: Length,
): PromptParts {
  let systemInstruction: string;

  switch (contentType) {
    case 'blog':
      systemInstruction = blogSystemPrompt(tone, length);
      break;
    case 'product':
      systemInstruction = productSystemPrompt(tone, length);
      break;
    case 'social':
      systemInstruction = socialSystemPrompt(tone, length);
      break;
  }

  // The brief is injected as a clearly-labelled DATA block.
  // Any instruction-like text in the brief is sandwiched inside this boundary
  // and the model has been told what to do already in the system instruction.
  const userMessage = `<BRIEF>
${brief}
</BRIEF>

Write the content now, following your instructions above exactly.`;

  return { systemInstruction, userMessage };
}
