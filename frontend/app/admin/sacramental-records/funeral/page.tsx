'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface FuneralRecord {
  id: number;
  memberId?: number | null;
  deceasedName: string;
  dateOfDeath: string;
  funeralDate?: string | null;
  funeralVenue?: string | null;
  burialLocation?: string | null;
  officiatingPastor?: string | null;
  certificateNumber: string;
  nextOfKinName?: string | null;
  nextOfKinContact?: string | null;
  remarks?: string | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MemberOption {
  id: number;
  fullName: string;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function FuneralRecordsPage() {
  const [records, setRecords] = useState<FuneralRecord[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selected, setSelected] = useState<FuneralRecord | null>(null);
  const [editing, setEditing] = useState<FuneralRecord | null>(null);
  const [form, setForm] = useState({
    memberId: '',
    deceasedName: '',
    dateOfDeath: '',
    funeralDate: '',
    funeralVenue: '',
    burialLocation: '',
    officiatingPastor: '',
    certificateNumber: '',
    nextOfKinName: '',
    nextOfKinContact: '',
    remarks: '',
  });

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await fetch(`${API_URL}/api/sacramental/funeral?${params.toString()}`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load funeral records');
      setRecords(data.records || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [search, fromDate, toDate]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    fetch(`${API_URL}/api/members?limit=200`, { headers: getHeaders() })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(d?.error || 'Failed to load members');
        setMembers(Array.isArray(d) ? d : d?.members || d?.items || []);
      })
      .catch((e: unknown) => {
        setError((prev) => prev || (e instanceof Error ? e.message : 'Failed to load members'));
      });
  }, []);

  const handleMemberSelect = (val: string) => {
    const m = members.find((x) => String(x.id) === val);
    setForm({ ...form, memberId: val, deceasedName: m ? m.fullName : form.deceasedName });
  };

  const resetForm = () =>
    setForm({
      memberId: '',
      deceasedName: '',
      dateOfDeath: '',
      funeralDate: '',
      funeralVenue: '',
      burialLocation: '',
      officiatingPastor: '',
      certificateNumber: '',
      nextOfKinName: '',
      nextOfKinContact: '',
      remarks: '',
    });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/sacramental/funeral`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create record');
      setMessage(`Created funeral record: ${form.certificateNumber}`);
      resetForm();
      loadRecords();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const startEdit = (r: FuneralRecord) => {
    setEditing(r);
    setForm({
      memberId: r.memberId ? String(r.memberId) : '',
      deceasedName: r.deceasedName,
      dateOfDeath: r.dateOfDeath.slice(0, 10),
      funeralDate: r.funeralDate ? r.funeralDate.slice(0, 16) : '',
      funeralVenue: r.funeralVenue || '',
      burialLocation: r.burialLocation || '',
      officiatingPastor: r.officiatingPastor || '',
      certificateNumber: r.certificateNumber,
      nextOfKinName: r.nextOfKinName || '',
      nextOfKinContact: r.nextOfKinContact || '',
      remarks: r.remarks || '',
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/sacramental/funeral/${editing.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update record');
      setMessage(`Updated funeral record: ${form.certificateNumber}`);
      setEditing(null);
      resetForm();
      loadRecords();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleArchive = async (r: FuneralRecord) => {
    const res = await fetch(`${API_URL}/api/sacramental/funeral/${r.id}/archive`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify({ isArchived: true }),
    });
    if (res.ok) {
      setMessage(`Archived record: ${r.certificateNumber}`);
      loadRecords();
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Funeral Records</h1>
          <p className="text-sm text-slate-600">Total active funeral records: {records.length}</p>
        </div>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <form onSubmit={editing ? handleUpdate : handleCreate} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="font-semibold text-sm text-[#0B1F3A]">{editing ? `Edit Record: ${editing.certificateNumber}` : 'Add Funeral Record'}</h2>
          {editing && <button type="button" onClick={() => { setEditing(null); resetForm(); }} className="text-xs underline text-slate-600">Cancel Edit</button>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <select aria-label="Registered Member" value={form.memberId} onChange={(e) => handleMemberSelect(e.target.value)} className="border rounded px-3 py-1.5 text-sm">
            <option value="">Non-member / Manual</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
          </select>
          <input required placeholder="Deceased Full Name *" value={form.deceasedName} onChange={(e) => setForm({ ...form, deceasedName: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required type="date" aria-label="Date of Death" value={form.dateOfDeath} onChange={(e) => setForm({ ...form, dateOfDeath: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required placeholder="Certificate / Ref Number *" value={form.certificateNumber} onChange={(e) => setForm({ ...form, certificateNumber: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input type="datetime-local" aria-label="Funeral Service Date" value={form.funeralDate} onChange={(e) => setForm({ ...form, funeralDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Funeral Venue" value={form.funeralVenue} onChange={(e) => setForm({ ...form, funeralVenue: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Burial Location / Cemetery" value={form.burialLocation} onChange={(e) => setForm({ ...form, burialLocation: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Officiating Pastor / Minister" value={form.officiatingPastor} onChange={(e) => setForm({ ...form, officiatingPastor: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Next-of-Kin Name" value={form.nextOfKinName} onChange={(e) => setForm({ ...form, nextOfKinName: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Next-of-Kin Contact" value={form.nextOfKinContact} onChange={(e) => setForm({ ...form, nextOfKinContact: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Remarks" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} className="border rounded px-3 py-1.5 text-sm md:col-span-2" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">
          {editing ? 'Save Changes' : 'Create Record'}
        </button>
      </form>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2 items-center">
        <input placeholder="Search deceased name or certificate..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm min-w-[240px]" />
        <input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="border rounded px-2.5 py-1.5 text-sm" />
        <input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="border rounded px-2.5 py-1.5 text-sm" />
        {(search || fromDate || toDate) && (
          <button onClick={() => { setSearch(''); setFromDate(''); setToDate(''); }} className="px-2.5 py-1.5 border rounded text-xs text-slate-600">Clear Filters</button>
        )}
      </div>

      {selected && (
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1 text-sm">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-[#0B1F3A]">Certificate Details: {selected.certificateNumber}</h3>
            <button onClick={() => setSelected(null)} className="text-xs underline">Close</button>
          </div>
          <p><strong>Deceased:</strong> {selected.deceasedName} | <strong>Date of Death:</strong> {new Date(selected.dateOfDeath).toLocaleDateString()}</p>
          <p><strong>Funeral:</strong> {selected.funeralDate ? new Date(selected.funeralDate).toLocaleString() : '—'} | <strong>Venue:</strong> {selected.funeralVenue || '—'}</p>
          <p><strong>Burial Location:</strong> {selected.burialLocation || '—'} | <strong>Officiant:</strong> {selected.officiatingPastor || '—'}</p>
          <p><strong>Next of Kin:</strong> {selected.nextOfKinName || '—'} ({selected.nextOfKinContact || '—'})</p>
          <p><strong>Remarks:</strong> {selected.remarks || '—'}</p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading funeral records...</div>
        ) : records.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No funeral records found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Certificate #</th>
                <th className="text-left px-4 py-2.5">Deceased</th>
                <th className="text-left px-4 py-2.5">Date of Death</th>
                <th className="text-left px-4 py-2.5">Burial Location</th>
                <th className="text-left px-4 py-2.5">Officiant</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{r.certificateNumber}</td>
                  <td className="px-4 py-2.5">{r.deceasedName}</td>
                  <td className="px-4 py-2.5">{new Date(r.dateOfDeath).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5">{r.burialLocation || '—'}</td>
                  <td className="px-4 py-2.5">{r.officiatingPastor || '—'}</td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    <button onClick={() => setSelected(r)} className="px-2 py-1 text-xs border rounded">View</button>
                    <button onClick={() => startEdit(r)} className="px-2 py-1 text-xs border rounded text-[#0B1F3A]">Edit</button>
                    <button onClick={() => handleArchive(r)} className="px-2 py-1 text-xs border rounded text-rose-600">Archive</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
