'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://mudalur-church.onrender.com').replace(/\/api\/?$/, '');

export default function AdminChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('csim_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/auth/admin/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update password');

      try {
        const raw = localStorage.getItem('csim_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          parsed.mustChangePassword = false;
          localStorage.setItem('csim_user', JSON.stringify(parsed));
        }
      } catch {}

      const host = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
      const isSubdomain = Boolean(host && host !== 'localhost' && host !== '127.0.0.1');
      let target = '/admin';
      if (!isSubdomain) {
        try {
          const u = JSON.parse(localStorage.getItem('csim_user') || '{}');
          if (u?.role === 'CHURCH_ADMIN' && u?.churchCode) {
            target = `/admin/${u.churchCode}`;
          }
        } catch {}
      }
      router.replace(target);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#0B1F3A]">Change Temporary Password</h1>
          <p className="text-sm text-slate-600 mt-1">
            You must set a new password before accessing your Church Admin dashboard.
          </p>
        </div>
        {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current (Temporary) Password</label>
            <input required type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password (min 8 chars)</label>
            <input required type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
            <input required type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900" />
          </div>
          <button type="submit" disabled={loading} className="w-full py-2.5 bg-[#0B1F3A] text-white rounded-lg text-sm font-semibold disabled:opacity-60">
            {loading ? 'Updating...' : 'Update Password & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
