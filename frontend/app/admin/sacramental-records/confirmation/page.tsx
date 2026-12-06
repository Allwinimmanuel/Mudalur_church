'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface ConfirmationRecord {
  id: number;
  memberId?: number | null;
  memberName: string;
  confirmationDate: string;
  confirmationPlace?: string | null;
  officiatingBishop?: string | null;
  certificateNumber: string;
  remarks?: string | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function ConfirmationRecordsPage() {
  const [records, setRecords] = useState<ConfirmationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selected, setSelected] = useState<ConfirmationRecord | null>(null);
  const [editing, setEditing] = useState<ConfirmationRecord | null>(null);
  const [form, setForm] = useState({
    memberName: '',
    confirmationDate: '',
    confirmationPlace: '',
    officiatingBishop: '',
    certificateNumber: '',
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
      const res = await fetch(`${API_URL}/api/sacramental/confirmation?${params.toString()}`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load confirmation records');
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/sacramental/confirmation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create record');
      setMessage(`Created confirmation record: ${form.certificateNumber}`);
      setForm({ memberName: '', confirmationDate: '', confirmationPlace: '', officiatingBishop: '', certificateNumber: '', remarks: '' });
      loadRecords();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const startEdit = (r: ConfirmationRecord) => {
    setEditing(r);
    setForm({
      memberName: r.memberName,
      confirmationDate: r.confirmationDate.slice(0, 10),
      confirmationPlace: r.confirmationPlace || '',
      officiatingBishop: r.officiatingBishop || '',
      certificateNumber: r.certificateNumber,
      remarks: r.remarks || '',
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/sacramental/confirmation/${editing.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update record');
      setMessage(`Updated confirmation record: ${form.certificateNumber}`);
      setEditing(null);
      setForm({ memberName: '', confirmationDate: '', confirmationPlace: '', officiatingBishop: '', certificateNumber: '', remarks: '' });
      loadRecords();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleArchive = async (r: ConfirmationRecord) => {
    const res = await fetch(`${API_URL}/api/sacramental/confirmation/${r.id}/archive`, {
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
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Confirmation Records</h1>
          <p className="text-sm text-slate-600">Total active confirmation records: {records.length}</p>
        </div>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <form onSubmit={editing ? handleUpdate : handleCreate} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="font-semibold text-sm text-[#0B1F3A]">{editing ? `Edit Record: ${editing.certificateNumber}` : 'Add Confirmation Record'}</h2>
          {editing && <button type="button" onClick={() => setEditing(null)} className="text-xs underline text-slate-600">Cancel Edit</button>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input required placeholder="Member Full Name *" value={form.memberName} onChange={(e) => setForm({ ...form, memberName: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required type="date" value={form.confirmationDate} onChange={(e) => setForm({ ...form, confirmationDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required placeholder="Certificate Number *" value={form.certificateNumber} onChange={(e) => setForm({ ...form, certificateNumber: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Confirmation Place / Church" value={form.confirmationPlace} onChange={(e) => setForm({ ...form, confirmationPlace: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Officiating Bishop / Pastor" value={form.officiatingBishop} onChange={(e) => setForm({ ...form, officiatingBishop: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Remarks" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">
          {editing ? 'Save Changes' : 'Create Record'}
        </button>
      </form>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2 items-center">
        <input placeholder="Search member or certificate..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm min-w-[220px]" />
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
          <p><strong>Member:</strong> {selected.memberName}</p>
          <p><strong>Date:</strong> {new Date(selected.confirmationDate).toLocaleDateString()}</p>
          <p><strong>Place:</strong> {selected.confirmationPlace || '—'} | <strong>Bishop/Pastor:</strong> {selected.officiatingBishop || '—'}</p>
          <p><strong>Remarks:</strong> {selected.remarks || '—'}</p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading confirmation records...</div>
        ) : records.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No confirmation records found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Certificate #</th>
                <th className="text-left px-4 py-2.5">Member</th>
                <th className="text-left px-4 py-2.5">Date</th>
                <th className="text-left px-4 py-2.5">Bishop / Pastor</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{r.certificateNumber}</td>
                  <td className="px-4 py-2.5">{r.memberName}</td>
                  <td className="px-4 py-2.5">{new Date(r.confirmationDate).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5">{r.officiatingBishop || '—'}</td>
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
