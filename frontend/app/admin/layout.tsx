'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AdminNav } from '@/components/AdminNav';
import AdminChurchSelector from '@/components/AdminChurchSelector';

function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);

  const isPublicAdminEntry =
    pathname === '/admin/login' || /^\/admin\/ch\d+$/i.test(pathname || '');

  useEffect(() => {
    if (isPublicAdminEntry) {
      setAuthed(false);
      setReady(true);
      return;
    }
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('csim_token') || localStorage.getItem('token')
        : null;
    if (!token) {
      setAuthed(false);
      setReady(true);
      router.replace('/admin/login');
      return;
    }
    let mustChange = false;
    try {
      const raw = localStorage.getItem('csim_user');
      mustChange = Boolean(raw && JSON.parse(raw)?.mustChangePassword);
    } catch {}
    if (mustChange && pathname !== '/admin/change-password') {
      setAuthed(false);
      setReady(true);
      router.replace('/admin/change-password');
      return;
    }
    setAuthed(true);
    setReady(true);
  }, [pathname, isPublicAdminEntry, router]);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('csim_token');
      localStorage.removeItem('token');
      localStorage.removeItem('csim_user');
      localStorage.removeItem('admin_active_church_id');
    }
    setAuthed(false);
    router.replace('/admin/login');
  };

  if (isPublicAdminEntry) {
    return <div className="min-h-screen bg-[#F8FAFC]">{children}</div>;
  }

  if (!ready || !authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-slate-600">
        Redirecting to Church Connect Admin Login...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <AdminNav />
      <div className="bg-[#0B1F3A] px-4 py-1.5 flex justify-end items-center gap-3 border-b border-white/10">
        <AdminChurchSelector />
        <button
          onClick={handleLogout}
          className="px-3 py-1 rounded text-xs font-medium bg-white/10 text-white hover:bg-white/20"
        >
          Logout
        </button>
      </div>
      {children}
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0B1F3A]" />}>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </Suspense>
  );
}
