'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface AnalyticsOverview {
  membership: { totalMembers: number; pendingMemberships: number; totalFamilies: number };
  events: { totalEvents: number; upcomingEvents: number };
  finance: { totalOfferings: number; totalExpenses: number; netBalance: number };
  volunteers: { departments: number };
  sacramental: { baptisms: number; confirmations: number; marriages: number; funerals: number };
  documents: { totalDocuments: number; expiringDocuments: number };
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/analytics/overview`, { headers: getHeaders() });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load analytics');
      setData(json);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleExportCsv = async () => {
    const res = await fetch(`${API_URL}/api/analytics/export.csv`, { headers: getHeaders() });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'church-analytics.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Analytics &amp; Reports</h1>
          <p className="text-sm text-slate-600">Real-time database metrics scoped to your active church</p>
        </div>
        <button onClick={handleExportCsv} className="px-4 py-2 bg-[#0B1F3A] text-white rounded text-sm font-medium">
          Export CSV
        </button>
      </header>

      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      {loading ? (
        <div className="p-6 text-sm text-slate-500">Loading analytics...</div>
      ) : data ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Approved Members</div><div className="text-2xl font-bold text-[#0B1F3A]">{data.membership.totalMembers}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Pending Memberships</div><div className="text-2xl font-bold text-amber-600">{data.membership.pendingMemberships}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Families</div><div className="text-2xl font-bold text-[#0B1F3A]">{data.membership.totalFamilies}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Upcoming Events</div><div className="text-2xl font-bold text-emerald-700">{data.events.upcomingEvents}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Total Offerings</div><div className="text-2xl font-bold text-emerald-700">₹{data.finance.totalOfferings.toLocaleString()}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Total Expenses</div><div className="text-2xl font-bold text-rose-600">₹{data.finance.totalExpenses.toLocaleString()}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Sacramental Records</div><div className="text-2xl font-bold text-[#0B1F3A]">{data.sacramental.baptisms + data.sacramental.confirmations + data.sacramental.marriages + data.sacramental.funerals}</div></div>
          <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Active Documents</div><div className="text-2xl font-bold text-[#0B1F3A]">{data.documents.totalDocuments}</div></div>
        </div>
      ) : null}
    </div>
  );
}
