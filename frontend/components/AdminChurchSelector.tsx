'use client';

import React, { useEffect, useState } from 'react';

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5055').replace(/\/api\/?$/, '');

interface Membership {
  id: number;
  membershipType: string;
  approvalStatus: string;
  church: { id: number; churchCode: string; name: string };
}

export default function AdminChurchSelector() {
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('csim_token') || localStorage.getItem('token');
    if (!token) return;
    fetch(`${API_ORIGIN}/api/churches/my-memberships`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const approved: Membership[] = (d?.memberships || []).filter(
          (m: Membership) => m.approvalStatus === 'APPROVED'
        );
        setMemberships(approved);
        if (approved.length > 0) {
          const saved = Number(localStorage.getItem('admin_active_church_id'));
          const match = approved.find((m) => m.church.id === saved) || approved[0];
          setSelectedId(match.church.id);
          localStorage.setItem('admin_active_church_id', String(match.church.id));
        }
      })
      .catch(() => {});
  }, []);

  if (memberships.length === 0) return null;

  if (memberships.length === 1) {
    const single = memberships[0].church;
    return (
      <div className="flex items-center gap-2 text-xs text-white/90 bg-white/10 px-3 py-1 rounded-md" data-testid="admin-church-identity">
        <span className="font-mono font-semibold text-[#D4AF37]">{single.churchCode}</span>
        <span>—</span>
        <span className="font-medium">{single.name}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-slate-300">Active Church:</span>
      <select
        aria-label="Active Church"
        value={selectedId ?? ''}
        onChange={(e) => {
          const id = Number(e.target.value);
          setSelectedId(id);
          localStorage.setItem('admin_active_church_id', String(id));
          window.location.reload();
        }}
        className="bg-[#132C4E] text-white text-xs font-semibold px-2.5 py-1 rounded border border-[#D4AF37]/40"
      >
        {memberships.map((m) => (
          <option key={m.church.id} value={m.church.id}>
            {m.church.name} ({m.church.churchCode})
          </option>
        ))}
      </select>
    </div>
  );
}
