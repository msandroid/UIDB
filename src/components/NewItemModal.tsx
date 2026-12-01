'use client';

import React, { useState } from 'react';
import { PlusCircle, Upload, X } from 'lucide-react';
import type { GalleryItem } from '@/lib/types';

interface NewItemModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (item: GalleryItem) => void;
}

export function NewItemModal({ open, onClose, onCreated }: NewItemModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'ui' | 'art' | 'video'>('ui');
  const [author, setAuthor] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [coverRemoteUrl, setCoverRemoteUrl] = useState('');
  const [videoRemoteUrl, setVideoRemoteUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [promptRaw, setPromptRaw] = useState('');
  const [manualTags, setManualTags] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [userNotes, setUserNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!title.trim()) {
      setErrorMsg('作品タイトルを入力してください。');
      return;
    }
    if (!imageFile && !coverRemoteUrl.trim() && !videoRemoteUrl.trim()) {
      setErrorMsg('画像ファイルの選択、または画像・動画の参照URLのいずれかを指定してください。');
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.set('title', title.trim());
      form.set('category', category);
      form.set('author', author.trim() || '個人登録');
      form.set('sourceUrl', sourceUrl.trim());
      form.set('coverRemoteUrl', coverRemoteUrl.trim());
      form.set('videoRemoteUrl', videoRemoteUrl.trim());
      form.set('description', description.trim());
      form.set('promptRaw', promptRaw.trim());
      form.set('manualTags', manualTags.trim());
      form.set('customCode', customCode.trim());
      form.set('userNotes', userNotes.trim());
      if (imageFile) {
        form.set('imageFile', imageFile);
      }

      const res = await fetch('/api/items', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '登録に失敗しました。');
        return;
      }
      onCreated(data.item);
      setTitle('');
      setAuthor('');
      setSourceUrl('');
      setCoverRemoteUrl('');
      setVideoRemoteUrl('');
      setImageFile(null);
      setDescription('');
      setPromptRaw('');
      setManualTags('');
      setCustomCode('');
      setUserNotes('');
      onClose();
    } catch {
      setErrorMsg('通信エラーが発生しました。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="新規UI資料の登録"
    >
      <div
        className="liquid-glass-strong max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <PlusCircle className="size-5 text-blue-500" />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">独自UIデザイン資料の新規登録</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs"
          >
            <X className="size-4" />
            <span>閉じる</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[var(--text-secondary)]">タイトル（必須）</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例: 半透明フローティング音楽プレイヤー"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-2 text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[var(--text-secondary)]">基本カテゴリ</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'ui' | 'art' | 'video')}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-2 text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              >
                <option value="ui">デザイン画面</option>
                <option value="art">アート</option>
                <option value="video">動画</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[var(--text-secondary)]">制作者・プロジェクト名</label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="例: 社内デザインチーム"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-2 text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[var(--text-secondary)]">出典・参考リンクURL</label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-2 text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] p-4">
            <label className="mb-2 flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
              <Upload className="size-4 text-blue-400" />
              <span>ローカル画像ファイルのアップロード（推奨）</span>
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-[var(--text-muted)] file:mr-3 file:rounded-full file:border-0 file:bg-blue-600 file:px-3.5 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-blue-500"
            />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[var(--text-muted)]">または外部画像URL</label>
                <input
                  type="url"
                  value={coverRemoteUrl}
                  onChange={(e) => setCoverRemoteUrl(e.target.value)}
                  placeholder="https://.../image.webp"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-1.5 text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[var(--text-muted)]">動画ファイルURL（任意）</label>
                <input
                  type="url"
                  value={videoRemoteUrl}
                  onChange={(e) => setVideoRemoteUrl(e.target.value)}
                  placeholder="https://.../preview.mp4"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-1.5 text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[var(--text-secondary)]">
              カスタムタグ（読点やスペース区切り）
            </label>
            <input
              type="text"
              value={manualTags}
              onChange={(e) => setManualTags(e.target.value)}
              placeholder="例: ナビゲーション、ダークテーマ、採用候補"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-2 text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-[var(--text-secondary)]">解説・特徴</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="UI構成や光学表現のポイントを記述（自動分類にも利用されます）..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] p-2.5 text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[var(--text-secondary)]">生成プロンプト（任意）</label>
              <textarea
                rows={3}
                value={promptRaw}
                onChange={(e) => setPromptRaw(e.target.value)}
                placeholder="mobile app UI, liquid glass..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-slate-950/60 p-2.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                実装コード断片（CSS / SwiftUI 等・任意）
              </label>
              <textarea
                rows={3}
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value)}
                placeholder=".glass-card { backdrop-filter: blur(12px); }"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-slate-950/60 p-2.5 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[var(--text-secondary)]">個人メモ（任意）</label>
            <input
              type="text"
              value={userNotes}
              onChange={(e) => setUserNotes(e.target.value)}
              placeholder="プロジェクトでの活用メモ..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-2 text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="liquid-pill rounded-full px-4 py-2 font-medium text-[var(--text-secondary)]"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-blue-600 px-5 py-2 font-medium text-white shadow hover:bg-blue-500 disabled:opacity-50"
            >
              {submitting ? '登録処理中...' : 'データベースに登録する'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
