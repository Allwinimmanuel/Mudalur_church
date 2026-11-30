'use client';

import React, { useEffect, useState } from 'react';
import { HeartHandshake, Search, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';

const CATEGORIES = [
  'All', 'Church', 'Pastor', 'Families', 'Youth', 'Children',
  'Health', 'Mission', 'Community', 'Thanksgiving', 'Other',
];

interface PrayerPoint {
  id: string;
  title: string;
  description: string;
  category: string;
  startDate: string;
  status: 'ACTIVE' | 'ANSWERED';
}

export default function PrayerPointsPage() {
  const [points, setPoints] = useState<PrayerPoint[]>([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [requester, setRequester] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [reqCategory, setReqCategory] = useState('Church');
  const [requestText, setRequestText] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/prayer-points').then((r) => setPoints(r.data)).catch(() => {});
  }, []);

  const filtered = points.filter((p) => {
    if (category !== 'All' && p.category !== category) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="bg-[#F8F5EE] min-h-[75vh]">
      <div className="bg-[#0B1F3A] text-white py-10 sm:py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Intercession &amp; Fellowship</p>
        <h1 className="text-2xl sm:text-4xl font-serif font-bold mt-2">Church Prayer Points</h1>
        <p className="text-sm text-white/75 mt-2 max-w-2xl mx-auto">
          Join our congregation in daily prayer and share your prayer requests with the pastoral team.
        </p>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-3 gap-8 text-[#0B1F3A]">
        <div className="lg:col-span-2 space-y-5">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3 text-[#0B1F3A]/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search prayer points..."
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-white"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 border rounded-lg text-sm bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 text-sm text-[#0B1F3A]/70">
              No published prayer points match your filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filtered.map((p) => (
                <div key={p.id} className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-2 shadow-sm">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#8B6508] font-bold">{p.category}</span>
                    <span className={`font-semibold ${p.status === 'ANSWERED' ? 'text-green-700' : 'text-[#0B1F3A]/60'}`}>
                      {p.status} • {p.startDate}
                    </span>
                  </div>
                  <h2 className="font-serif font-bold text-base">{p.title}</h2>
                  <p className="text-xs leading-relaxed text-[#0B1F3A]/80 whitespace-pre-line">{p.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setMsg('');
            setErr('');
            if (!consent) { setErr('Please confirm consent before submitting.'); return; }
            setSubmitting(true);
            try {
              await api.post('/prayer-requests/public', {
                requester,
                contactInfo,
                requestText,
                category: reqCategory,
                isPrivate,
                consent,
              });
              setMsg('Prayer request submitted. Thank you!');
              setRequester('');
              setContactInfo('');
              setRequestText('');
              setConsent(false);
            } catch (e: unknown) {
              const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error;
              setErr(msg || 'Failed to submit prayer request.');
            } finally {
              setSubmitting(false);
            }
          }}
          className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3 h-fit"
        >
          <h2 className="font-serif font-bold text-lg flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-[#B8860B]" /> Submit Prayer Request
          </h2>
          {msg && (
            <div className="p-2.5 rounded bg-green-50 text-green-800 text-xs flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}
            </div>
          )}
          {err && <div className="p-2.5 rounded bg-red-50 text-red-700 text-xs">{err}</div>}
          <input value={requester} onChange={(e) => setRequester(e.target.value)} placeholder="Your Name (optional)" className="w-full px-3 py-2 border rounded-lg text-sm bg-white" />
          <input value={contactInfo} onChange={(e) => setContactInfo(e.target.value)} placeholder="Phone or Email (optional)" className="w-full px-3 py-2 border rounded-lg text-sm bg-white" />
          <select value={reqCategory} onChange={(e) => setReqCategory(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm bg-white">
            {CATEGORIES.filter((c) => c !== 'All').map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <textarea required rows={4} value={requestText} onChange={(e) => setRequestText(e.target.value)} placeholder="Write your prayer request *" className="w-full p-3 border rounded-lg text-sm bg-white" />
          <div className="flex gap-4 text-xs">
            <label className="flex items-center gap-1.5">
              <input type="radio" checked={isPrivate} onChange={() => setIsPrivate(true)} /> Private (Pastor/Admin only)
            </label>
            <label className="flex items-center gap-1.5">
              <input type="radio" checked={!isPrivate} onChange={() => setIsPrivate(false)} /> Public (requires approval)
            </label>
          </div>
          <label className="flex items-start gap-2 text-xs text-[#0B1F3A]/80">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
            <span>I consent to share this prayer request with the CSI Mudalur Church pastoral team.</span>
          </label>
          <button type="submit" disabled={submitting} className="w-full min-h-[44px] bg-[#0B1F3A] text-white py-2.5 rounded-lg text-sm font-semibold disabled:opacity-50">
            {submitting ? 'Submitting...' : 'Submit Prayer Request'}
          </button>
        </form>
      </div>
    </div>
  );
}
