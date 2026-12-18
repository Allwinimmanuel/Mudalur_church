'use client';

import React, { useEffect, useState, useCallback } from 'react';

import { API_ORIGIN } from '@/lib/apiConfig';
import { getTodayDateStr, validateFutureDateTime } from '@/lib/dateValidation';

const API_URL = API_ORIGIN;

interface CalendarEvent {
  id: number;
  name: string;
  description?: string | null;
  startDate: string;
  venue?: string | null;
  category?: string | null;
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

export default function AdminCalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState<'MONTH' | 'AGENDA'>('MONTH');
  const [cursor, setCursor] = useState(() => new Date());
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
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
  const [form, setForm] = useState({ name: '', startDate: '', venue: '', description: '', category: '' });
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [editForm, setEditForm] = useState({ name: '', startDate: '', venue: '', description: '', category: '', status: 'UPCOMING' });

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/events/admin/all`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to load calendar events');
      setEvents(Array.isArray(data) ? data : data.events || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load calendar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const dtErr = validateFutureDateTime(form.startDate);
    if (dtErr) { setError(dtErr); return; }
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
      setForm({ name: '', startDate: '', venue: '', description: '', category: '' });
      loadEvents();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const startEdit = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    const dt = ev.startDate ? new Date(ev.startDate).toISOString().slice(0, 16) : '';
    setEditForm({
      name: ev.name || '',
      startDate: dt,
      venue: ev.venue || '',
      description: ev.description || '',
      category: ev.category || '',
      status: ev.status || 'UPCOMING',
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const dtErr = validateFutureDateTime(editForm.startDate);
    if (dtErr) { setError(dtErr); return; }
    if (!editingEvent) return;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/events/${editingEvent.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to update event');
      setMessage(`Updated event: ${editForm.name}`);
      setEditingEvent(null);
      loadEvents();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDelete = async (ev: CalendarEvent) => {
    const res = await fetch(`${API_URL}/api/events/${ev.id}`, { method: 'DELETE', headers: getHeaders() });
    if (res.ok) {
      setMessage(`Deleted event: ${ev.name}`);
      loadEvents();
    }
  };

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const categories = Array.from(new Set(events.map((e) => e.category).filter(Boolean) as string[]));

  const filtered = events.filter((ev) => {
    if (search.trim() && !ev.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    if (categoryFilter !== 'ALL' && (ev.category || '') !== categoryFilter) return false;
    if (dateFilter && ev.startDate.slice(0, 10) !== dateFilter) return false;
    const d = new Date(ev.startDate);
    if (!dateFilter && view === 'MONTH') return d.getFullYear() === year && d.getMonth() === month;
    return true;
  });

  const todayIso = new Date().toISOString().slice(0, 10);
  const todays = events.filter((ev) => ev.startDate.slice(0, 10) === todayIso);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Calendar</h1>
          <p className="text-sm text-slate-600">Monthly &amp; agenda view of church events ({todays.length} today)</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setView('MONTH')} className={`px-3 py-1.5 rounded text-sm border ${view === 'MONTH' ? 'bg-[#0B1F3A] text-white' : 'bg-white'}`}>Month</button>
          <button onClick={() => setView('AGENDA')} className={`px-3 py-1.5 rounded text-sm border ${view === 'AGENDA' ? 'bg-[#0B1F3A] text-white' : 'bg-white'}`}>Agenda</button>
        </div>
      </header>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <form onSubmit={handleCreate} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <h2 className="font-semibold text-sm text-[#0B1F3A]">Create Calendar Event</h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          <input required placeholder="Event Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required type="datetime-local" min={`${getTodayDateStr()}T00:00`} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Venue" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Category (e.g. WORSHIP)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">Create Event</button>
      </form>

      {editingEvent && (
        <form onSubmit={handleUpdate} className="bg-amber-50 p-4 rounded-xl border border-amber-200 space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold text-sm text-[#0B1F3A]">Edit Event: {editingEvent.name}</h2>
            <button type="button" onClick={() => setEditingEvent(null)} className="text-xs text-slate-600 underline">Cancel</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
            <input required placeholder="Event Name *" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white" />
            <input required type="datetime-local" min={`${getTodayDateStr()}T00:00`} value={editForm.startDate} onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white" />
            <input placeholder="Venue" value={editForm.venue} onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white" />
            <input placeholder="Category" value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white" />
            <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white">
              <option value="UPCOMING">UPCOMING</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
            <input placeholder="Description" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} className="border rounded px-3 py-1.5 text-sm bg-white" />
          </div>
          <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">Save Changes</button>
        </form>
      )}

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center gap-2">
        <div className="flex items-center gap-2">
          <button onClick={() => setCursor(new Date(year, month - 1, 1))} className="px-3 py-1 border rounded text-sm">Prev</button>
          <span className="font-semibold text-sm min-w-[140px] text-center">{monthLabel}</span>
          <button onClick={() => setCursor(new Date(year, month + 1, 1))} className="px-3 py-1 border rounded text-sm">Next</button>
          <button onClick={() => setCursor(new Date())} className="px-2.5 py-1 border rounded text-xs">Today</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="border rounded px-2.5 py-1.5 text-sm">
            <option value="ALL">All Types</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="date" aria-label="Filter by date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="border rounded px-2.5 py-1.5 text-sm" />
          <input placeholder="Search events..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm min-w-[180px]" />
          {(search || categoryFilter !== 'ALL' || dateFilter) && (
            <button onClick={() => { setSearch(''); setCategoryFilter('ALL'); setDateFilter(''); }} className="px-2.5 py-1.5 border rounded text-xs text-slate-600">Clear Filters</button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading calendar...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No events scheduled for this view.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Date</th>
                <th className="text-left px-4 py-2.5">Event</th>
                <th className="text-left px-4 py-2.5">Venue</th>
                <th className="text-left px-4 py-2.5">Status</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ev) => (
                <tr key={ev.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5">{new Date(ev.startDate).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5 font-medium">{ev.name}</td>
                  <td className="px-4 py-2.5">{ev.venue || '—'}</td>
                  <td className="px-4 py-2.5">{ev.status || 'UPCOMING'}</td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    <button onClick={() => startEdit(ev)} className="px-2 py-1 text-xs border rounded text-[#0B1F3A]">Edit</button>
                    <button onClick={() => handleDelete(ev)} className="px-2 py-1 text-xs border rounded text-rose-600">Delete</button>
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
