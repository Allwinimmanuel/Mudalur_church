import React, { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B1F3A',
};

export const metadata: Metadata = {
  title: 'C.S.I. St. Michael and All Angels Church, Mudalur',
  description:
    'Official app and Digital Church Management System for C.S.I. St. Michael and All Angels Church, Mudalur, Tamil Nadu, India.',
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
        <Suspense fallback={<header className="sticky top-0 z-50 h-16 bg-[#0B1F3A] border-b border-[#D4AF37]/30" />}>
          <Navbar />
        </Suspense>
        <main className="flex-1">{children}</main>
        <PwaInstallPrompt />
        <Footer />
      </body>
    </html>
  );
}
