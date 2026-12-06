'use client';

import React, { useEffect, useState, useCallback } from 'react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface EventItem {
  id: number;
  name: string;
  description?: string | null;
  startDate: string;
  venue?: string | null;
  isPublished: boolean;
  status?: string;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'UPCOMING' | 'PAST'>('ALL');

  const [form, setForm] = useState({ name: '', description: '', startDate: '', venue: '', isPublished: true });
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [editForm, setEditForm] = useState({ name: '', description: '', startDate: '', venue: '' });

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/events/admin/all`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load events');
      setEvents(Array.isArray(data) ? data : data.events || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to create event');
      setMessage(`Created event: ${form.name}`);
      setForm({ name: '', description: '', startDate: '', venue: '', isPublished: true });
      loadEvents();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`${API_URL}/api/events/${editing.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getHeaders() },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setMessage(`Updated event: ${editForm.name}`);
      setEditing(null);
      loadEvents();
    }
  };

  const handleDelete = async (ev: EventItem) => {
    const res = await fetch(`${API_URL}/api/events/${ev.id}`, { method: 'DELETE', headers: getHeaders() });
    if (res.ok) {
      setMessage(`Deleted event: ${ev.name}`);
      loadEvents();
    }
  };

  const now = new Date();
  const filtered = events.filter((ev) => {
    if (search.trim() && !ev.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    const d = new Date(ev.startDate);
    if (filter === 'UPCOMING' && d < now) return false;
    if (filter === 'PAST' && d >= now) return false;
    return true;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Events Management</h1>
        <p className="text-sm text-slate-600">Total events: {filtered.length}</p>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <form onSubmit={handleCreate} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <h2 className="font-semibold text-sm text-[#0B1F3A]">Create Event</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input required placeholder="Event Title *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required type="datetime-local" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Location" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">Create Event</button>
      </form>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2">
        <input placeholder="Search event name..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm flex-1" />
        <select value={filter} onChange={(e) => setFilter(e.target.value as 'ALL' | 'UPCOMING' | 'PAST')} className="border rounded px-3 py-1.5 text-sm">
          <option value="ALL">All Events</option>
          <option value="UPCOMING">Upcoming</option>
          <option value="PAST">Past</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading events...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No events found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Title</th>
                <th className="text-left px-4 py-2.5">Date</th>
                <th className="text-left px-4 py-2.5">Location</th>
                <th className="text-left px-4 py-2.5">Published</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ev) => (
                <tr key={ev.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{ev.name}</td>
                  <td className="px-4 py-2.5">{new Date(ev.startDate).toLocaleString()}</td>
                  <td className="px-4 py-2.5">{ev.venue || '—'}</td>
                  <td className="px-4 py-2.5">{ev.isPublished ? 'Published' : 'Draft'}</td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    <button onClick={() => { setEditing(ev); setEditForm({ name: ev.name, description: ev.description || '', startDate: ev.startDate.slice(0, 16), venue: ev.venue || '' }); }} className="px-2 py-1 text-xs border rounded">Edit</button>
                    <button onClick={() => handleDelete(ev)} className="px-2 py-1 text-xs border rounded text-rose-600">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <form onSubmit={handleEditSave} className="bg-white p-4 rounded-xl border border-indigo-200 space-y-2">
          <div className="font-semibold text-sm">Edit Event: {editing.name}</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
            <input value={editForm.venue} onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
            <input value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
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
