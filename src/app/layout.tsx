import type { Metadata } from 'next';
import { Anton, Archivo, JetBrains_Mono } from 'next/font/google';
import './globals.css';

// ─── Fonts ────────────────────────────────────────────────────────────────────

const fontDisplay = Anton({
  weight: '400',
  subsets: ['latin', 'vietnamese'],
  variable: '--font-display',
  display: 'swap',
});

const fontBody = Archivo({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-body',
  display: 'swap',
});

const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

// ─── Metadata ─────────────────────────────────────────────────────────────────

export const metadata: Metadata = {
  title: 'Content Studio — AI Content Generation | Tai Huynh',
  description:
    'Give a brief, get SEO blog posts, product descriptions, and social copy in your brand voice. Powered by Gemini 2.5 Flash with live streaming.',
  authors: [{ name: 'Tai Huynh', url: 'https://github.com/huynhchitai' }],
  keywords: ['AI content', 'blog post generator', 'product description', 'social media copy', 'Gemini AI'],
  openGraph: {
    title: 'Content Studio — AI-Powered Content Generation',
    description: 'Give a brief — get SEO blog posts, product descriptions, and social copy in your brand voice.',
    type: 'website',
    url: 'https://example.com',
  },
};

// ─── Root layout ──────────────────────────────────────────────────────────────

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${fontDisplay.variable} ${fontBody.variable} ${fontMono.variable}`}
    >
      <body className="antialiased">{children}</body>
    </html>
  );
}
