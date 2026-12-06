'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5055').replace(/\/api\/?$/, '');

export default function AdminProfilePage() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
    fetch(`${API_BASE}/api/admin/profile`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed to load profile'))))
      .then((d) => {
        setFullName(d.fullName || '');
        setPhone(d.phone || '');
        setRole(typeof d.role === 'string' ? d.role : d.role?.name || '');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
      const res = await fetch(`${API_BASE}/api/admin/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ fullName, phone }),
      });
      if (!res.ok) throw new Error('Failed to update profile');
      setNotice('Profile updated.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update profile');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 text-[#0B1F3A]">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Admin Profile</h1>
            {role && <p className="text-xs text-slate-500">Role: {role}</p>}
          </div>
          <Link href="/admin" className="px-4 py-2 rounded-lg border bg-white text-sm">Back to Admin</Link>
        </div>

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}
        {notice && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-sm">{notice}</div>}

        {loading ? (
          <div className="text-sm text-slate-500">Loading profile...</div>
        ) : (
          <form onSubmit={handleSave} className="bg-white p-6 rounded-xl border space-y-4">
            <div><label className="block text-sm font-medium mb-1">Full Name</label><input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
            <div><label className="block text-sm font-medium mb-1">Phone</label><input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#0B1F3A] text-white text-sm font-medium">Save Profile</button>
          </form>
        )}
      </div>
    </div>
  );
}
