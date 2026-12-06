'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5055').replace(/\/api\/?$/, '');

export default function AdminReportsDashboardPage() {
  const [memberTotal, setMemberTotal] = useState<number | null>(null);
  const [attendanceTotal, setAttendanceTotal] = useState<number | null>(null);
  const [netBalance, setNetBalance] = useState<number | null>(null);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
    Promise.all([
      fetch(`${API_BASE}/api/admin/reports/members`, { headers }).then((r) => (r.ok ? r.json() : null)),
      fetch(`${API_BASE}/api/admin/reports/attendance`, { headers }).then((r) => (r.ok ? r.json() : null)),
      fetch(`${API_BASE}/api/finance/summary`, { headers }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([m, a, f]) => {
        if (m?.summary) setMemberTotal(m.summary.total);
        if (a) setAttendanceTotal(a.totalRecords ?? 0);
        if (f) setNetBalance(f.netBalance ?? 0);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 text-[#0B1F3A]">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Church Reports Center</h1>
            <p className="text-sm text-slate-600">Member, Attendance, and Finance Analytics</p>
          </div>
          <Link href="/admin" className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium bg-white">
            Back to Admin
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link href="/admin/reports/members" className="bg-white p-5 rounded-xl border border-slate-200 hover:border-[#0B1F3A] transition">
            <div className="text-xs uppercase text-slate-500">Member Reports</div>
            <div className="text-2xl font-bold mt-2">{memberTotal ?? '—'}</div>
            <p className="text-sm text-slate-600 mt-1">Demographics, status &amp; CSV export</p>
          </Link>

          <Link href="/admin/reports/attendance" className="bg-white p-5 rounded-xl border border-slate-200 hover:border-[#0B1F3A] transition">
            <div className="text-xs uppercase text-slate-500">Attendance Reports</div>
            <div className="text-2xl font-bold mt-2">{attendanceTotal ?? '—'}</div>
            <p className="text-sm text-slate-600 mt-1">Daily/weekly/monthly logs &amp; CSV export</p>
          </Link>

          <Link href="/admin/finance" className="bg-white p-5 rounded-xl border border-slate-200 hover:border-[#0B1F3A] transition">
            <div className="text-xs uppercase text-slate-500">Finance &amp; Donations</div>
            <div className="text-2xl font-bold mt-2">{netBalance !== null ? `₹${netBalance}` : '—'}</div>
            <p className="text-sm text-slate-600 mt-1">Offerings, donations, expenses &amp; CSV</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
