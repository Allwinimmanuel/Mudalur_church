'use client';

import React, { useEffect, useState, useCallback } from 'react';

import { API_ORIGIN } from '@/lib/apiConfig';
import { getTodayDateStr, validateFutureDateTime } from '@/lib/dateValidation';

const API_URL = API_ORIGIN;

const CATEGORIES = ['GENERAL', 'EVENT', 'ANNOUNCEMENT', 'PASTORAL', 'VOLUNTEER', 'DOCUMENT'];

interface AdminNotification {
  id: number;
  userId: number;
  title: string;
  message: string;
  category: string;
  status: string;
  scheduledFor?: string | null;
  createdAt: string;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
  const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
  const h: Record<string, string> = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (churchId) h['X-Church-Id'] = churchId;
  return h;
}

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [summary, setSummary] = useState({ total: 0, sent: 0, scheduled: 0, cancelled: 0 });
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
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [form, setForm] = useState({
    title: '',
    message: '',
    category: 'GENERAL',
    targetType: 'ALL_APPROVED',
    scheduledFor: '',
  });

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
      const res = await fetch(`${API_URL}/api/notifications/admin/all?${params.toString()}`, { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load notifications');
      setNotifications(data.notifications || []);
      setSummary(data.summary || { total: 0, sent: 0, scheduled: 0, cancelled: 0 });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, categoryFilter]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.scheduledFor) {
      const dtErr = validateFutureDateTime(form.scheduledFor);
      if (dtErr) { setError(dtErr); return; }
    }
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/notifications/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getHeaders() },
        body: JSON.stringify({
          title: form.title,
          message: form.message,
          category: form.category,
          targetType: form.targetType,
          scheduledFor: form.scheduledFor || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send notification');
      setMessage(`${data.status === 'SCHEDULED' ? 'Scheduled' : 'Sent'} notification to ${data.createdCount} recipient(s)`);
      setForm({ title: '', message: '', category: 'GENERAL', targetType: 'ALL_APPROVED', scheduledFor: '' });
      loadNotifications();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleCancel = async (n: AdminNotification) => {
    const res = await fetch(`${API_URL}/api/notifications/${n.id}/cancel`, {
      method: 'PATCH',
      headers: getHeaders(),
    });
    if (res.ok) {
      setMessage(`Cancelled notification: ${n.title}`);
      loadNotifications();
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Church Notifications</h1>
        <p className="text-sm text-slate-600">Broadcast and schedule in-app notifications for approved church members</p>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Total</div><div className="text-xl font-bold text-[#0B1F3A]">{summary.total}</div></div>
        <div className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Sent</div><div className="text-xl font-bold text-emerald-700">{summary.sent}</div></div>
        <div className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Scheduled</div><div className="text-xl font-bold text-amber-600">{summary.scheduled}</div></div>
        <div className="bg-white p-3 rounded-xl border border-slate-200"><div className="text-xs text-slate-500">Cancelled</div><div className="text-xl font-bold text-slate-500">{summary.cancelled}</div></div>
      </div>

      {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-sm">{message}</div>}
      {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}

      <form onSubmit={handleBroadcast} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <h2 className="font-semibold text-sm text-[#0B1F3A]">Create Notification</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input required placeholder="Notification Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <select aria-label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="border rounded px-3 py-1.5 text-sm">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="datetime-local" min={`${getTodayDateStr()}T00:00`} aria-label="Schedule For" value={form.scheduledFor} onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })} className="border rounded px-3 py-1.5 text-sm" />
          <input required placeholder="Message *" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="border rounded px-3 py-1.5 text-sm md:col-span-3" />
        </div>
        <button type="submit" className="px-4 py-1.5 bg-[#0B1F3A] text-white rounded text-sm font-medium">
          {form.scheduledFor ? 'Schedule Notification' : 'Send Now'}
        </button>
      </form>

      <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap gap-2 items-center">
        <input placeholder="Search title or message..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded px-3 py-1.5 text-sm min-w-[200px]" />
        <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded px-2.5 py-1.5 text-sm">
          <option value="ALL">All Statuses</option>
          <option value="SENT">SENT</option>
          <option value="SCHEDULED">SCHEDULED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
        <select aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="border rounded px-2.5 py-1.5 text-sm">
          <option value="ALL">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading notifications...</div>
        ) : notifications.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No notifications found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="text-left px-4 py-2.5">Title</th>
                <th className="text-left px-4 py-2.5">Category</th>
                <th className="text-left px-4 py-2.5">Status</th>
                <th className="text-left px-4 py-2.5">Created</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {notifications.map((n) => (
                <tr key={n.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium">{n.title}</td>
                  <td className="px-4 py-2.5">{n.category}</td>
                  <td className="px-4 py-2.5">{n.status}</td>
                  <td className="px-4 py-2.5">{new Date(n.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5 text-right">
                    {n.status === 'SCHEDULED' && (
                      <button onClick={() => handleCancel(n)} className="px-2 py-1 text-xs border rounded text-rose-600">Cancel</button>
                    )}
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
