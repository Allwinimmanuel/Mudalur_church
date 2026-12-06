'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface ChurchInfo {
  id: number;
  churchCode: string;
  name: string;
  denomination?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
}

export default function ChurchAdminPortalEntryPage() {
  const params = useParams<{ churchCode: string }>();
  const router = useRouter();
  const code = String(params?.churchCode || '').toUpperCase();
  const [church, setChurch] = useState<ChurchInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!code) return;
    fetch(`${API_URL}/api/churches/lookup/${encodeURIComponent(code)}`)
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(d?.error || `Church ${code} not found`);
        setChurch(d.church || d);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Failed to load church'))
      .finally(() => setLoading(false));
  }, [code]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-center">
        {loading ? (
          <p className="text-sm text-slate-500">Loading {code} Admin Portal...</p>
        ) : error || !church ? (
          <>
            <h1 className="text-xl font-bold text-rose-700">Church Portal Unavailable</h1>
            <p className="text-sm text-slate-600">{error || `Church ${code} was not found.`}</p>
          </>
        ) : (
          <>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{church.churchCode} Admin Portal</div>
            <h1 className="text-2xl font-bold text-[#0B1F3A]">{church.name}</h1>
            <p className="text-sm text-slate-600">
              {[church.denomination, church.city, church.district, church.state].filter(Boolean).join(' • ')}
            </p>
            <button
              onClick={() => router.push(`/admin/login?church=${encodeURIComponent(church.churchCode)}`)}
              className="w-full py-2.5 bg-[#0B1F3A] text-white rounded-lg text-sm font-semibold"
            >
              Sign In as {church.churchCode} Admin
            </button>
          </>
        )}
      </div>
    </div>
  );
}
