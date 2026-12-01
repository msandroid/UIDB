'use client';

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  ExternalLink,
  FileJson,
  FileText,
  Film,
  FolderPlus,
  Heart,
  Image as ImageIcon,
  Plus,
  Save,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { Collection, GalleryItem } from '@/lib/types';

interface DetailModalProps {
  item: GalleryItem | null;
  collections: Collection[];
  onClose: () => void;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
  onItemUpdated: (updated: GalleryItem) => void;
  onItemDeleted: (slug: string) => void;
  onFilterByFacet: (facetKey: string, value: string) => void;
  onOpenGuide: (guideSlug: string) => void;
  onCollectionsChanged: (collections: Collection[]) => void;
}

export function DetailModal({
  item,
  collections,
  onClose,
  onPrev,
  onNext,
  onItemUpdated,
  onItemDeleted,
  onFilterByFacet,
  onOpenGuide,
  onCollectionsChanged,
}: DetailModalProps) {
  const [mediaIdx, setMediaIdx] = useState(0);
  const [tagInput, setTagInput] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [codeDraft, setCodeDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [specMarkdown, setSpecMarkdown] = useState('');

  useEffect(() => {
    if (!item) return;
    setMediaIdx(0);
    setNotesDraft(item.userNotes ?? '');
    setCodeDraft(item.customCode ?? '');
    setTagInput('');

    fetch(`/api/items/${encodeURIComponent(item.slug)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.specMarkdown) setSpecMarkdown(data.specMarkdown);
        if (data.item) onItemUpdated(data.item);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.slug]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (e.key === 'Escape') {
        onClose();
      } else if (!inInput && e.key === 'ArrowLeft' && onPrev) {
        onPrev();
      } else if (!inInput && e.key === 'ArrowRight' && onNext) {
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose, onPrev, onNext]);

  if (!item) return null;

  const activeMedia = item.mediaList[mediaIdx] ?? item.mediaList[0] ?? null;

  const copyWithFeedback = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const patchItem = async (payload: Record<string, unknown>) => {
    const res = await fetch(`/api/items/${encodeURIComponent(item.slug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.item) onItemUpdated(data.item);
      if (data.specMarkdown) setSpecMarkdown(data.specMarkdown);
    }
  };

  const handleToggleFavorite = () => {
    patchItem({ isFavorite: !item.isFavorite });
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagInput.trim();
    if (!cleaned) return;
    if (!item.manualTags.includes(cleaned)) {
      patchItem({ manualTags: [...item.manualTags, cleaned] });
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    patchItem({ manualTags: item.manualTags.filter((t) => t !== tagToRemove) });
  };

  const handleSaveNotesAndCode = async () => {
    setSavingNotes(true);
    try {
      await patchItem({ userNotes: notesDraft, customCode: codeDraft });
      setCopiedKey('saved');
      setTimeout(() => setCopiedKey(null), 1800);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleToggleCollection = async (collectionId: string) => {
    const res = await fetch(`/api/collections/${encodeURIComponent(collectionId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: item.id }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.collections) onCollectionsChanged(data.collections);
      const nextIds = item.collectionIds.includes(collectionId)
        ? item.collectionIds.filter((c) => c !== collectionId)
        : [...item.collectionIds, collectionId];
      onItemUpdated({ ...item, collectionIds: nextIds });
    }
  };

  const handleDeleteCustom = async () => {
    if (!item.isCustom) return;
    if (!window.confirm(`「${item.title}」を削除してもよろしいですか？`)) return;
    const res = await fetch(`/api/items/${encodeURIComponent(item.slug)}`, { method: 'DELETE' });
    if (res.ok) {
      onItemDeleted(item.slug);
      onClose();
    }
  };

  const formatDateJa = (iso: string) => {
    if (!iso) return '未記載';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  };

  const buildSpecJsonString = () => {
    return JSON.stringify(
      {
        title: item.title,
        slug: item.slug,
        author: item.author,
        sourceUrl: item.sourceUrl || `https://liquidglassdesign.com/gallery/${item.slug}`,
        resolution: item.width && item.height ? { width: item.width, height: item.height } : null,
        aspectGroup: item.aspectGroup,
        taxonomy: {
          categories: item.categories,
          uiComponents: item.uiComponents,
          platforms: item.platforms,
          themeTone: item.themeTone,
          materialTraits: item.materialTraits,
          colorTags: item.colorTags,
          manualTags: item.manualTags,
        },
        stylePrompt: {
          positive: item.promptPositive,
          negative: item.promptNegative,
          parameters: item.promptParams,
        },
        userNotes: notesDraft,
        customCode: codeDraft,
        linkedGuides: item.linkedGuides ?? [],
      },
      null,
      2
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-md sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div
        className="liquid-glass-strong flex max-h-[93vh] w-full max-w-[1380px] flex-col overflow-hidden rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 font-medium text-blue-500">
              {item.categories.join(' / ')}
            </span>
            <span className="truncate font-medium text-[var(--text-primary)]">{item.title}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleFavorite}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                item.isFavorite
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                  : 'liquid-pill text-[var(--text-secondary)]'
              }`}
            >
              <Heart className={`size-3.5 ${item.isFavorite ? 'fill-current' : ''}`} />
              <span>{item.isFavorite ? 'お気に入り登録済み' : 'お気に入りに追加'}</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!onPrev}
                onClick={() => onPrev && onPrev()}
                className="liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs disabled:opacity-35"
                title="前の作品へ"
              >
                <ChevronLeft className="size-4" />
                <span className="hidden sm:inline">前へ</span>
              </button>
              <button
                type="button"
                disabled={!onNext}
                onClick={() => onNext && onNext()}
                className="liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs disabled:opacity-35"
                title="次の作品へ"
              >
                <span className="hidden sm:inline">次へ</span>
                <ChevronRight className="size-4" />
              </button>
            </div>

            {item.isCustom && (
              <button
                type="button"
                onClick={handleDeleteCustom}
                className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/25"
              >
                <Trash2 className="size-3.5" />
                <span>削除</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium"
            >
              <X className="size-4" />
              <span>閉じる</span>
            </button>
          </div>
        </div>

        {/* 2-Column Content */}
        <div className="grid flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1.25fr)_minmax(380px,0.95fr)]">
          {/* Left Column: Aspect-Ratio Preserved Media Stage */}
          <div className="flex flex-col justify-between border-b border-[var(--border-subtle)] bg-slate-950/35 p-4 sm:p-6 lg:border-r lg:border-b-0">
            <div className="flex flex-1 items-center justify-center overflow-hidden rounded-2xl">
              {activeMedia?.kind === 'video' ? (
                <video
                  key={activeMedia.localUrl ?? activeMedia.url}
                  src={activeMedia.localUrl ?? activeMedia.url}
                  poster={item.coverDisplayUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="max-h-[70vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
                />
              ) : activeMedia ? (
                <img
                  src={activeMedia.localUrl ?? activeMedia.url}
                  alt={item.title}
                  className="max-h-[70vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
                />
              ) : (
                <div className="py-20 text-sm text-[var(--text-muted)]">プレビュー画像がありません</div>
              )}
            </div>

            {item.mediaList.length > 1 && (
              <div className="mt-4 flex items-center justify-center gap-2">
                {item.mediaList.map((m, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setMediaIdx(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      idx === mediaIdx ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                    }`}
                  >
                    {m.kind === 'video' ? <Film className="size-3.5" /> : <ImageIcon className="size-3.5" />}
                    <span>{m.kind === 'video' ? '動画再生' : '高解像度静止画'}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Metadata, Taxonomy, Style Prompt, Agent Spec, Notes & Code */}
          <div className="space-y-6 overflow-y-auto p-5 sm:p-6">
            <div>
              <h1 className="text-xl font-bold leading-snug text-[var(--text-primary)]">{item.title}</h1>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                制作者: <span className="font-medium text-[var(--text-secondary)]">{item.author || '不明'}</span>
              </p>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] p-4 text-xs">
              <div>
                <div className="text-[var(--text-muted)]">追加日</div>
                <div className="mt-0.5 font-medium text-[var(--text-primary)]">
                  {formatDateJa(item.publishedAt)}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">解像度・比率</div>
                <div className="mt-0.5 font-medium text-[var(--text-primary)]">
                  {item.width && item.height ? `${item.width} × ${item.height}` : '自動'}（{item.aspectGroup}）
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">明暗テーマ</div>
                <div className="mt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onFilterByFacet('themeTone', item.themeTone);
                      onClose();
                    }}
                    className="font-medium text-blue-500 hover:underline"
                  >
                    {item.themeTone}
                  </button>
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">出典リンク</div>
                <div className="mt-0.5">
                  {item.sourceUrl ? (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-500 hover:underline"
                    >
                      <span className="truncate">{item.sourceDomain || '元ページを開く'}</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                  ) : (
                    <a
                      href={`https://liquidglassdesign.com/gallery/${item.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-500 hover:underline"
                    >
                      <span>参照元ページを開く</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Description */}
            {item.description && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] p-4">
                <div className="mb-1.5 text-xs font-semibold text-[var(--text-muted)]">作品解説</div>
                <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.description
                    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
                    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
                    .replace(/\n{3,}/g, '\n\n')
                    .trim()}
                </p>
              </div>
            )}

            {/* Structured UI Taxonomy Badges */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[var(--text-muted)]">自動分類タグ（クリックで絞り込み）</div>
              <div className="flex flex-wrap gap-1.5">
                {item.uiComponents.map((comp) => (
                  <button
                    key={comp}
                    type="button"
                    onClick={() => {
                      onFilterByFacet('uiComponent', comp);
                      onClose();
                    }}
                    className="liquid-pill rounded-full px-2.5 py-1 text-xs font-medium text-blue-500"
                  >
                    部品: {comp}
                  </button>
                ))}
                {item.platforms.map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => {
                      onFilterByFacet('platform', plat);
                      onClose();
                    }}
                    className="liquid-pill rounded-full px-2.5 py-1 text-xs font-medium text-violet-400"
                  >
                    環境: {plat}
                  </button>
                ))}
                {item.materialTraits.map((mat) => (
                  <button
                    key={mat}
                    type="button"
                    onClick={() => {
                      onFilterByFacet('materialTrait', mat);
                      onClose();
                    }}
                    className="liquid-pill rounded-full px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                  >
                    質感: {mat}
                  </button>
                ))}
                {item.colorTags.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => {
                      onFilterByFacet('colorTag', col);
                      onClose();
                    }}
                    className="liquid-pill rounded-full px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                  >
                    配色: {col}
                  </button>
                ))}
              </div>

              {/* Manual Tag Editor */}
              <div className="pt-1">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  <Tag className="size-3.5" />
                  <span>手動カスタムタグ</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.manualTags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-400"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onFilterByFacet('manualTag', t);
                          onClose();
                        }}
                        className="hover:underline"
                      >
                        #{t}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(t)}
                        className="rounded-full p-0.5 hover:bg-emerald-500/25"
                        aria-label={`${t}を削除`}
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                  <form onSubmit={handleAddTag} className="inline-flex items-center gap-1">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      placeholder="新しいタグを追加..."
                      className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] px-3 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                    >
                      <Plus className="size-3.5" />
                      <span>追加</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>

            {/* Collections selector */}
            {collections.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  <FolderPlus className="size-3.5" />
                  <span>収録コレクション</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {collections.map((col) => {
                    const active = item.collectionIds.includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => handleToggleCollection(col.id)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                          active ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                        }`}
                      >
                        {active ? `収録中: ${col.name}` : `+ ${col.name}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Style Prompt Section */}
            {item.promptPositive && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Sparkles className="size-4 text-blue-400" />
                    <span>画像生成スタイルプロンプト</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyWithFeedback('pos', item.promptPositive)}
                      className="liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                    >
                      {copiedKey === 'pos' ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                      <span>{copiedKey === 'pos' ? 'コピー済み' : 'ポジティブのみコピー'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copyWithFeedback('raw', item.promptRaw)}
                      className="liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                    >
                      {copiedKey === 'raw' ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                      <span>{copiedKey === 'raw' ? 'コピー済み' : '全文をコピー'}</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-950/55 p-3 font-mono text-xs leading-relaxed text-slate-200">
                  {item.promptPositive}
                </div>

                {item.promptNegative && (
                  <div className="text-xs">
                    <span className="font-semibold text-[var(--text-muted)]">除外要素（ネガティブ）: </span>
                    <span className="font-mono text-[var(--text-secondary)]">{item.promptNegative}</span>
                  </div>
                )}
                {item.promptParams && (
                  <div className="text-xs">
                    <span className="font-semibold text-[var(--text-muted)]">推奨パラメータ: </span>
                    <code className="rounded bg-blue-500/15 px-1.5 py-0.5 font-mono text-blue-400">
                      {item.promptParams}
                    </code>
                  </div>
                )}
              </div>
            )}

            {/* Linked Implementation Guides */}
            {item.linkedGuides && item.linkedGuides.length > 0 && (
              <div className="rounded-2xl border border-blue-500/25 bg-blue-500/5 p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-400">
                  <BookOpen className="size-4" />
                  <span>この作品が解説されている実装ガイド記事</span>
                </div>
                <div className="space-y-1.5">
                  {item.linkedGuides.map((g) => (
                    <button
                      key={g.slug}
                      type="button"
                      onClick={() => {
                        onOpenGuide(g.slug);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-2 text-left text-xs transition hover:border-blue-500/50"
                    >
                      <span className="font-medium text-[var(--text-primary)]">{g.titleJa}</span>
                      <span className="shrink-0 rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] text-blue-400">
                        コード {g.snippetCount} 件
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* AI Agent Spec Export */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] p-4 space-y-2.5">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                AIエージェント向けデザイン仕様出力
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                分類プロファイル・プロンプト・設計メモ・紐付けコードを1つの仕様書として出力します。
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => copyWithFeedback('specMd', specMarkdown)}
                  className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
                >
                  {copiedKey === 'specMd' ? (
                    <Check className="size-3.5 text-emerald-400" />
                  ) : (
                    <FileText className="size-3.5 text-blue-400" />
                  )}
                  <span>{copiedKey === 'specMd' ? '仕様書をコピーしました' : '仕様書（Markdown）をコピー'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyWithFeedback('specJson', buildSpecJsonString())}
                  className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
                >
                  {copiedKey === 'specJson' ? (
                    <Check className="size-3.5 text-emerald-400" />
                  ) : (
                    <FileJson className="size-3.5 text-violet-400" />
                  )}
                  <span>{copiedKey === 'specJson' ? '構造化データをコピーしました' : '構造化データ（JSON）をコピー'}</span>
                </button>
              </div>
            </div>

            {/* User Notes & Custom Implementation Code */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <Code2 className="size-4 text-emerald-400" />
                  <span>設計メモ・紐付け実装コード</span>
                </div>
                <button
                  type="button"
                  disabled={savingNotes}
                  onClick={handleSaveNotesAndCode}
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white shadow hover:bg-blue-500 disabled:opacity-50"
                >
                  {copiedKey === 'saved' ? <Check className="size-3.5" /> : <Save className="size-3.5" />}
                  <span>{copiedKey === 'saved' ? '保存しました' : 'メモ・コードを保存'}</span>
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">個人メモ・採用箇所の記録</label>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="例: 次期アプリのフッターナビの屈折感と余白バランスとして参照する..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">
                  紐付け実装コード（CSS / SwiftUI / React コンポーネント等）
                </label>
                <textarea
                  rows={4}
                  value={codeDraft}
                  onChange={(e) => setCodeDraft(e.target.value)}
                  placeholder="backdrop-filter や .glassEffect() などの再現コードを記録できます..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-slate-950/65 p-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
