'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface FamilyMember {
  id: number;
  fullName: string;
  phone?: string | null;
  status: string;
}

interface Family {
  id: number;
  familyCode: string;
  familyName: string;
  headName?: string | null;
  phone?: string | null;
  address?: string | null;
  members?: FamilyMember[];
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminFamiliesPage() {
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');

  const [form, setForm] = useState({ familyName: '', headName: '', phone: '', address: '' });
  const [viewing, setViewing] = useState<Family | null>(null);
  const [editing, setEditing] = useState<Family | null>(null);
  const [editForm, setEditForm] = useState({ familyName: '', headName: '', phone: '', address: '' });

  const loadFamilies = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/members/families/all`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load families');
      setFamilies(Array.isArray(data) ? data : data.families || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load families');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFamilies();
  }, [loadFamilies]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/members/families`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to create family');
      setMessage(`Created family: ${form.familyName}`);
      setForm({ familyName: '', headName: '', phone: '', address: '' });
      loadFamilies();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/members/families/${editing.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to update family');
      setMessage(`Updated family: ${editForm.familyName}`);
      setEditing(null);
      loadFamilies();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDelete = async (f: Family) => {
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/members/families/${f.id}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || data.message || 'Failed to archive family');
      }
      setMessage(`Archived family: ${f.familyName}`);
      loadFamilies();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const filtered = families.filter((f) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      f.familyName.toLowerCase().includes(q) ||
      (f.headName || '').toLowerCase().includes(q) ||
      (f.phone || '').toLowerCase().includes(q) ||
      f.familyCode.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Families Management</h1>
        <p className="text-sm text-slate-600">Total families: {filtered.length}</p>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <form onSubmit={handleCreate} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <h2 className="font-semibold text-sm text-[#0B1F3A]">Create Family</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input required placeholder="Family Name *" value={form.familyName} onChange={(e) => setForm({ ...form, familyName: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Family Head" value={form.headName} onChange={(e) => setForm({ ...form, headName: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">Create Family</button>
      </form>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex gap-2">
        <input placeholder="Search family name, head, phone, or code..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm flex-1" />
        <button type="button" onClick={() => setSearch('')} className="px-3 py-1.5 border rounded text-sm">Clear</button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading families...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No families found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Code</th>
                <th className="text-left px-4 py-2.5">Family Name</th>
                <th className="text-left px-4 py-2.5">Head</th>
                <th className="text-left px-4 py-2.5">Members</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => (
                <tr key={f.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-mono text-xs">{f.familyCode}</td>
                  <td className="px-4 py-2.5 font-medium">{f.familyName}</td>
                  <td className="px-4 py-2.5">{f.headName || '—'}</td>
                  <td className="px-4 py-2.5">{f.members?.length ?? 0}</td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    <button onClick={() => setViewing(f)} className="px-2 py-1 text-xs border rounded">View</button>
                    <button onClick={() => { setEditing(f); setEditForm({ familyName: f.familyName, headName: f.headName || '', phone: f.phone || '', address: f.address || '' }); }} className="px-2 py-1 text-xs border rounded">Edit</button>
                    <button onClick={() => handleDelete(f)} className="px-2 py-1 text-xs border rounded text-rose-600">Archive</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {viewing && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1 text-sm">
          <div className="flex justify-between"><strong>{viewing.familyName} ({viewing.familyCode})</strong><button onClick={() => setViewing(null)} className="text-xs text-slate-500">Close</button></div>
          <div>Head: {viewing.headName || '—'} | Phone: {viewing.phone || '—'}</div>
          <div>Address: {viewing.address || '—'}</div>
          <div>Members ({viewing.members?.length ?? 0}): {(viewing.members || []).map((m) => m.fullName).join(', ') || 'None'}</div>
        </div>
      )}

      {editing && (
        <form onSubmit={handleEditSave} className="bg-white p-4 rounded-xl border border-indigo-200 space-y-2">
          <div className="font-semibold text-sm">Edit Family: {editing.familyName}</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input required value={editForm.familyName} onChange={(e) => setEditForm({ ...editForm, familyName: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
            <input value={editForm.headName} onChange={(e) => setEditForm({ ...editForm, headName: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
            <input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded text-xs">Save</button>
            <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 border rounded text-xs">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
