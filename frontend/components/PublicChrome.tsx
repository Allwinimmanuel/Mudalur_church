'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';

export function PublicChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const showPublicChrome =
    mounted &&
    !pathname?.startsWith('/super-admin') &&
    !pathname?.startsWith('/admin') &&
    !pathname?.startsWith('/join') &&
    !pathname?.startsWith('/install');

  return (
    <>
      {showPublicChrome && (
        <Suspense fallback={<header className="sticky top-0 z-50 h-16 bg-[#0B1F3A] border-b border-[#D4AF37]/30" />}>
          <Navbar />
        </Suspense>
      )}
      <main className="flex-1">{children}</main>
      {showPublicChrome && (
        <>
          <PwaInstallPrompt />
          <Footer />
        </>
      )}
    </>
  );
}
