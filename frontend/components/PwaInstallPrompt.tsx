'use client';

import React, { useEffect, useState } from 'react';
import { Download, X, Share } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosTip, setShowIosTip] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isStandalone) return;
    if (sessionStorage.getItem('pwa_prompt_dismissed') === '1') return;

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setDismissed(false);
    };

    window.addEventListener('beforeinstallprompt', handler);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua) && !('MSStream' in window);
    if (isIos) {
      setShowIosTip(true);
      setDismissed(false);
    }

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDismissed(true);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem('pwa_prompt_dismissed', '1');
  };

  if (dismissed || (!deferredPrompt && !showIosTip)) return null;

  return (
    <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] xl:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-40">
      <div className="bg-[#0B1F3A] text-white rounded-2xl shadow-2xl border border-[#D4AF37]/40 p-3.5 flex items-center gap-3">
        <img
          src="/icons/icon-192.png"
          alt="CSI Mudalur"
          className="w-11 h-11 rounded-xl shrink-0 border border-[#D4AF37]/40"
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-white leading-tight truncate">
            CSI Mudalur App
          </p>
          {showIosTip ? (
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug flex items-center gap-1 flex-wrap">
              Tap <Share className="w-3 h-3 inline text-[#D4AF37]" /> then{' '}
              <span className="text-[#D4AF37] font-semibold">&ldquo;Add to Home Screen&rdquo;</span>
            </p>
          ) : (
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
              Install for fast offline Bible &amp; Songs
            </p>
          )}
        </div>
        {!showIosTip && deferredPrompt && (
          <button
            onClick={handleInstall}
            className="shrink-0 bg-[#D4AF37] hover:bg-[#c49b27] text-[#0B1F3A] font-bold text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Install
          </button>
        )}
        <button
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="shrink-0 p-1.5 text-slate-400 hover:text-white rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
