'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, CheckCircle2, Building2 } from 'lucide-react';
import { resolveLogoApiOrigin, resolveLogoSrc } from '@/lib/logoApi';

const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

interface MembershipChurch {
  id: number;
  churchCode: string;
  name: string;
  logoUrl?: string | null;
}

interface Membership {
  approvalStatus: string;
  church: MembershipChurch;
}

interface InitialLogoPageState {
  apiOrigin: string | null;
  activeChurchId: number | null;
  churchCode: string;
  configError: string;
}

// This page only renders on the client (the admin layout renders children after its
// auth check), so reading window/localStorage in a lazy state initializer is safe.
function readInitialLogoPageState(): InitialLogoPageState {
  const empty: InitialLogoPageState = { apiOrigin: null, activeChurchId: null, churchCode: '', configError: '' };
  if (typeof window === 'undefined') return empty;

  let churchCode = '';
  try {
    const raw = localStorage.getItem('csim_user');
    if (raw) churchCode = JSON.parse(raw)?.churchCode || '';
  } catch {}

  const resolved = resolveLogoApiOrigin(window.location.hostname);
  if (!resolved.ok) {
    return { ...empty, churchCode, configError: resolved.reason };
  }

  const storedId = Number(localStorage.getItem('admin_active_church_id'));
  if (!Number.isInteger(storedId) || storedId <= 0) {
    return {
      ...empty,
      apiOrigin: resolved.origin,
      churchCode,
      configError: 'No active church is selected. Open the Admin dashboard and choose the active church first.',
    };
  }
  return { apiOrigin: resolved.origin, activeChurchId: storedId, churchCode, configError: '' };
}

export default function SetupChurchLogoPage() {
  const router = useRouter();
  const [initial] = useState<InitialLogoPageState>(readInitialLogoPageState);
  const { apiOrigin, activeChurchId } = initial;
  const [churchName, setChurchName] = useState('');
  const [churchCode, setChurchCode] = useState(initial.churchCode);
  const [existingLogoSrc, setExistingLogoSrc] = useState<string | null>(null);
  const [selectedDataUrl, setSelectedDataUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [configError, setConfigError] = useState(initial.configError);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!apiOrigin || !activeChurchId) return;
    const token = localStorage.getItem('csim_token') || localStorage.getItem('token');
    if (!token) return;
    let cancelled = false;
    fetch(`${apiOrigin}/api/churches/my-memberships`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        const memberships: Membership[] = d?.memberships || [];
        const match = memberships.find((m) => m.approvalStatus === 'APPROVED' && m.church?.id === activeChurchId);
        if (!match) {
          setConfigError('The selected active church could not be loaded for this account.');
          return;
        }
        setChurchName(match.church.name || '');
        setChurchCode(match.church.churchCode || '');
        setExistingLogoSrc(resolveLogoSrc(match.church.logoUrl, apiOrigin));
      })
      .catch(() => {
        if (!cancelled) setConfigError('Could not reach the Church Connect API to load the active church.');
      });
    return () => {
      cancelled = true;
    };
  }, [apiOrigin, activeChurchId]);

  const getDashboardTarget = () => {
    const host = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
    const isSubdomain = Boolean(host && host !== 'localhost' && host !== '127.0.0.1');
    if (!isSubdomain && churchCode) {
      return `/admin/${churchCode}`;
    }
    return '/admin';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    setSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setError('Only JPG, JPEG, PNG, and WebP images are supported.');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setError('Logo image must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 160;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setSelectedDataUrl(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let quality = 0.8;
        let compressed = canvas.toDataURL('image/jpeg', quality);
        while (compressed.length > 15 * 1024 && quality > 0.2) {
          quality = Math.max(0.2, quality - 0.15);
          compressed = canvas.toDataURL('image/jpeg', quality);
        }
        setSelectedDataUrl(compressed);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!apiOrigin || !activeChurchId) {
      setError(configError || 'Logo upload is not available.');
      return;
    }
    if (!selectedDataUrl) {
      setError('Please select a church logo image first.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('csim_token') || localStorage.getItem('token');
      const res = await fetch(`${apiOrigin}/api/churches/logo`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ churchId: activeChurchId, imageDataUrl: selectedDataUrl }),
      });
      let data: { error?: string; logoUrl?: string } = {};
      try {
        data = await res.json();
      } catch {}
      if (!res.ok) {
        throw new Error(
          data.error || (res.status === 413 ? 'Logo image must be 5 MB or smaller.' : 'Failed to save church logo.')
        );
      }

      const savedSrc = resolveLogoSrc(data.logoUrl, apiOrigin);
      setExistingLogoSrc(savedSrc);
      try {
        const raw = localStorage.getItem('csim_user');
        if (raw && data.logoUrl) {
          const parsed = JSON.parse(raw);
          if (Number(parsed.churchId) === activeChurchId) {
            parsed.churchLogoUrl = data.logoUrl;
            localStorage.setItem('csim_user', JSON.stringify(parsed));
          }
        }
      } catch {}

      setSuccess('Church logo saved successfully! Redirecting to dashboard...');
      window.dispatchEvent(new Event('church-logo-updated'));
      setTimeout(() => {
        router.replace(getDashboardTarget());
      }, 1000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save church logo.');
    } finally {
      setLoading(false);
    }
  };

  const previewSrc = selectedDataUrl || existingLogoSrc;
  const uploadDisabled = Boolean(configError) || !apiOrigin || !activeChurchId;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Add Your Church Logo</h1>
          <p className="text-sm text-slate-600 mt-1">
            Upload your official church logo. This logo will appear in your Church Admin dashboard and connected members&apos; mobile application.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
          <div>
            <span className="text-slate-500 block">Church Name</span>
            <span className="font-semibold text-slate-900">{churchName || 'Your Church'}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Church ID</span>
            <span className="font-semibold text-slate-900">{churchCode || '—'}</span>
          </div>
        </div>

        {configError && (
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-sm" data-testid="logo-config-error">
            {configError}
          </div>
        )}
        {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-sm">{error}</div>}
        {success && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="flex flex-col items-center gap-4">
          <div className="w-32 h-32 rounded-full border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden">
            {previewSrc ? (
              <img src={previewSrc} alt="Church Logo Preview" className="w-full h-full object-cover" />
            ) : (
              <Building2 className="w-12 h-12 text-slate-400" />
            )}
          </div>

          <label
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 ${
              uploadDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-slate-50'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>{previewSrc ? 'Replace Logo / Choose Another Image' : 'Select Church Logo (JPG, PNG, WebP)'}</span>
            <input
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              className="hidden"
              disabled={uploadDisabled}
              onChange={handleFileChange}
            />
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="button"
            disabled={loading || uploadDisabled || !selectedDataUrl}
            onClick={handleSave}
            className="flex-1 bg-[#0B1F3A] hover:bg-[#142d52] text-white font-semibold py-2.5 px-4 rounded-xl text-sm disabled:opacity-50"
          >
            {loading ? 'Saving Logo...' : 'Upload / Save Logo'}
          </button>
        </div>
      </div>
    </div>
  );
}
