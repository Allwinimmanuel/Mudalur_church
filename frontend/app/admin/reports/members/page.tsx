'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5055').replace(/\/api\/?$/, '');

interface MemberRow {
  id: number;
  memberCode: string;
  fullName: string;
  gender?: string | null;
  status: string;
  phone?: string | null;
  email?: string | null;
}

export default function MemberReportsPage() {
  const [summary, setSummary] = useState({ total: 0, active: 0, archived: 0, male: 0, female: 0 });
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (status) params.set('status', status);
      const res = await fetch(`${API_BASE}/api/admin/reports/members?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to load member report');
      const data = await res.json();
      setSummary(data.summary);
      setMembers(data.members || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error loading member report');
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = () => {
    const rows = [
      'Code,FullName,Gender,Status,Phone,Email',
      ...members.map((m) => `${m.memberCode},"${m.fullName}",${m.gender || ''},${m.status},${m.phone || ''},${m.email || ''}`),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'member-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 text-[#0B1F3A]">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Member Reports</h1>
          <div className="flex gap-2">
            <button onClick={exportCsv} className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B1F3A] text-sm font-semibold">
              Export CSV
            </button>
            <Link href="/admin/reports" className="px-4 py-2 rounded-lg border bg-white text-sm">Back</Link>
          </div>
        </div>

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Total</div><div className="text-xl font-bold">{summary.total}</div></div>
          <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Active</div><div className="text-xl font-bold text-emerald-700">{summary.active}</div></div>
          <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Archived</div><div className="text-xl font-bold text-slate-600">{summary.archived}</div></div>
          <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Male</div><div className="text-xl font-bold">{summary.male}</div></div>
          <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Female</div><div className="text-xl font-bold">{summary.female}</div></div>
        </div>

        <div className="bg-white p-4 rounded-xl border flex flex-wrap gap-3">
          <input type="text" placeholder="Search member name..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded-lg px-3 py-2 text-sm w-64" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="border rounded-lg px-3 py-2 text-sm">
            <option value="">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="INACTIVE">INACTIVE</option>
          </select>
        </div>

        <div className="bg-white rounded-xl border overflow-x-auto">
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Loading members...</div>
          ) : members.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">No members found.</div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="p-3">Code</th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Gender</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Phone</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-b last:border-0">
                    <td className="p-3 font-mono text-xs">{m.memberCode}</td>
                    <td className="p-3 font-medium">{m.fullName}</td>
                    <td className="p-3">{m.gender || '—'}</td>
                    <td className="p-3">{m.status}</td>
                    <td className="p-3">{m.phone || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
