'use client';

import React, { useEffect, useState } from 'react';
import { Check, X, Users } from 'lucide-react';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

interface PendingMembership {
  id: number;
  userId: number;
  membershipType: string;
  approvalStatus: string;
  createdAt: string;
  church: { churchCode: string; name: string };
  user?: {
    id: number;
    fullName?: string;
    phone?: string;
    member?: { id: number; fullName?: string; email?: string | null; phone?: string | null } | null;
  } | null;
}

export default function AdminMembershipsPage() {
  const [items, setItems] = useState<PendingMembership[]>([]);
  const [msg, setMsg] = useState('');

  const loadPending = async () => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('csim_token') : null;
      const res = await fetch(`${API_URL}/api/admin/memberships/pending`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      if (res.ok) setItems(data.memberships || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadPending();
  }, []);

  const handleAction = async (id: number, action: 'approve' | 'reject') => {
    setMsg('');
    const token = typeof window !== 'undefined' ? localStorage.getItem('csim_token') : null;
    const res = await fetch(`${API_URL}/api/admin/memberships/${id}/${action}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const data = await res.json();
    setMsg(data.message || `Membership ${action}d.`);
    loadPending();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-[#0B1F3A] text-white rounded-2xl p-6 flex items-center gap-3">
          <Users className="w-7 h-7 text-[#D4AF37]" />
          <div>
            <h1 className="text-xl font-bold">Pending Church Memberships</h1>
            <p className="text-xs text-slate-300">Approve or reject Primary &amp; Secondary church requests</p>
          </div>
        </div>

        {msg ? <p className="bg-amber-50 text-[#0B1F3A] text-sm font-semibold p-3 rounded-xl">{msg}</p> : null}

        <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
          {items.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">No pending membership requests.</p>
          ) : (
            items.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50">
                <div>
                  <span className="text-xs font-bold bg-[#0B1F3A] text-[#D4AF37] px-2 py-0.5 rounded mr-2">
                    {m.church.churchCode}
                  </span>
                  <span className="font-bold text-[#0B1F3A]">
                    {m.user?.member?.fullName || m.user?.fullName || `User #${m.userId}`}
                  </span>
                  <span className="ml-2 text-xs font-semibold text-slate-600">({m.membershipType})</span>
                  <p className="text-xs text-slate-500 mt-1">
                    {m.church.name}
                    {(m.user?.member?.phone || m.user?.phone) ? ` • ${m.user?.member?.phone || m.user?.phone}` : ''}
                    {m.user?.member?.email ? ` • ${m.user.member.email}` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAction(m.id, 'approve')}
                    className="inline-flex items-center gap-1 bg-emerald-600 text-white text-xs font-bold px-3 py-2 rounded-lg"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => handleAction(m.id, 'reject')}
                    className="inline-flex items-center gap-1 bg-rose-600 text-white text-xs font-bold px-3 py-2 rounded-lg"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
