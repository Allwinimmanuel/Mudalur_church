'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Users,
  Music,
  Calendar,
  Bell,
  HeartHandshake,
  Download,
  LogOut,
  Plus,
} from 'lucide-react';
import { api, API_BASE_URL } from '@/lib/api';
import { MembersFamiliesPanel } from '@/components/MembersFamiliesPanel';

interface Stats {
  totalMembers: number;
  activeMembers: number;
  totalFamilies: number;
  maleMembers: number;
  femaleMembers: number;
  todayBirthdays: number;
  upcomingFestivals: number;
  totalSongs: number;
  totalAnnouncements: number;
  pendingPrayers: number;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'MEMBERS' | 'BULK IMPORT' | 'PASTORAL VISITS' | 'CELEBRATIONS' | 'EVENTS' | 'SONGS' | 'FESTIVALS' | 'ANNOUNCEMENTS'>('OVERVIEW');
  const [celebrations, setCelebrations] = useState<{
    todaysBirthdays: { id: number; fullName: string; age?: number; locality?: string }[];
    upcoming30Birthdays: { id: number; fullName: string; age?: number; daysUntil: number }[];
    upcoming30Anniversaries: { id: number; fullName: string; spouseName?: string; daysUntil: number }[];
  } | null>(null);
  const [pendingUpdates, setPendingUpdates] = useState<{ id: number; memberCode: string; fullName: string; pendingDob?: string; birthdayApprovalStatus: string; pendingAnniversary?: string; anniversaryApprovalStatus: string }[]>([]);
  const [greetingLogs, setGreetingLogs] = useState<{ id: number; occasionType: string; occasionYear: number; status: string; channel: string; member: { fullName: string } }[]>([]);
  const [adminEvents, setAdminEvents] = useState<{ id: number; name: string; categoryGroup?: string; category: string; startDate: string; venue?: string; isPublished: boolean; status: string }[]>([]);
  const [newEvent, setNewEvent] = useState({ name: '', categoryGroup: 'Worship Services', startDate: '', time: '', venue: 'Main Sanctuary', mapUrl: '', responsiblePerson: '', description: '', isPublished: true });
  const [adminFestivals, setAdminFestivals] = useState<{ id: number; name: string; startDate: string; categoryGroup?: string; isPublished: boolean; isCalculated?: boolean }[]>([]);
  const [festYear, setFestYear] = useState<number>(2026);
  const [festCatFilter, setFestCatFilter] = useState('All');
  const [festStatusFilter, setFestStatusFilter] = useState('All');
  const [festMsg, setFestMsg] = useState('');
  const [festLoading, setFestLoading] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    totalRows: number;
    validRows: Record<string, unknown>[];
    duplicateRows: { rowNumber: number; identifier: string; message: string }[];
    invalidRows: { rowNumber: number; identifier: string; message: string }[];
  } | null>(null);
  const [importResult, setImportResult] = useState<string>('');
  const [importHistory, setImportHistory] = useState<{ id: number; fileName: string; uploadedBy: string; totalRows: number; importedCount: number; duplicateCount: number; invalidCount: number; failedCount: number; createdAt: string }[]>([]);

  useEffect(() => {
    if (!importResult) return;
    const t = setTimeout(() => setImportResult(''), 4000);
    return () => clearTimeout(t);
  }, [importResult]);
  const [visits, setVisits] = useState<{ id: number; assignedTo: string; visitDate: string; purpose: string; status: string }[]>([]);
  const [newVisit, setNewVisit] = useState({ assignedTo: 'Parish Pastor', visitDate: '', purpose: '', notes: '' });
  const [members, setMembers] = useState<{ id: number; memberCode: string; fullName: string; phone: string; status: string }[]>([]);
  const [newMember, setNewMember] = useState({ fullName: '', phone: '', gender: 'MALE', village: 'Mudalur' });
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '', category: 'General' });
  const [newFestival, setNewFestival] = useState({ name: '', startDate: '', venue: 'Main Sanctuary' });

  useEffect(() => {
    const token = localStorage.getItem('csim_token');
    if (!token) {
      router.push('/login');
      return;
    }
    api.get('/dashboard/stats').then((r) => setStats(r.data)).catch(() => router.push('/login'));
    api.get('/members').then((r) => setMembers(r.data)).catch(() => {});
  }, [router]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.post('/members', newMember);
    setMembers([res.data, ...members]);
    setNewMember({ fullName: '', phone: '', gender: 'MALE', village: 'Mudalur' });
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/announcements', newAnnouncement);
    setNewAnnouncement({ title: '', content: '', category: 'General' });
    alert('Announcement published!');
  };

  const handleCreateFestival = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/festivals', newFestival);
    setNewFestival({ name: '', startDate: '', venue: 'Main Sanctuary' });
    alert('Festival saved!');
  };

  const handleLogout = () => {
    localStorage.removeItem('csim_token');
    localStorage.removeItem('csim_user');
    router.push('/login');
  };

  return (
    <div className="bg-[#F8F5EE] min-h-[85vh] py-8 px-4">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-[#0B1F3A] text-white p-6 rounded-2xl flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">
              C.S.I. St. Michael &amp; All Angels Church
            </p>
            <h1 className="text-2xl font-serif font-bold">Church Administration Dashboard</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await api.get('/members/export/excel', { responseType: 'blob' });
                  const url = window.URL.createObjectURL(new Blob([res.data]));
                  const link = document.createElement('a');
                  link.href = url;
                  link.setAttribute('download', 'mudalur-church-members.xlsx');
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                  window.URL.revokeObjectURL(url);
                } catch {
                  alert('Failed to export members. Please try again.');
                }
              }}
              className="inline-flex items-center gap-2 bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#e5c252] transition-colors"
            >
              <Download className="w-4 h-4" /> Export Members Excel
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg text-sm"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['OVERVIEW', 'MEMBERS', 'BULK IMPORT', 'PASTORAL VISITS', 'CELEBRATIONS', 'EVENTS', 'FESTIVALS', 'ANNOUNCEMENTS'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-lg text-xs font-bold tracking-wider uppercase ${
                activeTab === tab
                  ? 'bg-[#0B1F3A] text-[#D4AF37]'
                  : 'bg-white text-[#0B1F3A] border border-[#D4AF37]/30'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'OVERVIEW' && stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {[
              { label: 'Total Members', value: stats.totalMembers, icon: Users },
              { label: 'Active Members', value: stats.activeMembers, icon: Users },
              { label: 'Total Songs', value: stats.totalSongs, icon: Music },
              { label: 'Upcoming Festivals', value: stats.upcomingFestivals, icon: Calendar },
              { label: 'Pending Prayers', value: stats.pendingPrayers, icon: HeartHandshake },
              { label: 'Announcements', value: stats.totalAnnouncements, icon: Bell },
            ].map((card) => (
              <div key={card.label} className="bg-white p-5 rounded-xl border border-[#D4AF37]/30">
                <card.icon className="w-5 h-5 text-[#B8860B] mb-2" />
                <div className="text-2xl font-bold text-[#0B1F3A]">{card.value}</div>
                <div className="text-xs text-[#0B1F3A]/70">{card.label}</div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'MEMBERS' && (
          <MembersFamiliesPanel onSwitchAdminTab={(t) => setActiveTab(t)} />
        )}

        {activeTab === 'BULK IMPORT' && (
          <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-5 text-[#0B1F3A]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif font-bold text-lg">Bulk Member Import (Excel / CSV)</h2>
                <p className="text-xs text-[#0B1F3A]/70">Download the official template, upload your file to preview valid/duplicate/invalid rows, then confirm.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.get('/members/import/template', { responseType: 'blob' });
                    const url = window.URL.createObjectURL(new Blob([res.data]));
                    const link = document.createElement('a');
                    link.href = url;
                    link.setAttribute('download', 'mudalur-members-import-template.xlsx');
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                  }}
                  className="inline-flex items-center gap-2 bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  <Download className="w-4 h-4" /> Excel Template
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.get('/members/import/template-csv', { responseType: 'blob' });
                    const url = window.URL.createObjectURL(new Blob([res.data]));
                    const link = document.createElement('a');
                    link.href = url;
                    link.setAttribute('download', 'mudalur-members-import-template.csv');
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                  }}
                  className="inline-flex items-center gap-2 bg-white border border-[#D4AF37]/50 text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  <Download className="w-4 h-4" /> CSV Template
                </button>
              </div>
            </div>

            <input
              type="file"
              accept=".xlsx,.csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setImportResult('');
                const form = new FormData();
                form.append('file', file);
                const res = await api.post('/members/import/preview', form, {
                  headers: { 'Content-Type': 'multipart/form-data' },
                });
                setImportPreview(res.data);
              }}
              className="block w-full text-sm text-[#0B1F3A] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-[#0B1F3A] file:text-white file:font-semibold"
            />

            {importPreview && (
              <div className="space-y-3 border-t pt-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-[#F8F5EE]"><div className="font-bold text-lg">{importPreview.totalRows}</div><div className="text-xs">Total Rows</div></div>
                  <div className="p-3 rounded-lg bg-green-50 text-green-800"><div className="font-bold text-lg">{importPreview.validRows.length}</div><div className="text-xs">Valid</div></div>
                  <div className="p-3 rounded-lg bg-amber-50 text-amber-800"><div className="font-bold text-lg">{importPreview.duplicateRows.length}</div><div className="text-xs">Duplicates</div></div>
                  <div className="p-3 rounded-lg bg-red-50 text-red-800"><div className="font-bold text-lg">{importPreview.invalidRows.length}</div><div className="text-xs">Invalid</div></div>
                </div>
                {importPreview.validRows.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.post('/members/import/confirm', importPreview);
                      setImportResult(`Imported ${res.data.importedCount} members successfully.`);
                      setImportPreview(null);
                      const mRes = await api.get('/members');
                      setMembers(mRes.data);
                    }}
                    className="bg-[#0B1F3A] text-white px-5 py-2.5 rounded-lg text-sm font-semibold"
                  >
                    Confirm &amp; Import {importPreview.validRows.length} Valid Members
                  </button>
                )}
              </div>
            )}
            {importResult && (
              <div className="p-3 rounded-lg bg-green-50 text-green-800 text-sm font-medium flex items-center justify-between">
                <span>{importResult}</span>
                <button type="button" onClick={() => setImportResult('')} className="text-xs font-bold px-2 hover:underline">×</button>
              </div>
            )}

            <div className="border-t pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-base">Import History</h3>
                <button type="button" onClick={async () => { const r = await api.get('/members/import/history'); setImportHistory(r.data); }} className="text-xs font-semibold underline">
                  Load Import History
                </button>
              </div>
              {importHistory.length > 0 && (
                <table className="w-full text-xs text-left">
                  <thead><tr className="border-b uppercase text-[#0B1F3A]/60"><th className="py-2">File</th><th className="py-2">Admin</th><th className="py-2">Total</th><th className="py-2">Imported</th><th className="py-2">Duplicates</th><th className="py-2">Invalid</th></tr></thead>
                  <tbody>
                    {importHistory.map((h) => (
                      <tr key={h.id} className="border-b last:border-0">
                        <td className="py-2 font-medium">{h.fileName}</td>
                        <td className="py-2">{h.uploadedBy}</td>
                        <td className="py-2">{h.totalRows}</td>
                        <td className="py-2 text-green-700 font-semibold">{h.importedCount}</td>
                        <td className="py-2 text-amber-700">{h.duplicateCount}</td>
                        <td className="py-2 text-red-700">{h.invalidCount + h.failedCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === 'PASTORAL VISITS' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-[#0B1F3A]">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/pastoral/visits', newVisit);
                setNewVisit({ assignedTo: 'Parish Pastor', visitDate: '', purpose: '', notes: '' });
                const res = await api.get('/pastoral/visits');
                setVisits(res.data);
              }}
              className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3"
            >
              <h2 className="font-serif font-bold text-lg">Plan Pastoral Visit</h2>
              <input required placeholder="Assigned Pastor / Elder" value={newVisit.assignedTo} onChange={(e) => setNewVisit({ ...newVisit, assignedTo: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input required type="date" value={newVisit.visitDate} onChange={(e) => setNewVisit({ ...newVisit, visitDate: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input required placeholder="Visit Purpose (e.g., Birthday Prayer)" value={newVisit.purpose} onChange={(e) => setNewVisit({ ...newVisit, purpose: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <textarea rows={2} placeholder="Notes" value={newVisit.notes} onChange={(e) => setNewVisit({ ...newVisit, notes: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg text-sm font-semibold">Schedule Visit</button>
            </form>

            <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-serif font-bold text-lg">Pastoral Home Visits</h2>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.get('/pastoral/visits');
                    setVisits(res.data);
                  }}
                  className="text-xs font-semibold text-[#0B1F3A] underline"
                >
                  Refresh Visits
                </button>
              </div>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b text-xs uppercase text-[#0B1F3A]/60">
                    <th className="py-2">Date</th>
                    <th className="py-2">Assigned To</th>
                    <th className="py-2">Purpose</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visits.map((v) => (
                    <tr key={v.id} className="border-b last:border-0">
                      <td className="py-2.5 text-xs">{String(v.visitDate).split('T')[0]}</td>
                      <td className="py-2.5 font-medium">{v.assignedTo}</td>
                      <td className="py-2.5">{v.purpose}</td>
                      <td className="py-2.5 text-xs font-semibold">{v.status}</td>
                      <td className="py-2.5">
                        {v.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/pastoral/visits/${v.id}`, { status: 'COMPLETED' });
                              const res = await api.get('/pastoral/visits');
                              setVisits(res.data);
                            }}
                            className="text-xs bg-green-700 text-white px-2.5 py-1 rounded"
                          >
                            Mark Completed
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'CELEBRATIONS' && (
          <div className="space-y-6 text-[#0B1F3A]">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-xl border border-[#D4AF37]/30">
              <div>
                <h2 className="font-serif font-bold text-lg">Birthdays, Anniversaries &amp; Greetings</h2>
                <p className="text-xs text-[#0B1F3A]/70">Manage upcoming celebrations, pending member date approvals, and Brevo/in-app greetings.</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const [cRes, pRes, gRes] = await Promise.all([
                    api.get('/pastoral/celebrations'),
                    api.get('/pastoral/pending-updates'),
                    api.get('/pastoral/greetings/history'),
                  ]);
                  setCelebrations(cRes.data);
                  setPendingUpdates(pRes.data);
                  setGreetingLogs(gRes.data);
                }}
                className="bg-[#0B1F3A] text-white px-4 py-2 rounded-lg text-xs font-semibold"
              >
                Load / Refresh Celebrations
              </button>
            </div>

            {celebrations && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-3">
                  <h3 className="font-serif font-bold text-base">Upcoming Birthdays (30 Days)</h3>
                  {celebrations.upcoming30Birthdays.length === 0 ? (
                    <p className="text-xs text-[#0B1F3A]/60">No birthdays in the next 30 days.</p>
                  ) : (
                    celebrations.upcoming30Birthdays.map((b) => (
                      <div key={b.id} className="flex items-center justify-between border-b pb-2 text-sm">
                        <div>
                          <div className="font-medium">{b.fullName} {b.age !== undefined ? `(${b.age} yrs)` : ''}</div>
                          <div className="text-xs text-[#0B1F3A]/60">{b.daysUntil === 0 ? 'Today!' : `In ${b.daysUntil} days`}</div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.post('/pastoral/greetings/send', {
                              memberId: b.id,
                              occasionType: 'BIRTHDAY',
                              language: 'EN',
                              message: `Happy Birthday ${b.fullName}! May God bless you abundantly.`,
                            });
                            const gRes = await api.get('/pastoral/greetings/history');
                            setGreetingLogs(gRes.data);
                          }}
                          className="text-xs bg-[#D4AF37] text-[#0B1F3A] px-2.5 py-1 rounded font-semibold"
                        >
                          Send Wish
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-3">
                  <h3 className="font-serif font-bold text-base">Upcoming Anniversaries (30 Days)</h3>
                  {celebrations.upcoming30Anniversaries.length === 0 ? (
                    <p className="text-xs text-[#0B1F3A]/60">No anniversaries in the next 30 days.</p>
                  ) : (
                    celebrations.upcoming30Anniversaries.map((a) => (
                      <div key={a.id} className="flex items-center justify-between border-b pb-2 text-sm">
                        <div>
                          <div className="font-medium">{a.fullName}{a.spouseName ? ` & ${a.spouseName}` : ''}</div>
                          <div className="text-xs text-[#0B1F3A]/60">{a.daysUntil === 0 ? 'Today!' : `In ${a.daysUntil} days`}</div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.post('/pastoral/greetings/send', {
                              memberId: a.id,
                              occasionType: 'ANNIVERSARY',
                              language: 'EN',
                              message: `Happy Wedding Anniversary ${a.fullName}! Wishing you God's continued blessings.`,
                            });
                            const gRes = await api.get('/pastoral/greetings/history');
                            setGreetingLogs(gRes.data);
                          }}
                          className="text-xs bg-[#D4AF37] text-[#0B1F3A] px-2.5 py-1 rounded font-semibold"
                        >
                          Send Wish
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-3">
              <h3 className="font-serif font-bold text-base">Pending Member Date Approvals</h3>
              {pendingUpdates.length === 0 ? (
                <p className="text-xs text-[#0B1F3A]/60">No pending birthday or anniversary updates.</p>
              ) : (
                pendingUpdates.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-2 text-xs">
                    <div>
                      <span className="font-mono text-[#B8860B] font-bold mr-2">{p.memberCode}</span>
                      <span className="font-semibold">{p.fullName}</span>
                    </div>
                    {p.birthdayApprovalStatus === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        <span>DOB: {String(p.pendingDob).split('T')[0]}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/pastoral/pending-updates/${p.id}`, { type: 'BIRTHDAY', action: 'APPROVE' });
                            const [r, c] = await Promise.all([api.get('/pastoral/pending-updates'), api.get('/pastoral/celebrations')]);
                            setPendingUpdates(r.data);
                            setCelebrations(c.data);
                          }}
                          className="bg-green-700 text-white px-2 py-0.5 rounded"
                        >
                          Approve DOB
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/pastoral/pending-updates/${p.id}`, { type: 'BIRTHDAY', action: 'REJECT' });
                            const r = await api.get('/pastoral/pending-updates');
                            setPendingUpdates(r.data);
                          }}
                          className="bg-red-600 text-white px-2 py-0.5 rounded"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                    {p.anniversaryApprovalStatus === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        <span>Anniv: {String(p.pendingAnniversary).split('T')[0]}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/pastoral/pending-updates/${p.id}`, { type: 'ANNIVERSARY', action: 'APPROVE' });
                            const [r, c] = await Promise.all([api.get('/pastoral/pending-updates'), api.get('/pastoral/celebrations')]);
                            setPendingUpdates(r.data);
                            setCelebrations(c.data);
                          }}
                          className="bg-green-700 text-white px-2 py-0.5 rounded"
                        >
                          Approve Anniv
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/pastoral/pending-updates/${p.id}`, { type: 'ANNIVERSARY', action: 'REJECT' });
                            const r = await api.get('/pastoral/pending-updates');
                            setPendingUpdates(r.data);
                          }}
                          className="bg-red-600 text-white px-2 py-0.5 rounded"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {greetingLogs.length > 0 && (
              <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
                <h3 className="font-serif font-bold text-base mb-3">Notification History</h3>
                <table className="w-full text-xs text-left">
                  <thead><tr className="border-b uppercase text-[#0B1F3A]/60"><th className="py-2">Member</th><th className="py-2">Occasion</th><th className="py-2">Year</th><th className="py-2">Channel</th><th className="py-2">Status</th></tr></thead>
                  <tbody>
                    {greetingLogs.map((g) => (
                      <tr key={g.id} className="border-b last:border-0">
                        <td className="py-2 font-medium">{g.member.fullName}</td>
                        <td className="py-2">{g.occasionType}</td>
                        <td className="py-2">{g.occasionYear}</td>
                        <td className="py-2">{g.channel}</td>
                        <td className="py-2 font-semibold">{g.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'EVENTS' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-[#0B1F3A]">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/events', newEvent);
                setNewEvent({ name: '', categoryGroup: 'Worship Services', startDate: '', time: '', venue: 'Main Sanctuary', mapUrl: '', responsiblePerson: '', description: '', isPublished: true });
                const res = await api.get('/events/admin/all');
                setAdminEvents(res.data);
              }}
              className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3"
            >
              <h2 className="font-serif font-bold text-lg">Create Church Event</h2>
              <input required placeholder="Event Title" value={newEvent.name} onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <select value={newEvent.categoryGroup} onChange={(e) => setNewEvent({ ...newEvent, categoryGroup: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]">
                <option value="Worship Services">Worship Services</option>
                <option value="Prayer Meetings">Prayer Meetings</option>
                <option value="Youth Ministry">Youth Ministry</option>
                <option value="Women's Ministry">Women&apos;s Ministry</option>
                <option value="Men's Ministry">Men&apos;s Ministry</option>
                <option value="Children's Ministry">Children&apos;s Ministry</option>
                <option value="Choir and Music">Choir and Music</option>
                <option value="Mission and Outreach">Mission and Outreach</option>
                <option value="Special Church Events">Special Church Events</option>
              </select>
              <input required type="date" value={newEvent.startDate} onChange={(e) => setNewEvent({ ...newEvent, startDate: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input placeholder="Time (e.g., 10:30 AM)" value={newEvent.time} onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input placeholder="Venue" value={newEvent.venue} onChange={(e) => setNewEvent({ ...newEvent, venue: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input placeholder="Google Maps Link (optional)" value={newEvent.mapUrl} onChange={(e) => setNewEvent({ ...newEvent, mapUrl: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <input placeholder="Coordinator Name" value={newEvent.responsiblePerson} onChange={(e) => setNewEvent({ ...newEvent, responsiblePerson: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <textarea rows={2} placeholder="Description" value={newEvent.description} onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
              <label className="flex items-center gap-2 text-xs font-medium">
                <input type="checkbox" checked={newEvent.isPublished} onChange={(e) => setNewEvent({ ...newEvent, isPublished: e.target.checked })} />
                Publish immediately to public website
              </label>
              <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg text-sm font-semibold">Save Event</button>
            </form>

            <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="font-serif font-bold text-lg">Church Events</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.post('/events/generate-annual-programme', { year: festYear });
                      alert(`Annual 10-Day Programme (${res.data.year}): ${res.data.createdCount} drafts created, ${res.data.skippedCount} skipped.`);
                      const evRes = await api.get('/events/admin/all');
                      setAdminEvents(evRes.data);
                    }}
                    className="text-xs bg-[#D4AF37] text-[#0B1F3A] px-3 py-1.5 rounded font-semibold"
                  >
                    Generate 23 Sep–2 Oct ({festYear})
                  </button>
                  <button type="button" onClick={async () => { const res = await api.get('/events/admin/all'); setAdminEvents(res.data); }} className="text-xs font-semibold underline">
                    Load / Refresh Events
                  </button>
                </div>
              </div>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b text-xs uppercase text-[#0B1F3A]/60">
                    <th className="py-2">Title</th>
                    <th className="py-2">Category</th>
                    <th className="py-2">Date</th>
                    <th className="py-2">Visibility</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {adminEvents.map((ev) => (
                    <tr key={ev.id} className="border-b last:border-0">
                      <td className="py-2.5 font-medium">{ev.name}</td>
                      <td className="py-2.5 text-xs">{ev.categoryGroup || ev.category}</td>
                      <td className="py-2.5 text-xs">{String(ev.startDate).split('T')[0]}</td>
                      <td className="py-2.5 text-xs font-semibold">{ev.isPublished ? 'Published' : 'Draft'}</td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/events/${ev.id}/publish`, { isPublished: !ev.isPublished });
                            const res = await api.get('/events/admin/all');
                            setAdminEvents(res.data);
                          }}
                          className="text-xs bg-[#0B1F3A] text-white px-2.5 py-1 rounded"
                        >
                          {ev.isPublished ? 'Unpublish' : 'Publish'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'FESTIVALS' && (
          <div className="space-y-6 text-[#0B1F3A]">
            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif font-bold text-lg">Yearly Liturgical Festival Drafts</h2>
                <p className="text-xs text-[#0B1F3A]/70">Generated drafts remain unpublished until you review and publish them.</p>
              </div>
              <div className="flex items-center gap-3">
                <select value={festYear} onChange={(e) => setFestYear(Number(e.target.value))} className="px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]">
                  {[2025, 2026, 2027, 2028, 2029].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={festLoading}
                  onClick={async () => {
                    setFestLoading(true);
                    setFestMsg('');
                    try {
                      const res = await api.post('/festivals/generate-drafts', { year: festYear });
                      setFestMsg(`Year ${res.data.year}: ${res.data.createdCount} drafts created, ${res.data.skippedCount} existing skipped.`);
                      const list = await api.get('/festivals/admin/all');
                      setAdminFestivals(list.data);
                    } catch {
                      setFestMsg('Failed to generate drafts.');
                    } finally {
                      setFestLoading(false);
                    }
                  }}
                  className="bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  {festLoading ? 'Generating...' : 'Generate Yearly Liturgical Drafts'}
                </button>
              </div>
            </div>

            {festMsg && <div className="p-3 rounded-lg bg-[#F8F5EE] border border-[#D4AF37]/40 text-sm font-medium">{festMsg}</div>}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form onSubmit={handleCreateFestival} className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3">
                <h2 className="font-serif font-bold text-lg">Add Festival / Community Event</h2>
                <input required placeholder="Festival Name" value={newFestival.name} onChange={(e) => setNewFestival({ ...newFestival, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
                <input required type="date" value={newFestival.startDate} onChange={(e) => setNewFestival({ ...newFestival, startDate: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
                <button type="submit" className="w-full bg-[#0B1F3A] text-white px-5 py-2.5 rounded-lg text-sm font-semibold">Save Festival</button>
              </form>

              <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30 overflow-x-auto space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif font-bold text-lg">Festival Calendar Records</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <select value={festCatFilter} onChange={(e) => setFestCatFilter(e.target.value)} className="px-2.5 py-1.5 border rounded text-xs bg-white text-[#0B1F3A]">
                      <option value="All">All Categories</option>
                      <option value="Liturgical">Liturgical</option>
                      <option value="Annual Church">Annual Church</option>
                      <option value="Community">Community</option>
                    </select>
                    <select value={festStatusFilter} onChange={(e) => setFestStatusFilter(e.target.value)} className="px-2.5 py-1.5 border rounded text-xs bg-white text-[#0B1F3A]">
                      <option value="All">All Status</option>
                      <option value="Published">Published</option>
                      <option value="Draft">Draft</option>
                    </select>
                    <button type="button" onClick={async () => { const res = await api.get('/festivals/admin/all'); setAdminFestivals(res.data); }} className="text-xs font-semibold underline">
                      Load / Refresh
                    </button>
                  </div>
                </div>
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b text-xs uppercase text-[#0B1F3A]/60">
                      <th className="py-2">Date</th>
                      <th className="py-2">Name</th>
                      <th className="py-2">Category</th>
                      <th className="py-2">Status</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminFestivals
                      .filter((f) => festCatFilter === 'All' || (f.categoryGroup || 'Annual Church') === festCatFilter)
                      .filter((f) => festStatusFilter === 'All' || (festStatusFilter === 'Published' ? f.isPublished : !f.isPublished))
                      .map((f) => (
                        <tr key={f.id} className="border-b last:border-0">
                          <td className="py-2.5 text-xs">{String(f.startDate).split('T')[0]}</td>
                          <td className="py-2.5 font-medium">{f.name}</td>
                          <td className="py-2.5 text-xs">{f.categoryGroup || 'Annual Church'}</td>
                          <td className="py-2.5 text-xs font-semibold">{f.isPublished ? 'Published' : 'Draft'}</td>
                          <td className="py-2.5 flex gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await api.patch(`/festivals/${f.id}/publish`, { isPublished: !f.isPublished });
                                const res = await api.get('/festivals/admin/all');
                                setAdminFestivals(res.data);
                              }}
                              className="text-xs bg-[#0B1F3A] text-white px-2 py-1 rounded"
                            >
                              {f.isPublished ? 'Unpublish' : 'Publish'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm(`Delete "${f.name}"?`)) return;
                                await api.delete(`/festivals/${f.id}`);
                                const res = await api.get('/festivals/admin/all');
                                setAdminFestivals(res.data);
                              }}
                              className="text-xs bg-red-600 text-white px-2 py-1 rounded"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ANNOUNCEMENTS' && (
          <form onSubmit={handlePublishAnnouncement} className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 max-w-lg space-y-3">
            <h2 className="font-serif font-bold text-lg text-[#0B1F3A]">Publish Announcement</h2>
            <input
              required
              placeholder="Announcement Title"
              value={newAnnouncement.title}
              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <textarea
              required
              rows={4}
              placeholder="Announcement details..."
              value={newAnnouncement.content}
              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <button type="submit" className="bg-[#0B1F3A] text-white px-5 py-2.5 rounded-lg text-sm font-semibold">
              Publish Notice
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
