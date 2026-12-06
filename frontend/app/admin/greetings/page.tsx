'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface GreetingLogRow {
  id: number;
  occasionType: string;
  occasionYear: number;
  status: string;
  sentAt?: string | null;
  errorMessage?: string | null;
  member?: { fullName: string; email?: string | null };
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminGreetingsPage() {
  const [history, setHistory] = useState<GreetingLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [occasion, setOccasion] = useState('BIRTHDAY');
  const [template, setTemplate] = useState('Dear {{memberName}}, wishing you a blessed {{occasion}} from {{churchName}}!');
  const [previewCount, setPreviewCount] = useState<number | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/pastoral/greetings/history`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load greetings');
      setHistory(Array.isArray(data) ? data : data.history || data.logs || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load greetings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handlePreview = async () => {
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/pastoral/greetings/bulk/preview?occasion=${encodeURIComponent(occasion)}`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Preview failed');
      const list = Array.isArray(data) ? data : data.recipients || data.eligible || [];
      setPreviewCount(list.length);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const sentCount = history.filter((h) => h.status === 'SENT').length;
  const failedCount = history.filter((h) => h.status === 'FAILED').length;
  const pendingCount = history.filter((h) => h.status === 'PENDING' || h.status === 'SENDING').length;

  const renderedPreview = template
    .replace(/\{\{memberName\}\}/g, 'Sample Member')
    .replace(/\{\{spouseName\}\}/g, 'Sample Spouse')
    .replace(/\{\{churchName\}\}/g, 'Active Church')
    .replace(/\{\{occasion\}\}/g, occasion);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Greetings Management</h1>
        <p className="text-sm text-slate-600">Manage greeting templates, previews, and delivery history</p>
      </header>

      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Total Greetings</div><div className="text-2xl font-bold">{history.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Pending / Scheduled</div><div className="text-2xl font-bold text-amber-600">{pendingCount}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Sent</div><div className="text-2xl font-bold text-emerald-700">{sentCount}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Failed</div><div className="text-2xl font-bold text-rose-700">{failedCount}</div></div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <h2 className="font-semibold text-sm text-[#0B1F3A]">Greeting Template &amp; Preview</h2>
        <div className="flex flex-wrap gap-2">
          <select value={occasion} onChange={(e) => setOccasion(e.target.value)} className="border rounded px-3 py-1.5 text-sm">
            <option value="BIRTHDAY">Birthday</option>
            <option value="ANNIVERSARY">Wedding Anniversary</option>
            <option value="CHRISTMAS">Christmas</option>
            <option value="EASTER">Easter</option>
            <option value="NEW_YEAR">New Year</option>
            <option value="FESTIVAL">Church Festival</option>
            <option value="CUSTOM">Custom</option>
          </select>
          <button type="button" onClick={handlePreview} className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">Preview Eligible Recipients</button>
          {previewCount !== null && <span className="text-sm text-slate-700 self-center">Eligible: {previewCount}</span>}
        </div>
        <textarea rows={3} value={template} onChange={(e) => setTemplate(e.target.value)} className="border rounded px-3 py-2 text-sm w-full" />
        <div className="p-3 bg-slate-50 rounded border text-xs text-slate-700">
          <strong>Rendered Preview:</strong> {renderedPreview}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading greeting history...</div>
        ) : history.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No greeting delivery history yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Member</th>
                <th className="text-left px-4 py-2.5">Occasion</th>
                <th className="text-left px-4 py-2.5">Year</th>
                <th className="text-left px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{row.member?.fullName || '—'}</td>
                  <td className="px-4 py-2.5">{row.occasionType}</td>
                  <td className="px-4 py-2.5">{row.occasionYear}</td>
                  <td className="px-4 py-2.5">{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
