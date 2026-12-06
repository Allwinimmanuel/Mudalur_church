'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface MemberRow {
  id: number;
  fullName: string;
  spouseName?: string | null;
  phone?: string | null;
  weddingAnniversary?: string | null;
  status: string;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminAnniversariesPage() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const all: MemberRow[] = [];
      let page = 1;
      while (true) {
        const res = await fetch(`${API_URL}/api/members?page=${page}&limit=200`, { headers: getHeaders() });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || data.message || 'Failed to load members');
        const batch: MemberRow[] = Array.isArray(data) ? data : data.members || data.items || [];
        all.push(...batch);
        const total = data.total ?? all.length;
        if (all.length >= total || batch.length === 0) break;
        page += 1;
      }
      setMembers(all);
    } catch (e: any) {
      setError(e.message || 'Failed to load anniversaries');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const parseDate = (isoStr: string) => {
    const [, m, d] = isoStr.slice(0, 10).split('-').map(Number);
    return { month: m, day: d };
  };

  const now = new Date();
  const todayMonth = now.getMonth() + 1;
  const todayDay = now.getDate();

  const withAnniv = members.filter((m) => Boolean(m.weddingAnniversary) && !Number.isNaN(new Date(m.weddingAnniversary!).getTime()));
  const withoutAnniv = members.filter((m) => !m.weddingAnniversary);

  const todays = withAnniv.filter((m) => {
    const { month, day } = parseDate(m.weddingAnniversary!);
    return month === todayMonth && day === todayDay;
  });

  const thisMonth = withAnniv.filter((m) => parseDate(m.weddingAnniversary!).month === todayMonth);

  const filtered = withAnniv.filter((m) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!m.fullName.toLowerCase().includes(q) && !(m.spouseName || '').toLowerCase().includes(q)) return false;
    }
    if (monthFilter && parseDate(m.weddingAnniversary!).month !== Number(monthFilter)) return false;
    return true;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Wedding Anniversary Management</h1>
        <p className="text-sm text-slate-600">Track today&apos;s and monthly wedding anniversaries</p>
      </header>

      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Today&apos;s Anniversaries</div><div className="text-2xl font-bold text-indigo-700">{todays.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">This Month</div><div className="text-2xl font-bold text-emerald-700">{thisMonth.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">With Anniversary</div><div className="text-2xl font-bold">{withAnniv.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Missing Date</div><div className="text-2xl font-bold text-amber-600">{withoutAnniv.length}</div></div>
      </div>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2">
        <input placeholder="Search couple or spouse name..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm flex-1 min-w-[200px]" />
        <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="border rounded px-3 py-1.5 text-sm">
          <option value="">All Months</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>Month {m}</option>
          ))}
        </select>
        <button type="button" onClick={() => { setSearch(''); setMonthFilter(''); }} className="px-3 py-1.5 border rounded text-sm">Clear</button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading anniversaries...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No anniversaries match the current filters.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Member</th>
                <th className="text-left px-4 py-2.5">Spouse</th>
                <th className="text-left px-4 py-2.5">Anniversary Date</th>
                <th className="text-left px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{m.fullName}</td>
                  <td className="px-4 py-2.5">{m.spouseName || '—'}</td>
                  <td className="px-4 py-2.5">{new Date(m.weddingAnniversary!).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5">{m.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
