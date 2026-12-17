'use client';

import React, { useEffect, useState } from 'react';
import { ListOrdered, Plus, Trash2, CheckCircle2 } from 'lucide-react';

import { API_ORIGIN } from '@/lib/apiConfig';
import { getTodayDateStr } from '@/lib/dateValidation';

const API_URL = API_ORIGIN;

interface ProgrammeItem {
  uiKey?: string;
  itemType: string;
  title: string;
  assignedPerson?: string;
  bibleReference?: string;
  songInfo?: string;
}

interface OrderRecord {
  id: number;
  title: string;
  serviceDate: string;
  status: string;
  items: ProgrammeItem[];
}

export default function AdminOrderOfServicePage() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [title, setTitle] = useState('Sunday Morning Worship');
  const [serviceDate, setServiceDate] = useState('');
  const [items, setItems] = useState<ProgrammeItem[]>([
    { uiKey: 'opening-prayer', itemType: 'OPENING PRAYER', title: 'Invocation & Opening Prayer', assignedPerson: '' },
  ]);
  const [msg, setMsg] = useState('');

  const loadOrders = async () => {
    try {
      const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
      const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
      const query = churchId ? `?churchId=${encodeURIComponent(churchId)}` : '';
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (churchId) headers['X-Church-Id'] = churchId;
      const res = await fetch(`${API_URL}/api/admin/order-of-service${query}`, {
        headers,
      });
      const data = await res.json();
      if (res.ok) setOrders(data.orders || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setServiceDate(new Date().toISOString().slice(0, 10));
    void loadOrders();
  }, []);

  const addItem = () => {
    setItems([...items, { uiKey: crypto.randomUUID(), itemType: 'HYMN', title: '', assignedPerson: '' }]);
  };

  const saveOrder = async (status: 'DRAFT' | 'PUBLISHED') => {
    setMsg('');
    const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
    const churchId = Number(typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') || '1' : '1');
    const res = await fetch(`${API_URL}/api/order-of-service`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'X-Church-Id': String(churchId),
      },
      body: JSON.stringify({
        churchId,
        title,
        serviceDate,
        status,
        items: items.map(({ itemType, title: itemTitle, assignedPerson, bibleReference, songInfo }) => ({
          itemType,
          title: itemTitle,
          assignedPerson,
          bibleReference,
          songInfo,
        })),
      }),
    });
    if (res.ok) {
      setMsg(`Order of Service saved as ${status}.`);
      await loadOrders();
    } else {
      setMsg('Failed to save Order of Service.');
    }
  };

  const deleteOrder = async (id: number) => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
    const churchId = typeof window !== 'undefined' ? localStorage.getItem('admin_active_church_id') : null;
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (churchId) headers['X-Church-Id'] = churchId;
    await fetch(`${API_URL}/api/order-of-service/${id}`, {
      method: 'DELETE',
      headers,
    });
    await loadOrders();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-[#0B1F3A] text-white rounded-2xl p-6 flex items-center gap-3">
          <ListOrdered className="w-7 h-7 text-[#D4AF37]" />
          <div>
            <h1 className="text-xl font-bold">Order of Service Management</h1>
            <p className="text-xs text-slate-300">Create, edit, and publish weekly worship programmes</p>
          </div>
        </div>

        {msg ? <p className="bg-amber-50 text-[#0B1F3A] text-sm font-semibold p-3 rounded-xl">{msg}</p> : null}

        <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <input className="border rounded-xl px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Service Title" />
            <input className="border rounded-xl px-3 py-2 text-sm text-slate-900" type="date" min={getTodayDateStr()} value={serviceDate} onChange={(e) => setServiceDate(e.target.value)} />
          </div>

          <div className="space-y-2">
            {items.map((it, idx) => (
              <div key={it.uiKey} className="grid sm:grid-cols-3 gap-2">
                <input
                  className="border rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
                  placeholder="Type (e.g. SERMON, HYMN)"
                  value={it.itemType}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].itemType = e.target.value;
                    setItems(next);
                  }}
                />
                <input
                  className="border rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
                  placeholder="Programme Title"
                  value={it.title}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].title = e.target.value;
                    setItems(next);
                  }}
                />
                <input
                  className="border rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
                  placeholder="Assigned Person"
                  value={it.assignedPerson || ''}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].assignedPerson = e.target.value;
                    setItems(next);
                  }}
                />
                <textarea
                  rows={2}
                  className="md:col-span-3 border rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
                  placeholder="Paste Song Lyrics or Bible Verse / Reference (optional)..."
                  value={it.songInfo || it.bibleReference || ''}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], songInfo: e.target.value, bibleReference: '' };
                    setItems(next);
                  }}
                />
                {items.length > 1 && (
                  <div className="md:col-span-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      className="text-xs text-red-600 font-semibold hover:underline"
                    >
                      Remove Item
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <button onClick={addItem} className="inline-flex items-center gap-1 bg-slate-100 text-[#0B1F3A] text-xs font-bold px-4 py-2.5 rounded-xl">
              <Plus className="w-4 h-4" /> Add Programme Item
            </button>
            <button
              type="button"
              onClick={() => {
                setTitle('Sunday Morning Worship');
                setServiceDate(new Date().toISOString().slice(0, 10));
                setItems([
                  { itemType: 'OPENING PRAYER', title: 'Invocation & Opening Prayer', assignedPerson: 'Parish Pastor' },
                  { itemType: 'HYMN', title: 'Opening Hymn of Praise', assignedPerson: 'Church Choir' },
                  { itemType: 'SERMON', title: 'Word of God & Message', assignedPerson: 'Parish Pastor' },
                ]);
              }}
              className="inline-flex items-center gap-1 bg-[#FAF7F2] border border-[#D4AF37]/50 text-[#0B1F3A] text-xs font-bold px-4 py-2.5 rounded-xl"
            >
              Load Template
            </button>
            <button onClick={() => saveOrder('DRAFT')} className="bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl">
              Save Draft
            </button>
            <button onClick={() => saveOrder('PUBLISHED')} className="inline-flex items-center gap-1 bg-[#D4AF37] text-[#0B1F3A] text-xs font-bold px-4 py-2.5 rounded-xl">
              <CheckCircle2 className="w-4 h-4" /> Publish Service
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
          <h2 className="font-bold text-[#0B1F3A]">Saved Programmes ({orders.length})</h2>
          {orders.map((o) => (
            <div key={o.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded mr-2 ${o.status === 'PUBLISHED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                  {o.status}
                </span>
                <span className="font-bold text-[#0B1F3A]">{o.title}</span>
                <p className="text-xs text-slate-500 mt-1">{new Date(o.serviceDate).toLocaleDateString('en-IN')} • {o.items.length} items</p>
              </div>
              <button onClick={() => deleteOrder(o.id)} className="text-rose-600 p-2">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
