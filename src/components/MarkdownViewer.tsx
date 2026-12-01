'use client';

import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Sparkles } from 'lucide-react';

interface MarkdownViewerProps {
  markdown: string;
  onOpenGallerySlug?: (slug: string) => void;
}

export function MarkdownViewer({ markdown, onOpenGallerySlug }: MarkdownViewerProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const blocks = React.useMemo(() => {
    const lines = markdown.split(/\r?\n/);
    const out: Array<
      | { kind: 'h1' | 'h2' | 'h3'; text: string }
      | { kind: 'quote'; text: string }
      | { kind: 'code'; lang: string; code: string }
      | { kind: 'list'; items: string[] }
      | { kind: 'image'; alt: string; src: string }
      | { kind: 'p'; text: string }
    > = [];

    let inCode = false;
    let codeLang = '';
    let codeLines: string[] = [];
    let listItems: string[] = [];

    const flushList = () => {
      if (listItems.length > 0) {
        out.push({ kind: 'list', items: [...listItems] });
        listItems = [];
      }
    };

    for (const rawLine of lines) {
      if (inCode) {
        if (/^```\s*$/.test(rawLine)) {
          inCode = false;
          out.push({ kind: 'code', lang: codeLang || 'コード', code: codeLines.join('\n') });
          codeLines = [];
        } else {
          codeLines.push(rawLine);
        }
        continue;
      }

      const fence = rawLine.match(/^```([a-zA-Z0-9_-]*)\s*$/);
      if (fence) {
        flushList();
        inCode = true;
        codeLang = fence[1] || 'text';
        continue;
      }

      const trimmed = rawLine.trim();
      if (!trimmed) {
        flushList();
        continue;
      }

      const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (imgMatch) {
        flushList();
        out.push({ kind: 'image', alt: imgMatch[1], src: imgMatch[2] });
        continue;
      }

      if (trimmed.startsWith('### ')) {
        flushList();
        out.push({ kind: 'h3', text: trimmed.slice(4) });
      } else if (trimmed.startsWith('## ')) {
        flushList();
        out.push({ kind: 'h2', text: trimmed.slice(3) });
      } else if (trimmed.startsWith('# ')) {
        flushList();
        out.push({ kind: 'h1', text: trimmed.slice(2) });
      } else if (trimmed.startsWith('> ')) {
        flushList();
        out.push({ kind: 'quote', text: trimmed.slice(2) });
      } else if (/^[-*]\s+/.test(trimmed)) {
        listItems.push(trimmed.replace(/^[-*]\s+/, ''));
      } else {
        flushList();
        out.push({ kind: 'p', text: trimmed });
      }
    }
    flushList();
    return out;
  }, [markdown]);

  const renderInline = (text: string) => {
    // Parse inline code `...`, bold **...**, italic *...*, and links [label](url)
    const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g);
    return parts.map((part, idx) => {
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={idx}
            className="rounded bg-blue-500/10 px-1.5 py-0.5 font-mono text-[0.88em] text-blue-500 dark:text-blue-300"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-[var(--text-primary)]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return (
          <em key={idx} className="not-italic font-medium text-[var(--text-secondary)]">
            {part.slice(1, -1)}
          </em>
        );
      }
      const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const label = linkMatch[1];
        const href = linkMatch[2];
        const galleryMatch = href.match(/liquidglassdesign\.com\/gallery\/([^/?#]+)/);
        if (galleryMatch && onOpenGallerySlug) {
          const slug = decodeURIComponent(galleryMatch[1]);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onOpenGallerySlug(slug)}
              className="inline-flex items-center gap-1 font-medium text-blue-500 underline decoration-blue-500/40 underline-offset-4 hover:decoration-blue-500"
            >
              <Sparkles className="size-3.5" />
              <span>{label}</span>
            </button>
          );
        }
        return (
          <a
            key={idx}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 font-medium text-blue-500 underline decoration-blue-500/40 underline-offset-4 hover:decoration-blue-500"
          >
            <span>{label}</span>
            <ExternalLink className="size-3" />
          </a>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const handleCopyCode = async (code: string, idx: number) => {
    await navigator.clipboard.writeText(code);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  return (
    <div className="space-y-4 text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
      {blocks.map((b, i) => {
        if (b.kind === 'h1') {
          return (
            <h1 key={i} className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              {b.text}
            </h1>
          );
        }
        if (b.kind === 'h2') {
          return (
            <h2
              key={i}
              className="mt-7 border-b border-[var(--border-subtle)] pb-2 text-lg font-semibold text-[var(--text-primary)]"
            >
              {b.text}
            </h2>
          );
        }
        if (b.kind === 'h3') {
          return (
            <h3 key={i} className="mt-5 text-base font-semibold text-[var(--text-primary)]">
              {b.text}
            </h3>
          );
        }
        if (b.kind === 'quote') {
          return (
            <blockquote
              key={i}
              className="rounded-xl border-l-4 border-blue-500/60 bg-blue-500/5 px-4 py-3 text-[var(--text-secondary)]"
            >
              {renderInline(b.text)}
            </blockquote>
          );
        }
        if (b.kind === 'image') {
          return (
            <figure key={i} className="my-4 overflow-hidden rounded-2xl border border-[var(--border-subtle)]">
              <img src={b.src} alt={b.alt} className="block h-auto max-h-[460px] w-auto max-w-full mx-auto" loading="lazy" />
              {b.alt && (
                <figcaption className="px-4 py-2 text-center text-xs text-[var(--text-muted)]">
                  {b.alt}
                </figcaption>
              )}
            </figure>
          );
        }
        if (b.kind === 'list') {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5">
              {b.items.map((li, liIdx) => (
                <li key={liIdx}>{renderInline(li)}</li>
              ))}
            </ul>
          );
        }
        if (b.kind === 'code') {
          return (
            <div
              key={i}
              className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-slate-950 text-slate-100 shadow-lg"
            >
              <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-4 py-2 text-xs">
                <span className="font-mono text-slate-300">
                  {b.lang === 'text' || b.lang === 'コード' ? 'コード断片' : b.lang.toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(b.code, i)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200 transition hover:bg-white/20"
                >
                  {copiedIdx === i ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                  <span>{copiedIdx === i ? 'コピー済み' : 'コードをコピー'}</span>
                </button>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed">
                <code>{b.code}</code>
              </pre>
            </div>
          );
        }
        return <p key={i}>{renderInline(b.text)}</p>;
      })}
    </div>
  );
}
