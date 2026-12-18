'use client';

import React, { useEffect, useState, useCallback } from 'react';

import { API_ORIGIN } from '@/lib/apiConfig';
import { getTodayDateStr, validateFutureDateTime } from '@/lib/dateValidation';

const API_URL = API_ORIGIN;

interface MemberOption {
  id: number;
  fullName: string;
}

interface PastoralVisit {
  id: number;
  visitDate: string;
  purpose: string;
  status: string;
  assignedTo?: string | null;
  notes?: string | null;
  member?: { fullName: string; phone?: string | null };
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminPastoralCarePage() {
  const [visits, setVisits] = useState<PastoralVisit[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [families, setFamilies] = useState<{ id: number; familyName: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 5000);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(t);
  }, [error]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [targetType, setTargetType] = useState<'member' | 'family'>('member');
  const [form, setForm] = useState({ memberId: '', familyId: '', visitDate: '', purpose: '', assignedTo: '', notes: '' });
  const [viewing, setViewing] = useState<PastoralVisit | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vRes, mRes, fRes] = await Promise.all([
        fetch(`${API_URL}/api/pastoral/visits`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/members?limit=200`, { headers: getHeaders() }),
        fetch(`${API_URL}/api/members/families/all`, { headers: getHeaders() }),
      ]);
      const vData = await vRes.json();
      if (!vRes.ok) throw new Error(vData.error || vData.message || 'Failed to load pastoral visits');
      setVisits(Array.isArray(vData) ? vData : vData.visits || []);

      if (mRes.ok) {
        const mData = await mRes.json();
        setMembers(Array.isArray(mData) ? mData : mData.members || mData.items || []);
      }
      if (fRes.ok) {
        const fData = await fRes.json();
        setFamilies(Array.isArray(fData) ? fData : fData.families || fData.items || []);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to load pastoral visits');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const dtErr = validateFutureDateTime(form.visitDate);
    if (dtErr) { setError(dtErr); return; }
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/pastoral/visits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({
          ...(targetType === 'family' ? { familyId: Number(form.familyId) } : { memberId: Number(form.memberId) }),
          visitDate: form.visitDate,
          purpose: form.purpose,
          assignedTo: form.assignedTo,
          notes: form.notes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to schedule visit');
      setMessage('Pastoral visit scheduled.');
      setForm({ memberId: '', familyId: '', visitDate: '', purpose: '', assignedTo: '', notes: '' });
      loadData();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const updateStatus = async (id: number, status: 'COMPLETED' | 'CANCELLED') => {
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/pastoral/visits/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update visit status');
      setMessage(`Visit marked ${status}.`);
      loadData();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const scheduledCount = visits.filter((v) => v.status === 'SCHEDULED').length;
  const completedCount = visits.filter((v) => v.status === 'COMPLETED').length;
  const cancelledCount = visits.filter((v) => v.status === 'CANCELLED').length;

  const filtered = visits.filter((v) => {
    if (search.trim() && !(v.member?.fullName || '').toLowerCase().includes(search.trim().toLowerCase())) return false;
    if (statusFilter && v.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Pastoral Care Management</h1>
        <p className="text-sm text-slate-600">Schedule pastoral visits, update status, and track member care</p>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Total Visits</div><div className="text-2xl font-bold">{visits.length}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Scheduled</div><div className="text-2xl font-bold text-indigo-700">{scheduledCount}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Completed</div><div className="text-2xl font-bold text-emerald-700">{completedCount}</div></div>
        <div className="bg-white p-4 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Cancelled</div><div className="text-2xl font-bold text-slate-500">{cancelledCount}</div></div>
      </div>

      <form onSubmit={handleCreate} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-sm text-[#0B1F3A]">Schedule Visit</h2>
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
            <button
              type="button"
              onClick={() => setTargetType('member')}
              className={`px-3 py-1 rounded-md font-medium ${targetType === 'member' ? 'bg-[#0B1F3A] text-white' : 'text-slate-600'}`}
            >
              Individual Member
            </button>
            <button
              type="button"
              onClick={() => setTargetType('family')}
              className={`px-3 py-1 rounded-md font-medium ${targetType === 'family' ? 'bg-[#0B1F3A] text-white' : 'text-slate-600'}`}
            >
              Family
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          {targetType === 'family' ? (
            <select required value={form.familyId} onChange={(e) => setForm({ ...form, familyId: e.target.value })} className="border rounded px-3 py-1.5 text-sm">
              <option value="">Select Family *</option>
              {families.map((f) => <option key={f.id} value={f.id}>{f.familyName}</option>)}
            </select>
          ) : (
            <select required value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })} className="border rounded px-3 py-1.5 text-sm">
              <option value="">Select Member *</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
            </select>
          )}
          <input required type="date" min={getTodayDateStr()} value={form.visitDate} onChange={(e) => setForm({ ...form, visitDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required placeholder="Purpose *" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required placeholder="Assigned To *" value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">Schedule Visit</button>
      </form>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2">
        <input placeholder="Search member name..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm flex-1 min-w-[200px]" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded px-3 py-1.5 text-sm">
          <option value="">All Status</option>
          <option value="SCHEDULED">SCHEDULED</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
        <button type="button" onClick={() => { setSearch(''); setStatusFilter(''); }} className="px-3 py-1.5 border rounded text-sm">Clear</button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading pastoral visits...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No pastoral visits recorded.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Member</th>
                <th className="text-left px-4 py-2.5">Purpose</th>
                <th className="text-left px-4 py-2.5">Assigned To</th>
                <th className="text-left px-4 py-2.5">Visit Date</th>
                <th className="text-left px-4 py-2.5">Status</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((v) => (
                <tr key={v.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{v.member?.fullName || '—'}</td>
                  <td className="px-4 py-2.5">{v.purpose}</td>
                  <td className="px-4 py-2.5">{v.assignedTo || '—'}</td>
                  <td className="px-4 py-2.5">{new Date(v.visitDate).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5">{v.status}</td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    <button onClick={() => setViewing(v)} className="px-2 py-1 text-xs border rounded">View</button>
                    {v.status === 'SCHEDULED' && (
                      <>
                        <button onClick={() => updateStatus(v.id, 'COMPLETED')} className="px-2 py-1 text-xs bg-emerald-600 text-white rounded">Complete</button>
                        <button onClick={() => updateStatus(v.id, 'CANCELLED')} className="px-2 py-1 text-xs border rounded text-rose-600">Cancel</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {viewing && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1 text-sm">
          <div className="flex justify-between"><strong>Visit Details</strong><button onClick={() => setViewing(null)} className="text-xs text-slate-500">Close</button></div>
          <div>Member: {viewing.member?.fullName || '—'} | Status: {viewing.status}</div>
          <div>Purpose: {viewing.purpose} | Assigned To: {viewing.assignedTo || '—'}</div>
          <div>Notes: {viewing.notes || '—'}</div>
        </div>
      )}
    </div>
  );
}
