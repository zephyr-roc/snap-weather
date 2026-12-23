import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Snap Weather · 天气',
  description: '全屏响应式 PWA 天气应用，参考 iOS/macOS 系统天气美学与小米天气分钟级降水及生活指数。',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Snap Weather',
  },
  icons: {
    icon: [
      { url: '/icons/icon.svg?v=sun1', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png?v=sun1', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png?v=sun1', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#c7e2f7' },
    { media: '(prefers-color-scheme: dark)', color: '#0f2038' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased selection:bg-white/25">{children}</body>
    </html>
  );
}
