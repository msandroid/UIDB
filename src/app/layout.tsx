import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'リキッドグラス UIデータベース',
  description:
    'Liquid Glass デザインのUI作品・生成プロンプト・実装ガイド・制作リソースを横断検索・整理できるローカルデータベース',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" data-theme="dark" suppressHydrationWarning>
      <body className="antialiased selection:bg-blue-500/30">
        <div className="ambient-canvas" aria-hidden="true" />
        <div className="relative z-10 min-h-screen">{children}</div>
      </body>
    </html>
  );
}
