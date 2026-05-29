'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { SafeMarkdown } from '@/components/SafeMarkdown';
import { CopyButton } from '@/components/CopyButton';
import { Ticker } from '@/components/Ticker';
import { parseSseChunk } from '@/lib/sse';
import type { ContentType, Tone, Length } from '@/lib/types';

// ─── Constants ────────────────────────────────────────────────────────────────

const TICKER_ITEMS = [
  'BLOG POSTS',
  'PRODUCT DESCRIPTIONS',
  'SOCIAL COPY',
  'BRAND VOICE',
  'SEO OPTIMISED',
  'STREAMING LIVE',
  'POWERED BY GEMINI 2.5 FLASH',
];

const CONTENT_TYPES: { value: ContentType; label: string; desc: string }[] = [
  { value: 'blog', label: 'Blog Post', desc: 'SEO-ready long-form article' },
  { value: 'product', label: 'Product Desc', desc: 'Conversion-focused copy' },
  { value: 'social', label: 'Social Posts', desc: 'Twitter · LinkedIn · Instagram' },
];

const TONES: { value: Tone; label: string }[] = [
  { value: 'professional', label: 'Professional' },
  { value: 'friendly', label: 'Friendly' },
  { value: 'bold', label: 'Bold' },
  { value: 'playful', label: 'Playful' },
];

const LENGTHS: { value: Length; label: string; hint: string }[] = [
  { value: 'short', label: 'Short', hint: 'Quick & punchy' },
  { value: 'medium', label: 'Medium', hint: 'Balanced depth' },
  { value: 'long', label: 'Long', hint: 'Comprehensive' },
];

const EXAMPLE_BRIEFS: Record<ContentType, string> = {
  blog: 'We sell ergonomic standing desks for remote workers. Write a blog post about why sitting all day is hurting productivity, and how switching to a standing desk improved our customers\' focus and energy.',
  product: 'Our new product is the AeroStand Pro: a height-adjustable bamboo standing desk with a dual-motor frame, whisper-quiet motors, programmable height presets, and a built-in cable management tray. Price: $599.',
  social: 'We just launched a 30% off spring sale on all standing desks. Sale ends Sunday. Free shipping on orders over $300. Use code SPRING30 at checkout.',
};

// ─── Types ────────────────────────────────────────────────────────────────────

type StreamStatus = 'idle' | 'streaming' | 'done' | 'error';

// ─── Page component ───────────────────────────────────────────────────────────

export default function Page() {
  // Form state
  const [brief, setBrief] = useState('');
  const [contentType, setContentType] = useState<ContentType>('blog');
  const [tone, setTone] = useState<Tone>('professional');
  const [length, setLength] = useState<Length>('medium');

  // Output state
  const [output, setOutput] = useState('');
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [tokenCount, setTokenCount] = useState(0);

  const abortRef = useRef<AbortController | null>(null);

  const isGenerating = status === 'streaming';
  const hasOutput = output.length > 0;

  // ── Generate ────────────────────────────────────────────────────────────────
  const generate = useCallback(async () => {
    const trimmedBrief = brief.trim();
    if (!trimmedBrief || isGenerating) return;

    // Cancel any in-flight request
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setOutput('');
    setError(null);
    setTokenCount(0);
    setStatus('streaming');

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief: trimmedBrief, contentType, tone, length }),
        signal: abortRef.current.signal,
      });

      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(json.error ?? `Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let remainder = '';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const { events, remainder: next } = parseSseChunk(remainder + chunk);
        remainder = next;

        for (const { event, data } of events) {
          if (event === 'delta') {
            const text = String(data);
            accumulated += text;
            setOutput(accumulated);
            setTokenCount((n) => n + text.split(/\s+/).length);
          } else if (event === 'done') {
            setStatus('done');
          } else if (event === 'error') {
            const msg = (data as { message?: string }).message ?? 'Generation failed.';
            throw new Error(msg);
          }
        }
      }

      // Ensure status is set to done if stream ended without explicit done event
      setStatus((s) => (s === 'streaming' ? 'done' : s));
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') {
        setStatus('idle');
        return;
      }
      const msg = err instanceof Error ? err.message : 'Something went wrong.';
      setError(msg);
      setStatus('error');
    }
  }, [brief, contentType, tone, length, isGenerating]);

  // ── Load example ────────────────────────────────────────────────────────────
  function loadExample() {
    setBrief(EXAMPLE_BRIEFS[contentType]);
  }

  // ── Stop streaming ──────────────────────────────────────────────────────────
  function stop() {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setStatus('done');
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-dvh flex flex-col">
      {/* ── Ticker bar ─────────────────────────────────────────────────────── */}
      <div className="border-b border-line bg-surface py-2.5 overflow-hidden">
        <Ticker
          items={TICKER_ITEMS}
          className="font-mono text-[0.6rem] font-semibold tracking-[0.2em] text-muted uppercase"
        />
      </div>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="reveal border-b border-line px-6 py-4 sm:px-10">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-sm"
              style={{ background: 'var(--accent)' }}
            >
              <span className="font-display text-sm font-black" style={{ color: 'var(--accent-fg)' }}>
                CS
              </span>
            </div>
            <div>
              <p className="font-display text-base font-black leading-none tracking-tight">
                CONTENT STUDIO
              </p>
              <p className="studio-label">Tai Huynh · portfolio #8</p>
            </div>
          </div>
          <nav className="flex items-center gap-3">
            <Link
              href="/how-it-works"
              className="studio-label hover:text-ink transition-colors focus-ring rounded"
            >
              How it works →
            </Link>
          </nav>
        </div>
      </header>

      {/* ── Hero ───────────────────────────────────────────────────────────── */}
      <section className="reveal delay-1 px-6 pt-14 pb-8 sm:px-10 sm:pt-20">
        <div className="mx-auto max-w-7xl">
          <p className="studio-eyebrow mb-4">AI-Powered Content Generation</p>
          <h1
            className="font-display leading-[0.9] tracking-tight"
            style={{ fontSize: 'clamp(3.5rem, 10vw, 8.5rem)' }}
          >
            GIVE A BRIEF.
            <br />
            <span style={{ color: 'var(--accent)' }}>GET COPY.</span>
          </h1>
          <p className="mt-6 max-w-xl font-body text-lg leading-relaxed text-ink2">
            Blog posts, product descriptions, social copy — in your brand voice.
            Streamed live as it&rsquo;s written.
          </p>
        </div>
      </section>

      {/* ── Main layout ────────────────────────────────────────────────────── */}
      <main className="flex-1 px-6 pb-16 sm:px-10">
        <div className="mx-auto max-w-7xl">

          {/* Horizontal rule */}
          <div className="mb-10 h-px bg-line" />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.4fr]">

            {/* ── Left: Controls ───────────────────────────────────────────── */}
            <div className="reveal delay-2 flex flex-col gap-7">

              {/* Content type */}
              <fieldset>
                <legend className="studio-label mb-3 block">Content Type</legend>
                <div className="grid grid-cols-3 gap-2">
                  {CONTENT_TYPES.map((ct) => (
                    <button
                      key={ct.value}
                      type="button"
                      onClick={() => setContentType(ct.value)}
                      className={`group flex flex-col rounded border p-3 text-left transition-all focus-ring
                        ${contentType === ct.value
                          ? 'border-accent bg-surface2'
                          : 'border-line bg-surface hover:border-line hover:bg-surface2'
                        }`}
                      style={contentType === ct.value
                        ? { borderColor: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))' }
                        : undefined}
                    >
                      <span
                        className="font-display text-sm font-black leading-tight"
                        style={contentType === ct.value ? { color: 'var(--accent)' } : { color: 'var(--ink)' }}
                      >
                        {ct.label}
                      </span>
                      <span className="mt-1 font-mono text-[0.6rem] text-muted">{ct.desc}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              {/* Tone */}
              <fieldset>
                <legend className="studio-label mb-3 block">Tone</legend>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setTone(t.value)}
                      className={`studio-pill focus-ring ${tone === t.value ? 'active' : ''}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              {/* Length */}
              <fieldset>
                <legend className="studio-label mb-3 block">Length</legend>
                <div className="flex gap-2">
                  {LENGTHS.map((l) => (
                    <button
                      key={l.value}
                      type="button"
                      onClick={() => setLength(l.value)}
                      className={`flex flex-1 flex-col items-center rounded border py-2.5 transition-all focus-ring
                        ${length === l.value
                          ? 'border-accent'
                          : 'border-line hover:border-muted'
                        }`}
                      style={length === l.value
                        ? { borderColor: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))' }
                        : undefined}
                    >
                      <span
                        className="font-display text-sm font-black"
                        style={length === l.value ? { color: 'var(--accent)' } : { color: 'var(--ink)' }}
                      >
                        {l.label}
                      </span>
                      <span className="font-mono text-[0.6rem] text-muted">{l.hint}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              {/* Brief */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="brief" className="studio-label">
                    Your Brief
                  </label>
                  <button
                    type="button"
                    onClick={loadExample}
                    className="font-mono text-[0.6rem] text-muted transition-colors hover:text-accent focus-ring rounded"
                  >
                    Load example ↓
                  </button>
                </div>
                <textarea
                  id="brief"
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="Describe what you need. Include your product/topic, target audience, key messages, and any must-have information..."
                  rows={7}
                  maxLength={4000}
                  className="w-full resize-none rounded border border-line bg-surface px-4 py-3 font-body text-sm leading-relaxed text-ink placeholder:text-muted focus:outline-none focus:border-accent transition-colors"
                  style={{ background: 'var(--surface)' }}
                  disabled={isGenerating}
                />
                <div className="mt-1 flex items-center justify-between">
                  <span className="font-mono text-[0.6rem] text-muted">
                    min 10 · max 4,000 chars
                  </span>
                  <span
                    className="font-mono text-[0.6rem]"
                    style={{ color: brief.length > 3800 ? 'var(--danger)' : 'var(--muted)' }}
                  >
                    {brief.length}/4000
                  </span>
                </div>
              </div>

              {/* CTA */}
              <div className="flex gap-3">
                {!isGenerating ? (
                  <button
                    type="button"
                    onClick={generate}
                    disabled={brief.trim().length < 10}
                    className="flex-1 rounded py-4 font-display text-lg font-black tracking-wide transition-all focus-ring
                      disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{
                      background: 'var(--accent)',
                      color: 'var(--accent-fg)',
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent-dim)';
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent)';
                    }}
                  >
                    GENERATE →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stop}
                    className="flex-1 rounded border border-line py-4 font-display text-lg font-black tracking-wide text-ink transition-colors hover:border-danger hover:text-danger focus-ring"
                  >
                    STOP ■
                  </button>
                )}
              </div>

              {error && (
                <div className="rounded border border-dangerSoft bg-dangerSoft p-3">
                  <p className="font-mono text-xs text-danger">{error}</p>
                </div>
              )}
            </div>

            {/* ── Right: Output panel ─────────────────────────────────────── */}
            <div className="reveal delay-3 flex flex-col">
              <div
                className="flex-1 rounded border flex flex-col min-h-[420px]"
                style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}
              >
                {/* Output header */}
                <div
                  className="flex items-center justify-between border-b px-4 py-3"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="h-2 w-2 rounded-full"
                      style={{
                        background: status === 'streaming' ? 'var(--accent)' : status === 'done' ? 'var(--accent)' : 'var(--muted)',
                        animation: status === 'streaming' ? 'pulseDot 1.2s ease-in-out infinite' : 'none',
                        boxShadow: status === 'streaming' ? '0 0 8px var(--accent)' : 'none',
                      }}
                    />
                    <span className="studio-label">
                      {status === 'idle' && 'Waiting for brief'}
                      {status === 'streaming' && 'Generating…'}
                      {status === 'done' && 'Done'}
                      {status === 'error' && 'Error'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {tokenCount > 0 && (
                      <span className="font-mono text-[0.6rem] text-muted">
                        ~{tokenCount} words
                      </span>
                    )}
                    {hasOutput && (
                      <CopyButton text={output} />
                    )}
                  </div>
                </div>

                {/* Output body */}
                <div className="flex-1 overflow-y-auto px-5 py-5">
                  {status === 'idle' && !hasOutput && (
                    <div className="flex h-full items-center justify-center">
                      <div className="text-center">
                        <div
                          className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-sm"
                          style={{ background: 'color-mix(in srgb, var(--accent) 10%, var(--surface2))' }}
                        >
                          <span
                            className="font-display text-2xl font-black"
                            style={{ color: 'var(--accent)' }}
                          >
                            ✦
                          </span>
                        </div>
                        <p className="font-body text-sm text-muted">
                          Fill in your brief and hit{' '}
                          <span style={{ color: 'var(--accent)' }}>GENERATE</span>
                          <br />
                          Content streams in live.
                        </p>
                      </div>
                    </div>
                  )}

                  {(hasOutput || status === 'streaming') && (
                    <div className={status === 'streaming' ? 'cursor-blink' : ''}>
                      <SafeMarkdown content={output} />
                    </div>
                  )}
                </div>

                {/* Output footer */}
                {hasOutput && (
                  <div
                    className="border-t px-4 py-2.5 flex items-center justify-between"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <span className="font-mono text-[0.6rem] text-muted">
                      {contentType.toUpperCase()} · {tone} · {length}
                    </span>
                    <button
                      type="button"
                      onClick={() => { setOutput(''); setStatus('idle'); setError(null); }}
                      className="font-mono text-[0.6rem] text-muted hover:text-danger transition-colors focus-ring rounded"
                    >
                      Clear ✕
                    </button>
                  </div>
                )}
              </div>

              {/* Capability pills */}
              <div className="mt-4 flex flex-wrap gap-2">
                {['Gemini 2.5 Flash', 'SSE Streaming', 'Rate Limited · 30/day', 'Raw HTML disabled'].map((t) => (
                  <span key={t} className="studio-pill cursor-default">{t}</span>
                ))}
              </div>
            </div>
          </div>

          {/* ── Feature grid ─────────────────────────────────────────────────── */}
          <div className="reveal delay-4 mt-16 border-t border-line pt-10">
            <p className="studio-eyebrow mb-6">What makes it work</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  n: '01',
                  title: 'Validated Input',
                  body: 'zod schema enforces type, enum membership, and byte caps before any prompt is built.',
                },
                {
                  n: '02',
                  title: 'Prompt Injection Guard',
                  body: 'Brief is wrapped in <BRIEF> XML tags as data — never concatenated as instructions.',
                },
                {
                  n: '03',
                  title: 'Live SSE Stream',
                  body: 'Server-Sent Events deliver each token as it arrives. No waiting for full generation.',
                },
                {
                  n: '04',
                  title: 'Safe Markdown',
                  body: 'react-markdown parses to a virtual DOM. skipHtml=true blocks raw HTML injection.',
                },
              ].map((f) => (
                <div
                  key={f.n}
                  className="rounded border border-line p-5 transition-colors hover:border-muted"
                  style={{ background: 'var(--surface)' }}
                >
                  <span
                    className="font-mono text-xs font-bold"
                    style={{ color: 'var(--accent)' }}
                  >
                    {f.n}
                  </span>
                  <h3 className="mt-2 font-display text-base font-black text-ink">{f.title}</h3>
                  <p className="mt-2 font-body text-sm leading-relaxed text-muted">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer
        className="reveal delay-5 border-t border-line px-6 py-5 sm:px-10"
        style={{ background: 'var(--surface)' }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <p className="font-mono text-[0.65rem] text-muted">
            © Tai Huynh · 2026 · Portfolio Project #8
          </p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 font-mono text-[0.65rem] text-muted">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: 'var(--accent)', boxShadow: '0 0 4px var(--accent)', animation: 'pulseDot 2s ease-in-out infinite' }}
              />
              live demo
            </span>
            <a
              href="https://github.com/huynhchitai"
              className="font-mono text-[0.65rem] text-muted hover:text-ink transition-colors"
            >
              Tai Huynh
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
