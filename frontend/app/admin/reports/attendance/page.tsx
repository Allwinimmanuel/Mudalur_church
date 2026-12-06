'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5055').replace(/\/api\/?$/, '');

interface AttendanceRow {
  id: number;
  serviceDate: string;
  present: boolean;
  member?: { id: number; fullName: string; memberCode: string } | null;
}

export default function AttendanceReportsPage() {
  const [records, setRecords] = useState<AttendanceRow[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [presentCount, setPresentCount] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      const res = await fetch(`${API_BASE}/api/admin/reports/attendance?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to load attendance report');
      const data = await res.json();
      setRecords(data.records || []);
      setTotalRecords(data.totalRecords ?? 0);
      setPresentCount(data.presentCount ?? 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error loading attendance report');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = () => {
    const rows = [
      'Date,MemberCode,MemberName,Present',
      ...records.map((r) => `${r.serviceDate.slice(0, 10)},${r.member?.memberCode || ''},"${r.member?.fullName || ''}",${r.present}`),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'attendance-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 text-[#0B1F3A]">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Attendance Reports</h1>
          <div className="flex gap-2">
            <button onClick={exportCsv} className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B1F3A] text-sm font-semibold">
              Export CSV
            </button>
            <Link href="/admin/reports" className="px-4 py-2 rounded-lg border bg-white text-sm">Back</Link>
          </div>
        </div>

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Total Records</div><div className="text-2xl font-bold">{totalRecords}</div></div>
          <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Present</div><div className="text-2xl font-bold text-emerald-700">{presentCount}</div></div>
          <div className="bg-white p-4 rounded-xl border">
            <div className="text-xs text-slate-500">Attendance Rate</div>
            <div className="text-2xl font-bold">{totalRecords > 0 ? `${Math.round((presentCount / totalRecords) * 100)}%` : '—'}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border flex flex-wrap gap-3 items-center">
          <label className="text-sm">From: <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="border rounded-lg px-3 py-1.5 ml-1" /></label>
          <label className="text-sm">To: <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="border rounded-lg px-3 py-1.5 ml-1" /></label>
        </div>

        <div className="bg-white rounded-xl border overflow-x-auto">
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Loading attendance...</div>
          ) : records.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">No attendance records found.</div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Member</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="p-3">{r.serviceDate.slice(0, 10)}</td>
                    <td className="p-3">{r.member?.fullName || '—'}</td>
                    <td className="p-3">{r.present ? 'Present' : 'Absent'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
