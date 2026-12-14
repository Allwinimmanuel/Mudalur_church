'use client';

import React, { useEffect, useState, useCallback } from 'react';

import { API_ORIGIN } from '@/lib/apiConfig';

const API_URL = API_ORIGIN;

interface Announcement {
  id: number;
  title: string;
  content: string;
  isActive: boolean;
  publishedAt?: string;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminAnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');

  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'GENERAL',
    groomName: '',
    brideName: '',
    weddingDateTime: '',
    location: '',
    reception: '',
    memberName: '',
    age: '',
    passingDate: '',
    funeralDateTime: '',
    funeralLocation: '',
    condolence: '',
  });
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [editForm, setEditForm] = useState({ title: '', content: '', isActive: true });

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/announcements`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load announcements');
      setItems(Array.isArray(data) ? data : data.announcements || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load announcements');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      let computedContent = form.content;
      if (form.category === 'MARRIAGE') {
        computedContent = [
          'கர்த்தரால் திருமணத்தில் இணைக்கப்பட்டவர்கள்',
          form.groomName && form.brideName ? `${form.groomName} & ${form.brideName}` : '',
          form.weddingDateTime ? `Date & Time: ${form.weddingDateTime}` : '',
          form.location ? `Church/Location: ${form.location}` : '',
          form.reception ? `Reception: ${form.reception}` : '',
          form.content,
        ].filter(Boolean).join('\n');
      } else if (form.category === 'DEATH') {
        computedContent = [
          'கர்த்தருக்குள் நித்திரையடைந்தவர்கள்',
          form.memberName ? `Name: ${form.memberName}${form.age ? ` (Age ${form.age})` : ''}` : '',
          form.passingDate ? `Date of Passing: ${form.passingDate}` : '',
          form.funeralDateTime ? `Funeral: ${form.funeralDateTime}` : '',
          form.funeralLocation ? `Location: ${form.funeralLocation}` : '',
          form.condolence || form.content,
        ].filter(Boolean).join('\n');
      }
      const res = await fetch(`${API_URL}/api/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({
          title: form.title,
          content: computedContent,
          category: form.category,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to create announcement');
      setMessage(`Saved draft announcement: ${form.title}`);
      setForm({
        title: '',
        content: '',
        category: 'GENERAL',
        groomName: '',
        brideName: '',
        weddingDateTime: '',
        location: '',
        reception: '',
        memberName: '',
        age: '',
        passingDate: '',
        funeralDateTime: '',
        funeralLocation: '',
        condolence: '',
      });
      loadAnnouncements();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handlePublish = async (id: number) => {
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/announcements/${id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to publish announcement');
      setMessage(`Published announcement (${data.notified ?? 0} member(s) notified).`);
      loadAnnouncements();
    } catch (e: any) {
      setError(e.message || 'Failed to publish announcement');
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`${API_URL}/api/announcements/${editing.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setMessage(`Updated announcement: ${editForm.title}`);
      setEditing(null);
      loadAnnouncements();
    }
  };

  const handleDelete = async (a: Announcement) => {
    const res = await fetch(`${API_URL}/api/announcements/${a.id}`, { method: 'DELETE', headers: getHeaders() });
    if (res.ok) {
      setMessage(`Deleted announcement: ${a.title}`);
      loadAnnouncements();
    }
  };

  const filtered = items.filter((a) => !search.trim() || a.title.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Announcements Management</h1>
        <p className="text-sm text-slate-600">Total announcements: {filtered.length}</p>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <form onSubmit={handleCreate} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <h2 className="font-semibold text-sm text-[#0B1F3A]">Create Announcement</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <input required placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required placeholder="Content *" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">Create Announcement</button>
      </form>

      <div className="bg-white p-3 rounded-xl border border-slate-200">
        <input placeholder="Search announcements..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm w-full" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading announcements...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No announcements found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Title</th>
                <th className="text-left px-4 py-2.5">Content</th>
                <th className="text-left px-4 py-2.5">Status</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{a.title}</td>
                  <td className="px-4 py-2.5 text-slate-600">{a.content}</td>
                  <td className="px-4 py-2.5">{a.isActive ? 'Active' : 'Inactive'}</td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    <button onClick={() => { setEditing(a); setEditForm({ title: a.title, content: a.content, isActive: a.isActive }); }} className="px-2 py-1 text-xs border rounded">Edit</button>
                    <button onClick={() => handleDelete(a)} className="px-2 py-1 text-xs border rounded text-rose-600">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <form onSubmit={handleEditSave} className="bg-white p-4 rounded-xl border border-indigo-200 space-y-2">
          <div className="font-semibold text-sm">Edit Announcement</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input required value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
            <input required value={editForm.content} onChange={(e) => setEditForm({ ...editForm, content: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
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
