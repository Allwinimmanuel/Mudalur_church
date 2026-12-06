import React, { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { PublicChrome } from '@/components/PublicChrome';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B1F3A',
};

export const metadata: Metadata = {
  title: 'Church Connect — Multi-Church Management Platform',
  description:
    'Church Connect multi-church management platform for Super Admin, Church Admins, and Members.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CSI Mudalur',
  },
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-white text-[#0B1F3A] antialiased overflow-x-hidden pb-[calc(4rem+env(safe-area-inset-bottom))] xl:pb-0">
        <Suspense fallback={<main className="flex-1">{children}</main>}>
          <PublicChrome>{children}</PublicChrome>
        </Suspense>
      </body>
    </html>
  );
}
