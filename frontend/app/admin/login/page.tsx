'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Shield, Lock, User, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/admin/login', { username, password });
      localStorage.setItem('csim_token', res.data.token);
      localStorage.setItem('csim_user', JSON.stringify(res.data.user));
      if (res.data.user?.churchId) {
        localStorage.setItem('admin_active_church_id', String(res.data.user.churchId));
      } else {
        localStorage.removeItem('admin_active_church_id');
      }
      const host = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
      const isSubdomain = Boolean(host && host !== 'localhost' && host !== '127.0.0.1');
      if (isSubdomain && !res.data.user?.mustChangePassword) {
        router.push('/admin');
      } else {
        router.push(res.data.redirectTo || '/admin');
      }
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { error?: string } } };
      setError(errObj?.response?.data?.error || 'Invalid admin credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12 bg-[#071529]">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border-2 border-[#D4AF37]/40 overflow-hidden">
        <div className="p-6 text-center bg-[#0B1F3A]">
          <div className="w-14 h-14 rounded-full bg-[#D4AF37]/20 border-2 border-[#D4AF37] flex items-center justify-center mx-auto mb-3 text-[#D4AF37]">
            <Shield className="w-7 h-7" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#D4AF37] mb-1">
            Authorized Personnel Only
          </div>
          <h1 className="text-xl font-serif font-bold text-white">Church Admin Login</h1>
          <p className="text-xs text-white/60 mt-1">Super Admin &amp; Church Administration</p>
        </div>

        <div className="p-8">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              ⚠ {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-[#0B1F3A] mb-2 uppercase tracking-wider">
                Admin Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-3 text-[#0B1F3A]/40" />
                <input
                  type="text"
                  required
                  placeholder="admin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-[#D4AF37]/50 rounded-lg text-sm bg-white text-[#0B1F3A] placeholder:text-[#0B1F3A]/40 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B1F3A] mb-2 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-3 text-[#0B1F3A]/40" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-[#D4AF37]/50 rounded-lg text-sm bg-white text-[#0B1F3A] placeholder:text-[#0B1F3A]/40 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-[#0B1F3A] text-white py-3 rounded-xl font-semibold hover:bg-[#132f57] transition-all disabled:opacity-50 shadow-md"
            >
              {loading ? (
                <><RefreshCw className="w-4 h-4 animate-spin" /> Signing in...</>
              ) : (
                'Sign In as Admin'
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-gray-100 text-center text-xs text-[#0B1F3A]/70">
            Not an admin?{' '}
            <Link href="/login" className="font-semibold text-[#0B1F3A] hover:text-[#B8860B] underline">
              Member Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
