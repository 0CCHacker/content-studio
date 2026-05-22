'use client';

import { useState } from 'react';

interface CopyButtonProps {
  text: string;
  className?: string;
}

export function CopyButton({ text, className = '' }: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
      setTimeout(() => setState('idle'), 2000);
    } catch {
      setState('error');
      setTimeout(() => setState('idle'), 2000);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!text || state === 'copied'}
      className={`inline-flex items-center gap-2 rounded border border-line bg-surface px-3 py-1.5 font-mono text-xs font-medium transition-all
        hover:border-accent hover:text-accent
        disabled:opacity-40 disabled:cursor-not-allowed
        ${state === 'copied' ? 'border-accent text-accent' : ''}
        ${state === 'error' ? 'border-danger text-danger' : ''}
        ${className}`}
      aria-label="Copy content to clipboard"
    >
      {state === 'idle' && (
        <>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          Copy
        </>
      )}
      {state === 'copied' && (
        <>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          Copied!
        </>
      )}
      {state === 'error' && 'Failed'}
    </button>
  );
}
