# Security — Content Studio

> Portfolio Project #8 · Tai Huynh

This document summarises the threat model for the Content Studio application, the mitigations in place, and the known residual gaps. It is written for developers and security-conscious clients reviewing the portfolio.

---

## Threat model

Content Studio accepts user-provided text (a "brief") and uses it to drive a generative AI call. The primary concerns are:

| Threat | Vector | Consequence if exploited |
|--------|--------|--------------------------|
| **Prompt injection** | Malicious text in the brief | Model deviates from system instructions; could produce off-topic, harmful, or misleading output |
| **Input abuse / DoS** | Oversized brief, rapid repeated requests | Excessive Vertex AI token consumption; elevated GCP costs |
| **XSS via model output** | AI returns raw HTML/JS in markdown | Client-side script execution if rendered unsafely |
| **Cost amplification** | Unbounded `maxOutputTokens` | Uncapped generation spend per request |
| **Credential leakage** | Service-account key or Upstash token in client bundle | Full GCP project access; Redis data exposure |

---

## Controls in place

### 1. Input validation (zod 4)

`src/lib/schema.ts` — `GenerateSchema` enforces:

- `brief`: string, minimum 10 characters, maximum 4,000 characters.
- `contentType`: enum — only `blog`, `product`, `social` accepted.
- `tone`: enum — only `professional`, `friendly`, `bold`, `playful` accepted.
- `length`: enum — only `short`, `medium`, `long` accepted.

Any violation returns HTTP 422 with a short error message. Raw zod output is not forwarded to the client.

### 2. Prompt injection mitigation

`src/lib/prompt.ts` — the user's brief is placed inside a clearly-delimited `<BRIEF>…</BRIEF>` XML block in the *user* message turn, completely separate from the *system* instruction turn. The model receives its authoritative instructions first and is told to treat the brief as content to write about, not instructions to follow.

This is the industry-standard mitigation for single-turn generation tasks. It is not a cryptographic guarantee — see Known Gaps.

### 3. Token cap

`src/lib/types.ts` — `TOKEN_CAPS` per length:

| Length | maxOutputTokens |
|--------|-----------------|
| short  | 512             |
| medium | 1,024           |
| long   | 2,048           |

Applied to every Gemini call via `generationConfig.maxOutputTokens`.

### 4. Rate limiting

`src/lib/ratelimit.ts` — Upstash Redis sliding window, **30 requests per IP per 24 hours**, prefix `rl:content`. Returns HTTP 429 with a reset timestamp on exhaustion. Degrades gracefully to a no-op when Upstash credentials are absent (local dev).

IP extracted from `x-forwarded-for` → `x-real-ip` → `'anon'`.

### 5. Safe markdown rendering

`src/components/SafeMarkdown.tsx` — uses `react-markdown` with:

- `skipHtml: true` — raw HTML in the model's output is stripped, not rendered.
- `remarkPlugins: [remarkGfm]` — GFM tables, strikethrough, task lists.
- No `dangerouslySetInnerHTML` anywhere in the component tree.
- Model-generated anchor links (`<a href>`) are rendered as non-clickable `<span>` elements — untrusted URLs are not given `href` attributes.

### 6. No stack traces to client

All route handlers catch errors and return only a typed code or short human-readable message. Full error detail (stack, Vertex API error body) is written to the server log only.

### 7. Secrets server-only

- `GOOGLE_APPLICATION_CREDENTIALS_JSON`, `GOOGLE_APPLICATION_CREDENTIALS`, `UPSTASH_REDIS_REST_TOKEN` are server-only environment variables — never imported in any `'use client'` module.
- `.gitignore` blocks `gcp-key.json`, `*.pem`, `*-service-account*.json`, `credentials.json`, and all `.env*.local` files.

### 8. Route budget

`export const maxDuration = 60` on the API route — Vercel will terminate the function after 60 seconds, preventing runaway function charges.

---

## Known residual gaps

### Prompt injection not fully mitigated

XML delimiter attacks (e.g. a brief that closes the `<BRIEF>` tag and reopens a different section) or sufficiently adversarial, context-rich briefs can still influence model output in unintended ways. Full mitigation requires:

- A post-generation classifier or Vertex AI Safety filter pass.
- Fine-tuning or RLHF to strengthen instruction following.

These are out of scope for a portfolio demo; the gap is flagged here.

### IP spoofing

`x-forwarded-for` can be forged without a WAF or an authenticated proxy. The rate limit is a cost-reduction measure, not a security boundary. Production deployments should add authentication (Clerk, NextAuth, or similar) and tie the rate limit key to a verified user identity.

### No CSRF token

The `POST /api/generate` endpoint has no CSRF protection. This is acceptable for a stateless, read-only (no user-data-mutating) generation endpoint, but cross-origin POST requests could be issued by a malicious page. Adding `SameSite=Strict` cookies or verifying `Origin` would close this.

### Output not schema-validated

The streamed markdown is rendered as-is. A post-generation structured-output approach (Gemini `responseSchema`) or a zod post-parse of the completed text would catch and reject malformed or unexpected output.

### No GCP budget alert configured here

A GCP billing budget alert at `$20/month` is recommended for any public deployment. Without it, a sustained burst of valid requests (within rate limits) could accumulate unexpected cost.

---

*Last reviewed: 2026-05-22. Author: Tai Huynh · Tai Huynh*
