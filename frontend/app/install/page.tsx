'use client';

import React, { useEffect, useState } from 'react';
import { Download, Smartphone, Share2, CheckCircle2 } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function InstallAppPage() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    setDeferredPrompt(null);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="bg-[#0B1F3A] text-white rounded-3xl p-7 text-center shadow-xl border border-[#D4AF37]/30">
          <img
            src="/icons/icon-192.png"
            alt="CSI Mudalur Church"
            className="w-20 h-20 rounded-2xl mx-auto mb-4 border-2 border-[#D4AF37]"
          />
          <h1 className="text-2xl font-bold text-white">Install CSI Mudalur Church App</h1>
          <p className="text-sm text-slate-300 mt-2">
            Access Tamil Bible, 861 Aaradhanai Geethangal Songs, Events, Prayer Points &amp; Member Portal directly from your home screen.
          </p>

          {installed ? (
            <div className="mt-5 inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-200 px-4 py-2.5 rounded-xl text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4" /> App Installed Successfully
            </div>
          ) : deferredPrompt ? (
            <button
              onClick={handleInstall}
              className="mt-5 inline-flex items-center gap-2 bg-[#D4AF37] hover:bg-[#c49b27] text-[#0B1F3A] font-bold px-6 py-3 rounded-xl transition-colors"
            >
              <Download className="w-4 h-4" /> Install App Now
            </button>
          ) : null}
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm text-center">
          <h2 className="text-lg font-bold text-[#0B1F3A]">Scan QR Code to Open on Phone</h2>
          <p className="text-xs text-slate-500 mt-1">
            Point your phone camera at this QR code — no typing needed.
          </p>
          <img
            src="/icons/mudalur-church-qr.png"
            alt="QR Code for https://mudalur-church.vercel.app"
            className="w-52 h-52 mx-auto my-5 rounded-xl border border-slate-200 p-2 bg-white"
          />
          <a
            href="/icons/mudalur-church-qr.png"
            download="csi-mudalur-church-qr.png"
            className="inline-flex items-center gap-2 bg-[#0B1F3A] text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-[#163561]"
          >
            <Download className="w-4 h-4 text-[#D4AF37]" /> Download QR Code
          </a>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200">
            <div className="flex items-center gap-2 text-[#0B1F3A] font-bold mb-2">
              <Smartphone className="w-5 h-5 text-[#D4AF37]" /> Android (Chrome)
            </div>
            <ol className="text-sm text-slate-600 space-y-1.5 list-decimal list-inside">
              <li>Open <strong>mudalur-church.vercel.app</strong> in Chrome.</li>
              <li>Tap <strong>Install</strong> on the bottom banner (or tap <strong>⋮ → Install app</strong>).</li>
              <li>Open <strong>Mudalur Church</strong> from your home screen.</li>
            </ol>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200">
            <div className="flex items-center gap-2 text-[#0B1F3A] font-bold mb-2">
              <Share2 className="w-5 h-5 text-[#D4AF37]" /> iPhone &amp; iPad (Safari)
            </div>
            <ol className="text-sm text-slate-600 space-y-1.5 list-decimal list-inside">
              <li>Open <strong>mudalur-church.vercel.app</strong> in Safari.</li>
              <li>Tap the <strong>Share</strong> icon at the bottom.</li>
              <li>Tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
