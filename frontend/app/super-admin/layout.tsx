'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);

  const isLoginPage = pathname === '/super-admin/login';

  useEffect(() => {
    if (isLoginPage) {
      setAuthed(false);
      setReady(true);
      return;
    }
    const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
    let role = '';
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('csim_user') : null;
      role = raw ? JSON.parse(raw)?.role || '' : '';
    } catch {}

    if (!token || role !== 'SUPER_ADMIN') {
      setAuthed(false);
      setReady(true);
      router.replace('/super-admin/login');
      return;
    }
    setAuthed(true);
    setReady(true);
  }, [pathname, isLoginPage, router]);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('csim_token');
      localStorage.removeItem('token');
      localStorage.removeItem('csim_user');
      localStorage.removeItem('admin_active_church_id');
    }
    setAuthed(false);
    router.replace('/super-admin/login');
  };

  if (isLoginPage) {
    return <div className="min-h-screen bg-slate-950">{children}</div>;
  }

  if (!ready || !authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-sm text-slate-300">
        Redirecting to Super Admin Login...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header style={{ backgroundColor: '#0F172A', color: '#FFFFFF' }} className="px-6 py-3 flex justify-between items-center">
        <div style={{ color: '#FFFFFF' }} className="font-bold text-sm tracking-wide">Church Connect — Super Admin Portal</div>
        <button
          onClick={handleLogout}
          style={{ backgroundColor: 'rgba(255,255,255,0.15)', color: '#FFFFFF' }}
          className="px-3 py-1 rounded text-xs font-medium hover:bg-white/20"
        >
          Logout
        </button>
      </header>
      {children}
    </div>
  );
}
