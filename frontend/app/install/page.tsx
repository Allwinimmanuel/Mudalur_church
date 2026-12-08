'use client';

import React, { useEffect, useState } from 'react';

const DEFAULT_APK_URL = 'https://expo.dev/accounts/alwin007s-team/projects/csi-mudalur-church/builds/aa84d6de-698e-47b7-ae21-f5d66de5fd38';
const rawApkUrl = (process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL || DEFAULT_APK_URL).trim();
const apkUrl = rawApkUrl.startsWith('https://') ? rawApkUrl : DEFAULT_APK_URL;

export default function InstallPage() {
  const [invitationCode, setInvitationCode] = useState('');

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('code');
    setInvitationCode(code?.trim().toUpperCase() || '');
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5 text-slate-900">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">Android App</div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Connect</h1>
          <p className="text-xs text-slate-500">Version 1.0.0 • Common Member Mobile App</p>
        </div>

        {apkUrl ? (
          <a
            href={apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full text-center py-3 px-4 bg-[#0B1F3A] hover:bg-[#132f57] text-white font-semibold rounded-xl text-sm"
          >
            Download Android APK
          </a>
        ) : (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
            APK download link is not configured yet. Please contact your Church Admin or check back later.
          </div>
        )}

        {invitationCode ? (
          <a
            href={`csimudalur://join?code=${encodeURIComponent(invitationCode)}`}
            className="block w-full text-center py-3 px-4 bg-[#D4AF37] text-[#0B1F3A] font-semibold rounded-xl text-sm"
          >
            Open Invitation in Church Connect
          </a>
        ) : null}

        <div className="space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
          <h2 className="font-semibold text-sm text-slate-900">Android Installation Instructions</h2>
          <ol className="list-decimal list-inside space-y-1">
            <li>Tap <strong>Download Android APK</strong> above to save the installer.</li>
            <li>Open the downloaded <code>.apk</code> file from your browser or Downloads folder.</li>
            <li>If prompted, allow <strong>Install unknown apps</strong> for your browser.</li>
            <li>Tap <strong>Install</strong>, then return here and open your invitation in Church Connect.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
