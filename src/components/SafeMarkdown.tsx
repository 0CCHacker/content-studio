'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface SafeMarkdownProps {
  content: string;
  className?: string;
}

/**
 * Renders markdown safely.
 * - Uses react-markdown which parses to a virtual DOM — no dangerouslySetInnerHTML.
 * - Raw HTML in the model output is disabled (disallowedElements / skipHtml).
 * - remark-gfm adds tables, strikethrough, task lists.
 */
export function SafeMarkdown({ content, className }: SafeMarkdownProps) {
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml={true}
        components={{
          // Map standard markdown elements to styled versions
          h1: ({ children }) => (
            <h1 className="font-display text-2xl font-black leading-tight text-ink mb-4 mt-6 first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display text-xl font-black leading-tight text-ink mb-3 mt-5 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-display text-lg font-bold text-ink mb-2 mt-4 first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="font-body text-sm leading-relaxed text-ink2 mb-3 last:mb-0">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc list-inside space-y-1 mb-3 text-sm text-ink2 font-body">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-inside space-y-1 mb-3 text-sm text-ink2 font-body">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed">{children}</li>
          ),
          strong: ({ children }) => (
            <strong className="font-bold text-ink">{children}</strong>
          ),
          em: ({ children }) => (
            <em className="italic text-muted">{children}</em>
          ),
          code: ({ children, className: codeClass }) => {
            // Inline code
            const isBlock = codeClass?.startsWith('language-');
            if (isBlock) {
              return (
                <code className="block font-mono text-xs bg-surface2 text-accent rounded p-3 overflow-x-auto mb-3">
                  {children}
                </code>
              );
            }
            return (
              <code className="font-mono text-xs bg-surface2 text-accent rounded px-1.5 py-0.5">
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre className="mb-3 overflow-x-auto rounded border border-line">
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-accent pl-4 italic text-muted mb-3 font-body text-sm">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="border-line my-5" />,
          a: ({ children, href }) => (
            // Render links as text only — we don't trust model-generated URLs
            <span className="text-accent underline underline-offset-2" title={href ?? ''}>
              {children}
            </span>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto mb-3">
              <table className="w-full text-xs font-mono border-collapse">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-line bg-surface2 px-3 py-2 text-left font-bold text-ink">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-line px-3 py-2 text-ink2">
              {children}
            </td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
