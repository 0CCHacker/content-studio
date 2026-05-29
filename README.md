# Content Studio

> Give a brief — get SEO blog posts, product descriptions, and social copy, in your brand voice.

> Portfolio Project #8 · [Tai Huynh](https://github.com/huynhchitai)

---

## Demo

Best demo inputs:

| Type | Brief |
|------|-------|
| **Blog** | "We sell ergonomic standing desks for remote workers. Write a post about why sitting all day hurts productivity and how our desks help." |
| **Product** | "AeroStand Pro: height-adjustable bamboo standing desk, dual-motor whisper-quiet frame, programmable presets, cable management tray. $599." |
| **Social** | "30% off spring sale, ends Sunday, free shipping over $300, code SPRING30." |

Try all four tones (professional / friendly / bold / playful) and all three lengths on the same brief — the output personality shifts dramatically.

---

## Stack

- **Framework** — Next.js 14, App Router, `src/` directory, TypeScript strict
- **AI** — Vertex AI Gemini 2.5 Flash (`@google-cloud/vertexai`), streaming via `generateContentStream`
- **Streaming** — Server-Sent Events (`text/event-stream`): `delta`, `done`, `error` events
- **Validation** — zod 4 — every input validated at the API boundary
- **Rate limiting** — Upstash Redis sliding window, 30 requests/IP/day; graceful no-op when unconfigured
- **Markdown** — `react-markdown` + `remark-gfm`, `skipHtml: true`; no `dangerouslySetInnerHTML`
- **Styling** — Tailwind CSS 3 + CSS variables; dark theme; acid yellow-green accent (`#D7FF3E`)
- **Fonts** — Anton (display), Archivo (body), JetBrains Mono (mono) via `next/font/google`
- **Deploy** — Vercel

---

## Run locally

```bash
# 1. Install dependencies
pnpm install

# 2. Configure credentials
cp .env.example .env.local
# Edit .env.local — set GOOGLE_CLOUD_PROJECT + GOOGLE_APPLICATION_CREDENTIALS

# 3. Start dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Tests

```bash
pnpm test
```

The Vitest spec at `src/lib/__tests__/schema.test.ts` covers:

- Happy path: all valid enum combinations and boundary lengths
- Size cap rejection: brief < 10 chars, brief > 4,000 chars, empty string
- Enum rejection: unknown `contentType`, `tone`, and `length` values
- Type rejection: non-string brief, null/undefined fields
- Injection payload note: schema passes through injection text as data (the prompt layer sandboxes it)

```bash
pnpm typecheck   # tsc --noEmit
pnpm lint        # next lint
```

---

## Pipeline at a glance

```
Browser  ──POST /api/generate {brief, contentType, tone, length}──►  Route Handler
                                                                          │
                                                         1. Rate limit (30/day, IP)
                                                                          │
                                                         2. zod validate + cap (10–4000 chars)
                                                                          │
                                                         3. buildPrompt()
                                                            ├─ system instruction per type
                                                            ├─ tone + word-count modifier
                                                            └─ brief in <BRIEF> DATA block
                                                                          │
                                                         4. Gemini 2.5 Flash stream
                                                            └─ maxOutputTokens cap
                                                                          │
                                                         5. SSE: delta events per chunk
                                                            └─ done / error at end
                                                                          │
Browser  ◄──text/event-stream──────────────────────────────────────────────
   │
   ├─ parseSseChunk() — stateful, handles partial TCP frames
   ├─ accumulate text → setOutput()
   └─ SafeMarkdown (react-markdown, skipHtml=true)
```

---

## Security stance

### Defended

- **Input validation** — zod enforces type, enum membership, and 10–4,000-char brief cap before any prompt is built.
- **Prompt injection** — the brief is wrapped in `<BRIEF>…</BRIEF>` XML tags in the user message, clearly separated from the system instruction. The model receives its directives before seeing the brief.
- **Output token cap** — `maxOutputTokens` is hard-capped per length tier (512 / 1,024 / 2,048). Prevents runaway generation costs.
- **Rate limiting** — 30 requests/IP/day via Upstash sliding window. Degrades gracefully to no-op without Upstash.
- **Safe markdown rendering** — `react-markdown` with `skipHtml=true` parses to a React virtual DOM. No `dangerouslySetInnerHTML`. Model-generated links are rendered as non-clickable spans.
- **No stack traces to client** — all errors reach the client as a typed code or short message; full detail is server-logged only.
- **Secrets server-only** — GCP service-account credentials and Upstash tokens never reach the client bundle.
- **Route budget** — `maxDuration = 60` on the route prevents runaway Vercel function charges.

### Known gaps (honest)

- **Prompt injection is mitigated, not eliminated.** XML delimiter attacks or sufficiently adversarial briefs can still influence output tone/content beyond intent. A content-moderation pass (Vertex AI Safety filters, or a classifier call) would strengthen this — out of scope for the demo.
- **IP rate limiting is spoofable** without a WAF — `x-forwarded-for` can be forged. Adequate for a public demo; production adds authentication.
- **No CSRF protection** on the POST endpoint. Acceptable for a stateless, read-only generation endpoint (no user data mutated), but worth noting.
- **Output not schema-validated** — we trust the model to return coherent markdown. A structured-output endpoint with a zod post-parse would eliminate malformed responses.
- **GCP billing not monitored here** — a budget alert at $20/month is recommended in production.

---

## Known limits

- One generation at a time per browser tab. No queue or session persistence.
- Brief limited to 4,000 characters. Large brand-voice documents would need chunking or a RAG layer.
- Social posts are for Twitter/X, LinkedIn, and Instagram only. Additional platforms require extending `WORD_COUNTS` and the system prompt.
- Token budgets are word-count approximations — actual word counts may vary by ±10–15%.
