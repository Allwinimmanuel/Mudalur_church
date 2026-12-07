'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

const ENV_API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5055').replace(/\/api\/?$/, '');
function getApiUrl(): string {
  if (typeof window !== 'undefined' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(ENV_API_URL) && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return `${window.location.protocol}//${window.location.hostname}:5055`;
  }
  return ENV_API_URL;
}

interface LookupResult {
  valid: boolean;
  code: string;
  expiresAt: string;
  church: {
    id: number;
    churchCode: string;
    name: string;
    city?: string | null;
    district?: string | null;
    state?: string | null;
  };
}

function JoinPageInner() {
  const searchParams = useSearchParams();
  const urlCode = (searchParams.get('code') || '').trim().toUpperCase();
  const initialCode = urlCode;
  const [codeInput, setCodeInput] = useState(urlCode);
  const [lookup, setLookup] = useState<LookupResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [acceptMsg, setAcceptMsg] = useState('');

  useEffect(() => {
    if (urlCode) {
      setCodeInput(urlCode);
    }
  }, [urlCode]);

  const validateCode = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    setLookup(null);
    setAcceptMsg('');
    try {
      const res = await fetch(`${getApiUrl()}/api/invitations/lookup/${encodeURIComponent(clean)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Invitation is invalid, revoked, or expired.');
        return;
      }
      setLookup(data);
    } catch {
      setError('Unable to reach server to validate invitation.');
    } finally {
      setLoading(false);
    }
  };



  const handleAcceptWeb = async () => {
    if (!lookup) return;
    const token = localStorage.getItem('csim_token') || localStorage.getItem('token');
    if (!token) {
      window.location.href = `/login?redirect=${encodeURIComponent(`/join?code=${lookup.code}`)}`;
      return;
    }
    setError('');
    setAcceptMsg('');
    const res = await fetch(`${getApiUrl()}/api/invitations/accept/${encodeURIComponent(lookup.code)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Failed to accept invitation.');
      return;
    }
    setAcceptMsg('Invitation accepted! Your membership is PENDING approval by the Church Admin.');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5 text-slate-900">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">Church Connect</div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Invitation</h1>
          <p className="text-xs text-slate-500">Enter or verify your invitation code to join your church.</p>
        </div>

        {!lookup && (
          <div className="flex gap-2">
            <input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void validateCode(codeInput);
                }
              }}
              placeholder="Invitation Code (e.g. A1B2C3D4E5F6)"
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void validateCode(codeInput)}
              className="px-4 py-2 bg-[#0B1F3A] text-white rounded-lg text-sm font-semibold disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify'}
            </button>
          </div>
        )}

        {loading && <div className="text-xs text-slate-500">Validating invitation...</div>}
        {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs">{error}</div>}
        {acceptMsg && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs">{acceptMsg}</div>}

        {lookup && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div>
              <div className="text-xs text-slate-500">Inviting Church ({lookup.church.churchCode})</div>
              <div className="text-base font-bold text-[#0B1F3A]">{lookup.church.name}</div>
              <div className="text-xs text-slate-600">
                {[lookup.church.city, lookup.church.district, lookup.church.state].filter(Boolean).join(', ')}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Expires: {new Date(lookup.expiresAt).toLocaleDateString()}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const isAndroid = /Android/i.test(navigator.userAgent);
                  if (isAndroid) {
                    const fallbackUrl = encodeURIComponent(window.location.href);
                    window.location.href = `intent://join?code=${encodeURIComponent(lookup.code)}#Intent;scheme=csimudalur;package=com.csimudalur.church;S.browser_fallback_url=${fallbackUrl};end`;
                  } else {
                    const iframe = document.createElement('iframe');
                    iframe.style.display = 'none';
                    iframe.src = `csimudalur://join?code=${encodeURIComponent(lookup.code)}`;
                    document.body.appendChild(iframe);
                    setTimeout(() => iframe.remove(), 2000);
                  }
                  setTimeout(() => {
                    setError('If the Church Connect app did not open, download the Android APK below or continue in your browser.');
                  }, 1500);
                }}
                className="block w-full text-center py-2.5 px-4 bg-[#0B1F3A] text-white rounded-xl text-sm font-semibold"
              >
                Open Church Connect App
              </button>
              <button
                type="button"
                onClick={handleAcceptWeb}
                className="block w-full text-center py-2.5 px-4 border border-[#0B1F3A] text-[#0B1F3A] rounded-xl text-sm font-semibold"
              >
                Continue in Browser
              </button>
              <Link
                href={`/install?code=${encodeURIComponent(lookup.code)}`}
                className="block w-full text-center py-2.5 px-4 bg-[#D4AF37] text-[#0B1F3A] rounded-xl text-sm font-semibold"
              >
                App not installed? Download Android APK
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">Loading invitation...</div>}>
      <JoinPageInner />
    </Suspense>
  );
}
