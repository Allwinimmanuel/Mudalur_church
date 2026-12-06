'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface MemberRow {
  id: number;
  fullName: string;
  phone?: string | null;
  status: string;
  ministry?: { name: string } | null;
}

const DEFAULT_DEPARTMENTS = ['Choir', 'Sunday School', 'Youth Ministry', 'Ushers', 'Prayer Team', 'Media Team', 'Worship Team'];

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminVolunteersPage() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/members?limit=200`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load volunteers');
      setMembers(Array.isArray(data) ? data : data.members || data.items || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load volunteers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const volunteers = members.filter((m) => Boolean(m.ministry?.name));
  const activeVolunteers = volunteers.filter((m) => m.status === 'ACTIVE');
  const inactiveVolunteers = volunteers.filter((m) => m.status !== 'ACTIVE');

  const filtered = volunteers.filter((v) => {
    if (search.trim() && !v.fullName.toLowerCase().includes(search.trim().toLowerCase())) return false;
    if (deptFilter && v.ministry?.name !== deptFilter) return false;
    return true;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Volunteer Management</h1>
        <p className="text-sm text-slate-600">Manage church departments, volunteer profiles, and assignments</p>
      </header>

      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Total Volunteers</div><div className="text-2xl font-bold">{volunteers.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Active</div><div className="text-2xl font-bold text-emerald-700">{activeVolunteers.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Inactive</div><div className="text-2xl font-bold text-amber-600">{inactiveVolunteers.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Departments</div><div className="text-2xl font-bold text-indigo-700">{DEFAULT_DEPARTMENTS.length}</div></div>
      </div>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2">
        <input placeholder="Search volunteer name..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm flex-1 min-w-[200px]" />
        <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="border rounded px-3 py-1.5 text-sm">
          <option value="">All Departments</option>
          {DEFAULT_DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <button type="button" onClick={() => { setSearch(''); setDeptFilter(''); }} className="px-3 py-1.5 border rounded text-sm">Clear</button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading volunteers...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No volunteers assigned to departments yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Volunteer</th>
                <th className="text-left px-4 py-2.5">Department</th>
                <th className="text-left px-4 py-2.5">Phone</th>
                <th className="text-left px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((v) => (
                <tr key={v.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{v.fullName}</td>
                  <td className="px-4 py-2.5">{v.ministry?.name || '—'}</td>
                  <td className="px-4 py-2.5">{v.phone || '—'}</td>
                  <td className="px-4 py-2.5">{v.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
