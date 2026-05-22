'use client';

interface TickerProps {
  items: string[];
  className?: string;
}

/**
 * Horizontal marquee ticker with duplicated content for seamless loop.
 * Honors prefers-reduced-motion — pauses animation.
 */
export function Ticker({ items, className = '' }: TickerProps) {
  const text = items.join('  ·  ');
  // Duplicate to create seamless loop
  const doubled = `${text}  ·  ${text}  ·  `;

  return (
    <div
      className={`overflow-hidden whitespace-nowrap select-none ${className}`}
      aria-hidden="true"
    >
      <div className="inline-block animate-ticker motion-reduce:animate-none">
        <span className="inline-block pr-8">{doubled}</span>
        <span className="inline-block pr-8" aria-hidden="true">
          {doubled}
        </span>
      </div>
    </div>
  );
}
