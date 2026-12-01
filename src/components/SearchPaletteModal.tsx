'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Layers, Package, Search, X } from 'lucide-react';
import type { GalleryItem, GuideItem, ResourceItem } from '@/lib/types';

interface SearchPaletteModalProps {
  open: boolean;
  guides: GuideItem[];
  resources: ResourceItem[];
  onClose: () => void;
  onSelectGalleryItem: (item: GalleryItem) => void;
  onSelectGuide: (slug: string) => void;
  onSelectResource: () => void;
  onApplyGalleryQuery: (q: string) => void;
}

export function SearchPaletteModal({
  open,
  guides,
  resources,
  onClose,
  onSelectGalleryItem,
  onSelectGuide,
  onSelectResource,
  onApplyGalleryQuery,
}: SearchPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [galleryHits, setGalleryHits] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setGalleryHits([]);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/items?q=${encodeURIComponent(trimmed)}&limit=8`)
        .then((r) => r.json())
        .then((d) => setGalleryHits(d.items ?? []))
        .catch(() => setGalleryHits([]))
        .finally(() => setLoading(false));
    }, 150);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const qLower = query.trim().toLowerCase();
  const matchedGuides = qLower
    ? guides
        .filter(
          (g) =>
            g.titleJa.toLowerCase().includes(qLower) ||
            g.titleEn.toLowerCase().includes(qLower) ||
            g.descriptionJa.toLowerCase().includes(qLower) ||
            g.tags.some((t) => t.toLowerCase().includes(qLower))
        )
        .slice(0, 5)
    : guides.slice(0, 4);

  const matchedResources = qLower
    ? resources
        .filter(
          (r) =>
            r.title.toLowerCase().includes(qLower) ||
            r.subtitle.toLowerCase().includes(qLower) ||
            r.sourceName.toLowerCase().includes(qLower)
        )
        .slice(0, 4)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/65 p-4 pt-16 backdrop-blur-md sm:pt-24"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="データベース横断検索"
    >
      <div
        className="liquid-glass-strong w-full max-w-2xl overflow-hidden rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onApplyGalleryQuery(query);
            onClose();
          }}
          className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5"
        >
          <Search className="size-5 text-blue-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="日本語タグ・英語キーワードで作品、プロンプト、実装ガイド、リソースを横断検索..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-full p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="liquid-pill shrink-0 rounded-full px-2.5 py-1 text-xs"
          >
            閉じる
          </button>
        </form>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {!query.trim() && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-muted)]">よく使われる検索キーワード</div>
              <div className="flex flex-wrap gap-1.5">
                {['ナビゲーション', 'ボタン', 'カード', '音楽', 'ダッシュボード', 'ウィジェット', 'アイコン', 'ダーク', '屈折', 'SwiftUI', 'CSS'].map(
                  (kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => setQuery(kw)}
                      className="liquid-pill rounded-full px-3 py-1 text-xs text-[var(--text-secondary)]"
                    >
                      {kw}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {query.trim() && (
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="size-3.5" />
                  <span>ギャラリー作品</span>
                </span>
                {galleryHits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onApplyGalleryQuery(query);
                      onClose();
                    }}
                    className="text-blue-400 hover:underline"
                  >
                    すべての検索結果をギャラリーで表示
                  </button>
                )}
              </div>

              {loading ? (
                <div className="py-4 text-center text-xs text-[var(--text-muted)]">検索中...</div>
              ) : galleryHits.length === 0 ? (
                <div className="py-3 text-xs text-[var(--text-muted)]">一致するギャラリー作品はありません</div>
              ) : (
                <div className="space-y-1.5">
                  {galleryHits.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => {
                        onSelectGalleryItem(hit);
                        onClose();
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl border border-transparent p-2 text-left transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-glass)]"
                    >
                      <img
                        src={hit.coverDisplayUrl}
                        alt={hit.title}
                        className="size-11 shrink-0 rounded-xl object-contain bg-slate-900/50"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {hit.title}
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-muted)]">
                          {hit.author} ・ {hit.uiComponents.join(' / ')}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] text-blue-400">
                        {hit.categories[0]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {matchedGuides.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <BookOpen className="size-3.5" />
                <span>実装ガイド・コード解説</span>
              </div>
              <div className="space-y-1.5">
                {matchedGuides.map((g) => (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => {
                      onSelectGuide(g.slug);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-transparent px-3 py-2 text-left transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-glass)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {g.titleJa}
                      </div>
                      <div className="truncate text-[11px] text-[var(--text-muted)]">{g.descriptionJa}</div>
                    </div>
                    <span className="shrink-0 rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] text-violet-400">
                      コード {g.snippets.length} 件
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedResources.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <Package className="size-3.5" />
                <span>制作リソース・配布キット</span>
              </div>
              <div className="space-y-1.5">
                {matchedResources.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onSelectResource();
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-transparent px-3 py-2 text-left transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-glass)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--text-primary)]">{r.title}</div>
                      <div className="truncate text-[11px] text-[var(--text-muted)]">{r.subtitle}</div>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-400">
                      {r.resourceTypeLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
