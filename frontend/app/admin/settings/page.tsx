'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5055').replace(/\/api\/?$/, '');

export default function AdminChurchSettingsPage() {
  const [name, setName] = useState('');
  const [denomination, setDenomination] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('');
  const [pastorName, setPastorName] = useState('');
  const [pastorPhone, setPastorPhone] = useState('');
  const [churchCode, setChurchCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
    fetch(`${API_BASE}/api/admin/settings`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed to load church settings'))))
      .then((d) => {
        setName(d.name || '');
        setDenomination(d.denomination || '');
        setAddress(d.address || '');
        setCity(d.city || '');
        setDistrict(d.district || '');
        setState(d.state || '');
        setPastorName(d.pastorName || '');
        setPastorPhone(d.pastorPhone || '');
        setChurchCode(d.churchCode || '');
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
      const res = await fetch(`${API_BASE}/api/admin/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ name, denomination, address, city, district, state, pastorName, pastorPhone }),
      });
      if (!res.ok) throw new Error('Failed to update church settings');
      setNotice('Church settings saved.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update church settings');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 text-[#0B1F3A]">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Church Settings</h1>
            {churchCode && <p className="text-xs text-slate-500">Church ID: {churchCode} (read-only)</p>}
          </div>
          <Link href="/admin" className="px-4 py-2 rounded-lg border bg-white text-sm">Back to Admin</Link>
        </div>

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}
        {notice && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-sm">{notice}</div>}

        {loading ? (
          <div className="text-sm text-slate-500">Loading settings...</div>
        ) : (
          <form onSubmit={handleSave} className="bg-white p-6 rounded-xl border space-y-4">
            <div><label className="block text-sm font-medium mb-1">Church Name</label><input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
            <div><label className="block text-sm font-medium mb-1">Denomination</label><input type="text" value={denomination} onChange={(e) => setDenomination(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
            <div><label className="block text-sm font-medium mb-1">Address</label><input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div><label className="block text-sm font-medium mb-1">City</label><input type="text" required value={city} onChange={(e) => setCity(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
              <div><label className="block text-sm font-medium mb-1">District</label><input type="text" required value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
              <div><label className="block text-sm font-medium mb-1">State</label><input type="text" required value={state} onChange={(e) => setState(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium mb-1">Pastor Name</label><input type="text" value={pastorName} onChange={(e) => setPastorName(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
              <div><label className="block text-sm font-medium mb-1">Pastor Phone</label><input type="text" value={pastorPhone} onChange={(e) => setPastorPhone(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
            </div>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#0B1F3A] text-white text-sm font-medium">Save Settings</button>
          </form>
        )}
      </div>
    </div>
  );
}
