'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Users, UserCheck, Home, UserPlus, Download, Upload, FileBarChart,
  Search, Plus, Eye, XCircle
} from 'lucide-react';
import { api } from '@/lib/api';

interface MemberRow {
  id: number;
  memberCode: string;
  fullName: string;
  gender?: string;
  dateOfBirth?: string;
  phone: string;
  email?: string;
  village?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'DECEASED';
  family?: { familyCode: string; familyName: string } | null;
}

interface StatsData {
  totalMembers: number;
  activeMembers: number;
  inactiveMembers: number;
  transferredMembers: number;
  deceasedMembers: number;
  totalFamilies: number;
  maleMembers: number;
  femaleMembers: number;
  childrenCount: number;
  youthCount: number;
  adultCount: number;
  seniorCount: number;
  recentMembers: MemberRow[];
}

interface FamilyRow {
  id: number;
  familyCode: string;
  familyName: string;
  headName?: string;
  members: { id: number; memberCode: string; fullName: string; relationship?: string; status: string }[];
}

export function MembersFamiliesPanel({ onSwitchAdminTab }: { onSwitchAdminTab?: (tab: 'BULK IMPORT') => void }) {
  const [tab, setTab] = useState<'OVERVIEW' | 'MEMBERS' | 'FAMILIES' | 'CARDS' | 'IMPORTS' | 'REPORTS'>('OVERVIEW');
  const [cards, setCards] = useState<{ id: number; memberId: number; isRevoked: boolean; issuedAt: string; member: { id: number; memberCode: string; fullName: string; status: string } }[]>([]);
  const [cardSearch, setCardSearch] = useState('');
  const [previewCard, setPreviewCard] = useState<{ fullName: string; memberCode: string; status: string; verifyUrl: string } | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [families, setFamilies] = useState<FamilyRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [ageGroupFilter, setAgeGroupFilter] = useState('');
  const [viewMember, setViewMember] = useState<MemberRow | null>(null);
  const [editMember, setEditMember] = useState<MemberRow | null>(null);
  const [showAddMember, setShowAddMember] = useState(false);
  const [showAddFamily, setShowAddFamily] = useState(false);
  const [newMember, setNewMember] = useState({ fullName: '', phone: '', email: '', gender: 'MALE', dateOfBirth: '', village: 'Mudalur' });
  const [newFamily, setNewFamily] = useState({ familyName: '', headName: '', village: 'Mudalur', address: '' });
  const [selectedFamily, setSelectedFamily] = useState<(FamilyRow & { address?: string; village?: string }) | null>(null);
  const [addMemberId, setAddMemberId] = useState<string>('');
  const [addRel, setAddRel] = useState<string>('Member');
  const [msg, setMsg] = useState('');
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [sRes, mRes, fRes, cRes] = await Promise.all([
        api.get('/members/statistics'),
        api.get('/members', {
          params: {
            search: search || undefined,
            status: statusFilter || undefined,
            gender: genderFilter || undefined,
            ageGroup: ageGroupFilter || undefined,
          },
        }),
        api.get('/members/families/all'),
        api.get('/members/cards/all').catch(() => ({ data: [] })),
      ]);
      setStats(sRes.data);
      setMembers(mRes.data);
      setFamilies(fRes.data);
      setCards(cRes.data);
    } catch {
      // handled by parent auth
    }
  }, [search, statusFilter, genderFilter, ageGroupFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(''), 4000);
    return () => clearTimeout(t);
  }, [msg]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    await api.post('/members', newMember);
    setNewMember({ fullName: '', phone: '', email: '', gender: 'MALE', dateOfBirth: '', village: 'Mudalur' });
    setShowAddMember(false);
    setMsg('Member added successfully.');
    loadAll();
  };

  const handleAddFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    await api.post('/members/families', newFamily);
    setNewFamily({ familyName: '', headName: '', village: 'Mudalur', address: '' });
    setShowAddFamily(false);
    setMsg('Family created successfully.');
    loadAll();
  };

  const exportExcel = async () => {
    const res = await api.get('/members/export/excel', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', 'mudalur-church-members.xlsx');
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const calcAge = (dob?: string) => {
    if (!dob) return '—';
    const d = new Date(dob);
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--;
    return age;
  };

  return (
    <div className="space-y-6 text-[#0B1F3A]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-serif font-bold">Members &amp; Families</h2>
          <p className="text-xs text-[#0B1F3A]/70">Manage church members, families and membership details.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowAddMember(true)} className="inline-flex items-center gap-1.5 bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-bold shadow-sm hover:bg-[#e5c252]">
            <Plus className="w-4 h-4" /> Add Member
          </button>
          <button onClick={() => setShowAddFamily(true)} className="inline-flex items-center gap-1.5 bg-white border border-[#D4AF37]/50 text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#F8F5EE]">
            <Plus className="w-4 h-4" /> Add Family
          </button>
          <a href="/admin/members" className="inline-flex items-center gap-1.5 bg-[#0B1F3A] text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#132f57]">
            Invite Members (Manual &amp; Excel)
          </a>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-green-800 text-sm flex items-center justify-between">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg('')} className="text-xs font-bold px-2 hover:underline">×</button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-[#D4AF37]/30 pb-2">
        {([
          ['OVERVIEW', 'Overview'],
          ['MEMBERS', 'Members'],
          ['FAMILIES', 'Families'],
          ['CARDS', 'Member Cards'],
          ['IMPORTS', 'Imports & Exports'],
          ['REPORTS', 'Reports'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${tab === key ? 'bg-[#D4AF37] text-[#0B1F3A]' : 'bg-white text-[#0B1F3A]/80 hover:bg-[#D4AF37]/20'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
          {[
            { label: 'Total Members', val: stats.totalMembers, icon: Users },
            { label: 'Active Members', val: stats.activeMembers, icon: UserCheck },
            { label: 'Total Families', val: stats.totalFamilies, icon: Home },
            { label: 'Male Members', val: stats.maleMembers, icon: Users },
            { label: 'Female Members', val: stats.femaleMembers, icon: Users },
            { label: 'Children (0-12)', val: stats.childrenCount, icon: Users },
            { label: 'Youth (13-35)', val: stats.youthCount, icon: Users },
            { label: 'Senior (60+)', val: stats.seniorCount, icon: Users },
          ].map((c) => (
            <div key={c.label} className="bg-white p-3.5 rounded-xl border border-[#D4AF37]/30 shadow-sm">
              <c.icon className="w-4 h-4 text-[#B8860B] mb-1" />
              <div className="text-xl font-bold">{c.val}</div>
              <div className="text-[11px] text-[#0B1F3A]/70">{c.label}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'OVERVIEW' && stats && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-6">
            <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-serif font-bold text-base">Recent Members</h3>
                <button onClick={() => setTab('MEMBERS')} className="text-xs font-semibold underline">View All Members →</button>
              </div>
              <table className="w-full text-xs text-left">
                <thead><tr className="border-b uppercase text-[#0B1F3A]/60"><th className="py-2">Member ID</th><th className="py-2">Name</th><th className="py-2">Family</th><th className="py-2">Gender</th><th className="py-2">Age</th><th className="py-2">Status</th></tr></thead>
                <tbody>
                  {stats.recentMembers.map((m) => (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="py-2.5 font-mono">{m.memberCode}</td>
                      <td className="py-2.5 font-semibold">{m.fullName}</td>
                      <td className="py-2.5">{m.family?.familyName || '—'}</td>
                      <td className="py-2.5">{m.gender || '—'}</td>
                      <td className="py-2.5">{calcAge(m.dateOfBirth)}</td>
                      <td className="py-2.5"><span className="px-2 py-0.5 rounded-full bg-green-100 text-green-800 font-semibold">{m.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-2 text-xs">
                <h3 className="font-serif font-bold text-sm">Membership Status</h3>
                <div>Active: <strong>{stats.activeMembers}</strong></div>
                <div>Inactive: <strong>{stats.inactiveMembers}</strong></div>
                <div>Transferred: <strong>{stats.transferredMembers}</strong></div>
                <div>Deceased: <strong>{stats.deceasedMembers}</strong></div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-2 text-xs">
                <h3 className="font-serif font-bold text-sm">Members by Age Group</h3>
                <div>Children (0–12): <strong>{stats.childrenCount}</strong></div>
                <div>Youth (13–35): <strong>{stats.youthCount}</strong></div>
                <div>Adults (36–59): <strong>{stats.adultCount}</strong></div>
                <div>Seniors (60+): <strong>{stats.seniorCount}</strong></div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-3">
              <h3 className="font-serif font-bold text-sm">Quick Actions</h3>
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                <button onClick={() => setShowAddMember(true)} className="p-2.5 rounded-lg bg-[#F8F5EE] hover:bg-[#D4AF37]/20 flex flex-col items-center gap-1"><UserPlus className="w-4 h-4" /> Add Member</button>
                <button onClick={() => setShowAddFamily(true)} className="p-2.5 rounded-lg bg-[#F8F5EE] hover:bg-[#D4AF37]/20 flex flex-col items-center gap-1"><Home className="w-4 h-4" /> Add Family</button>
                <button onClick={() => onSwitchAdminTab ? onSwitchAdminTab('BULK IMPORT') : setTab('IMPORTS')} className="p-2.5 rounded-lg bg-[#F8F5EE] hover:bg-[#D4AF37]/20 flex flex-col items-center gap-1"><Upload className="w-4 h-4" /> Import Excel</button>
                <button onClick={exportExcel} className="p-2.5 rounded-lg bg-[#F8F5EE] hover:bg-[#D4AF37]/20 flex flex-col items-center gap-1"><Download className="w-4 h-4" /> Export Members</button>
                <button onClick={() => setTab('CARDS')} className="p-2.5 rounded-lg bg-[#F8F5EE] hover:bg-[#D4AF37]/20 flex flex-col items-center gap-1"><Eye className="w-4 h-4" /> Member Cards</button>
                <button onClick={() => setTab('REPORTS')} className="p-2.5 rounded-lg bg-[#F8F5EE] hover:bg-[#D4AF37]/20 flex flex-col items-center gap-1"><FileBarChart className="w-4 h-4" /> Reports</button>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 space-y-3">
              <h3 className="font-serif font-bold text-sm">Search &amp; Filters</h3>
              <div className="flex gap-2">
                <input
                  placeholder="Name, Member ID, Phone..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setTab('MEMBERS');
                      loadAll();
                    }
                  }}
                  className="flex-1 px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setTab('MEMBERS');
                    loadAll();
                  }}
                  className="bg-[#0B1F3A] text-white px-3 py-2 rounded-lg text-xs font-semibold"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              </div>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setTab('MEMBERS');
                }}
                className="w-full px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]"
              >
                <option value="">All Status</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="TRANSFERRED">Transferred</option>
                <option value="DECEASED">Deceased</option>
              </select>
              <button onClick={() => { setSearch(''); setStatusFilter(''); }} className="w-full text-xs underline text-[#0B1F3A]/70">Reset Filters</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'MEMBERS' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-[#D4AF37]/30 flex flex-wrap items-center gap-3">
            <input
              placeholder="Search by Name, Member ID, Phone, or Email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-[200px] px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]">
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="TRANSFERRED">Transferred</option>
              <option value="DECEASED">Deceased</option>
            </select>
            <select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)} className="px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]">
              <option value="">All Genders</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
            <select value={ageGroupFilter} onChange={(e) => setAgeGroupFilter(e.target.value)} className="px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]">
              <option value="">All Age Groups</option>
              <option value="CHILDREN">Children (0–12)</option>
              <option value="YOUTH">Youth (13–35)</option>
              <option value="ADULTS">Adults (36–59)</option>
              <option value="SENIORS">Seniors (60+)</option>
            </select>
            <button
              type="button"
              onClick={() => { setSearch(''); setStatusFilter(''); setGenderFilter(''); setAgeGroupFilter(''); }}
              className="px-3 py-2 rounded-lg border text-xs font-semibold hover:bg-[#F8F5EE]"
            >
              Reset Filters
            </button>
          </div>

          <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead><tr className="border-b uppercase text-[#0B1F3A]/60"><th className="py-2">Member ID</th><th className="py-2">Name</th><th className="py-2">Family</th><th className="py-2">Phone</th><th className="py-2">Gender</th><th className="py-2">Age</th><th className="py-2">Status</th><th className="py-2">Actions</th></tr></thead>
              <tbody>
                {members.length === 0 ? (
                  <tr><td colSpan={8} className="py-6 text-center text-[#0B1F3A]/60">No members match the current search/filters.</td></tr>
                ) : (
                  members.map((m) => (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="py-2.5 font-mono">{m.memberCode}</td>
                      <td className="py-2.5 font-semibold">{m.fullName}</td>
                      <td className="py-2.5">{m.family?.familyName || '—'}</td>
                      <td className="py-2.5">{m.phone}</td>
                      <td className="py-2.5">{m.gender || '—'}</td>
                      <td className="py-2.5">{calcAge(m.dateOfBirth)}</td>
                      <td className="py-2.5 font-semibold">{m.status}</td>
                      <td className="py-2.5 flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => setViewMember(m)} className="px-2 py-1 rounded bg-[#F8F5EE] border text-[11px] font-semibold">View</button>
                        <button type="button" onClick={() => setEditMember(m)} className="px-2 py-1 rounded bg-[#D4AF37]/30 text-[11px] font-semibold">Edit</button>
                        <button
                          type="button"
                          onClick={async () => {
                            const next = m.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
                            await api.patch(`/members/${m.id}/status`, { status: next });
                            loadAll();
                          }}
                          className="px-2 py-1 rounded bg-[#0B1F3A] text-white text-[11px]"
                        >
                          {m.status === 'ACTIVE' ? 'Deactivate' : 'Restore'}
                        </button>
                        <div className="relative inline-block">
                          <button
                            type="button"
                            aria-label={`More actions for ${m.fullName}`}
                            onClick={() => setOpenMenuId(openMenuId === m.id ? null : m.id)}
                            className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 text-[11px] hover:bg-slate-50"
                          >
                            ⋮
                          </button>
                          {openMenuId === m.id && (
                            <div className="absolute right-0 mt-1 w-36 bg-white border border-slate-200 rounded shadow-lg z-30 text-left">
                              <button
                                type="button"
                                onClick={async () => {
                                  setOpenMenuId(null);
                                  if (!window.confirm(`Permanently delete ${m.fullName} (${m.email || m.phone}) from this church?\n\nThis action is permanent and cannot be undone. Pending invitations will be revoked, while their global account and other church memberships remain untouched.`)) {
                                    return;
                                  }
                                  try {
                                    await api.delete(`/members/${m.id}?permanent=true`);
                                    setMsg(`Deleted member: ${m.fullName}`);
                                    loadAll();
                                  } catch (err: any) {
                                    setMsg(err?.response?.data?.error || 'Failed to delete member');
                                  }
                                }}
                                className="w-full px-3 py-2 text-xs text-rose-700 hover:bg-rose-50 font-medium text-left"
                              >
                                Delete Member
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'FAMILIES' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {families.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={async () => {
                try {
                  const res = await api.get(`/members/families/${f.id}`);
                  setSelectedFamily(res.data);
                } catch {
                  setSelectedFamily(f);
                }
              }}
              className="text-left bg-white p-5 rounded-xl border border-[#D4AF37]/30 hover:border-[#D4AF37] hover:shadow-md transition-all space-y-2 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#B8860B] font-bold">{f.familyCode}</span>
                <span className="text-xs text-[#0B1F3A]/60">{f.members.length} members</span>
              </div>
              <h3 className="font-serif font-bold text-base">{f.familyName}</h3>
              {f.headName && <p className="text-xs text-[#0B1F3A]/70">Head: {f.headName}</p>}
              <div className="text-[11px] font-semibold text-[#0B1F3A] underline pt-1">View Details &amp; Family Tree →</div>
            </button>
          ))}
        </div>
      )}

      {tab === 'CARDS' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-3">
            <input
              placeholder="Search cards by Member Name or Member ID..."
              value={cardSearch}
              onChange={(e) => setCardSearch(e.target.value)}
              className="flex-1 min-w-[220px] px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]"
            />
          </div>
          <div className="bg-white p-5 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b uppercase text-[#0B1F3A]/60">
                  <th className="py-2">Member ID</th>
                  <th className="py-2">Name</th>
                  <th className="py-2">Card Status</th>
                  <th className="py-2">Issued</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {members
                  .filter((m) => !cardSearch || m.fullName.toLowerCase().includes(cardSearch.toLowerCase()) || m.memberCode.toLowerCase().includes(cardSearch.toLowerCase()))
                  .map((m) => {
                    const card = cards.find((c) => c.memberId === m.id);
                    return (
                      <tr key={m.id} className="border-b last:border-0">
                        <td className="py-2.5 font-mono">{m.memberCode}</td>
                        <td className="py-2.5 font-semibold">{m.fullName}</td>
                        <td className="py-2.5 font-semibold">
                          {!card ? 'Not Issued' : card.isRevoked ? 'Revoked' : 'Active'}
                        </td>
                        <td className="py-2.5">{card ? new Date(card.issuedAt).toLocaleDateString() : '—'}</td>
                        <td className="py-2.5 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await api.post(`/members/${m.id}/card/generate`);
                              setPreviewCard({
                                fullName: m.fullName,
                                memberCode: m.memberCode,
                                status: m.status,
                                verifyUrl: res.data.verifyUrl,
                              });
                              loadAll();
                            }}
                            className="px-2.5 py-1 rounded bg-[#D4AF37] text-[#0B1F3A] font-semibold"
                          >
                            {card ? 'Reissue Card' : 'Generate Card'}
                          </button>
                          {card && !card.isRevoked && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm(`Revoke membership card for ${m.fullName}?`)) return;
                                await api.patch(`/members/${m.id}/card/revoke`);
                                setMsg('Membership card revoked.');
                                loadAll();
                              }}
                              className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold"
                            >
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {previewCard && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white p-5 rounded-2xl max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base text-[#0B1F3A]">Digital Membership Card Preview</h3>
              <button type="button" onClick={() => setPreviewCard(null)}><XCircle className="w-5 h-5 text-[#0B1F3A]" /></button>
            </div>

            {/* Printable 85.6mm x 54mm ID Card */}
            <div
              id="printable-member-card"
              className="mx-auto w-full max-w-[360px] aspect-[85.6/54] bg-[#0B1F3A] text-white rounded-xl border-2 border-[#D4AF37] p-4 flex flex-col justify-between shadow-lg"
            >
              <div className="flex items-center justify-between border-b border-[#D4AF37]/40 pb-2">
                <div>
                  <div className="text-[9px] uppercase tracking-widest text-[#D4AF37] font-bold">
                    C.S.I. St. Michael &amp; All Angels Church
                  </div>
                  <div className="text-[9px] text-white/75">Mudalur, Tamil Nadu</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-green-600/30 border border-green-400/50 text-green-200 text-[9px] font-bold">
                  {previewCard.status}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 my-auto">
                <div className="space-y-1 min-w-0">
                  <div className="text-base font-serif font-bold truncate">{previewCard.fullName}</div>
                  <div className="text-[11px] font-mono text-[#D4AF37] font-semibold">{previewCard.memberCode}</div>
                  <div className="text-[9px] text-white/70">Scan QR to Verify Membership</div>
                </div>
                <div className="bg-white p-1 rounded-md shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(previewCard.verifyUrl)}`}
                    alt="Membership QR Code"
                    className="w-16 h-16"
                  />
                </div>
              </div>
            </div>

            <div className="bg-[#F8F5EE] p-2.5 rounded-lg text-[11px] break-all text-[#0B1F3A]">
              <span className="font-semibold">Verification Link: </span>
              <a href={previewCard.verifyUrl} target="_blank" rel="noopener noreferrer" className="underline">
                {previewCard.verifyUrl}
              </a>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(previewCard.verifyUrl)}`;
                  const win = window.open('', '_blank', 'width=450,height=300');
                  if (!win) { window.print(); return; }
                  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>Membership Card - ${previewCard.memberCode}</title>
  <style>
    @page { size: 85.6mm 54mm; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { margin: 0; padding: 0; width: 85.6mm; height: 54mm; overflow: hidden; background: #071B36; font-family: Georgia, serif; }
    .card { width: 85.6mm; height: 54mm; background: linear-gradient(135deg, #071B36 0%, #102D52 100%); color: #FFFFFF; border: 1.5px solid #D6A62E; padding: 4mm; display: flex; flex-direction: column; justify-content: space-between; }
    .hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #D6A62E; padding-bottom: 2mm; }
    .church { font-size: 7pt; font-weight: bold; color: #D6A62E; letter-spacing: 0.6px; text-transform: uppercase; }
    .loc { font-size: 6.5pt; color: #F4D98A; font-family: Arial, sans-serif; }
    .badge { font-size: 6.5pt; font-weight: bold; font-family: Arial, sans-serif; background: #166534; color: #FFFFFF; padding: 1mm 2.5mm; border-radius: 3px; border: 0.5px solid #86EFAC; }
    .body { display: flex; justify-content: space-between; align-items: center; gap: 3mm; }
    .name { font-size: 12pt; font-weight: bold; color: #FFFFFF; margin-bottom: 1mm; }
    .code { font-size: 8.5pt; font-family: monospace; color: #F4D98A; font-weight: bold; margin-bottom: 1.5mm; }
    .scan { font-size: 6pt; font-family: Arial, sans-serif; color: #D6A62E; text-transform: uppercase; letter-spacing: 0.5px; }
    .qr { background: #FFFFFF; padding: 1.5mm; border-radius: 3px; }
    .qr img { width: 16mm; height: 16mm; display: block; }
    .ftr { border-top: 0.5px solid #D6A62E; padding-top: 1.5mm; font-size: 5.5pt; font-family: Arial, sans-serif; color: #F4D98A; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="hdr">
      <div>
        <div class="church">C.S.I. St. Michael &amp; All Angels Church</div>
        <div class="loc">Mudalur, Tamil Nadu</div>
      </div>
      <div class="badge">${previewCard.status}</div>
    </div>
    <div class="body">
      <div>
        <div class="name">${previewCard.fullName}</div>
        <div class="code">${previewCard.memberCode}</div>
        <div class="scan">Scan to Verify Membership</div>
      </div>
      <div class="qr">
        <img src="${qrSrc}" alt="QR" onload="setTimeout(function(){ window.print(); }, 150);" />
      </div>
    </div>
    <div class="ftr">Official Digital Membership Card • C.S.I. Tirunelveli Diocese</div>
  </div>
</body>
</html>`);
                  win.document.close();
                }}
                className="flex-1 bg-[#D4AF37] text-[#0B1F3A] py-2 rounded-lg text-xs font-bold"
              >
                Print / Save PDF
              </button>
              <button type="button" onClick={() => setPreviewCard(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold text-[#0B1F3A]">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'IMPORTS' && (
        <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-4">
          <h3 className="font-serif font-bold text-lg">Bulk Member Import &amp; Export</h3>
          <div className="flex flex-wrap gap-3">
            <button onClick={exportExcel} className="bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-bold">Export All Members (Excel)</button>
            {onSwitchAdminTab && (
              <button onClick={() => onSwitchAdminTab('BULK IMPORT')} className="bg-[#0B1F3A] text-white px-4 py-2 rounded-lg text-sm font-semibold">Open Bulk Import Tool</button>
            )}
          </div>
        </div>
      )}

      {tab === 'REPORTS' && stats && (
        <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-4">
          <h3 className="font-serif font-bold text-lg">Parish Membership Reports</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div className="p-4 rounded-lg bg-[#F8F5EE]">Total: <strong>{stats.totalMembers}</strong></div>
            <div className="p-4 rounded-lg bg-[#F8F5EE]">Active: <strong>{stats.activeMembers}</strong></div>
            <div className="p-4 rounded-lg bg-[#F8F5EE]">Inactive: <strong>{stats.inactiveMembers}</strong></div>
            <div className="p-4 rounded-lg bg-[#F8F5EE]">Families: <strong>{stats.totalFamilies}</strong></div>
          </div>
          <button onClick={exportExcel} className="bg-[#0B1F3A] text-white px-4 py-2 rounded-lg text-sm font-semibold">Download Full Directory (Excel)</button>
        </div>
      )}

      {viewMember && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl max-w-md w-full space-y-3 text-sm">
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <div className="text-xs font-mono font-bold text-[#B8860B]">{viewMember.memberCode}</div>
                <h3 className="font-serif font-bold text-lg">{viewMember.fullName}</h3>
              </div>
              <button type="button" onClick={() => setViewMember(null)}><XCircle className="w-5 h-5" /></button>
            </div>
            <div><strong>Status:</strong> {viewMember.status}</div>
            <div><strong>Phone:</strong> {viewMember.phone}</div>
            <div><strong>Email:</strong> {viewMember.email || '—'}</div>
            <div><strong>Gender:</strong> {viewMember.gender || '—'}</div>
            <div><strong>Age:</strong> {calcAge(viewMember.dateOfBirth)}</div>
            <div><strong>Family:</strong> {viewMember.family?.familyName || 'Unassigned'}</div>
            <div><strong>Village:</strong> {viewMember.village || 'Mudalur'}</div>
          </div>
        </div>
      )}

      {editMember && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.put(`/members/${editMember.id}`, {
                fullName: editMember.fullName,
                phone: editMember.phone,
                email: editMember.email,
                gender: editMember.gender,
                dateOfBirth: editMember.dateOfBirth || undefined,
                weddingAnniversary:
                  (editMember as { weddingAnniversary?: string | null }).weddingAnniversary || undefined,
                spouseName:
                  (editMember as { spouseName?: string | null }).spouseName || undefined,
                village: editMember.village,
                status: editMember.status,
              });
              setEditMember(null);
              setMsg('Member updated successfully.');
              loadAll();
            }}
            className="bg-white p-6 rounded-2xl max-w-md w-full space-y-3"
          >
            <div className="flex items-center justify-between"><h3 className="font-serif font-bold text-lg">Edit Member</h3><button type="button" onClick={() => setEditMember(null)}><XCircle className="w-5 h-5" /></button></div>
            <input required value={editMember.fullName} onChange={(e) => setEditMember({ ...editMember, fullName: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <input required value={editMember.phone} onChange={(e) => setEditMember({ ...editMember, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <input type="email" placeholder="Email" value={editMember.email || ''} onChange={(e) => setEditMember({ ...editMember, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <select value={editMember.gender || 'MALE'} onChange={(e) => setEditMember({ ...editMember, gender: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select>
            <div>
              <label className="block text-[11px] font-bold text-[#0B1F3A]/70 mb-1 uppercase">Date of Birth (for Age)</label>
              <input
                type="date"
                value={editMember.dateOfBirth ? String(editMember.dateOfBirth).split('T')[0] : ''}
                onChange={(e) => setEditMember({ ...editMember, dateOfBirth: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#0B1F3A]/70 mb-1 uppercase">Wedding Anniversary (Optional)</label>
              <input
                type="date"
                value={
                  ((editMember as { anniversary?: { anniversaryDate?: string | null } | null; weddingAnniversary?: string | null }).weddingAnniversary ??
                    (editMember as { anniversary?: { anniversaryDate?: string | null } | null }).anniversary?.anniversaryDate ??
                    '')
                    .toString()
                    .split('T')[0]
                }
                onChange={(e) => setEditMember({ ...editMember, weddingAnniversary: e.target.value } as typeof editMember)}
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
              />
            </div>
            <input
              placeholder="Spouse Name (Optional)"
              value={
                (editMember as { anniversary?: { spouseName?: string | null } | null; spouseName?: string | null }).spouseName ??
                (editMember as { anniversary?: { spouseName?: string | null } | null }).anniversary?.spouseName ??
                ''
              }
              onChange={(e) => setEditMember({ ...editMember, spouseName: e.target.value } as typeof editMember)}
              className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
            />
            <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg text-sm font-semibold">Save Changes</button>
          </form>
        </div>
      )}

      {selectedFamily && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <div className="text-xs font-mono font-bold text-[#B8860B]">{selectedFamily.familyCode}</div>
                <h3 className="font-serif font-bold text-xl">{selectedFamily.familyName}</h3>
                <p className="text-xs text-[#0B1F3A]/70">
                  Head: {selectedFamily.headName || 'Unassigned'} • {selectedFamily.village || 'Mudalur'} • {selectedFamily.members.length} members
                </p>
              </div>
              <button type="button" onClick={() => setSelectedFamily(null)}><XCircle className="w-5 h-5" /></button>
            </div>

            <div className="space-y-2">
              <h4 className="font-serif font-bold text-sm">Family Tree &amp; Members</h4>
              {selectedFamily.members.length === 0 ? (
                <p className="text-xs text-[#0B1F3A]/65 bg-[#F8F5EE] p-3 rounded-lg">No members assigned to this family yet.</p>
              ) : (
                <div className="space-y-2">
                  {selectedFamily.members.map((m) => (
                    <div key={m.id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8F5EE] text-xs">
                      <div>
                        <span className="font-semibold">{m.fullName}</span>{' '}
                        <span className="font-mono text-[#0B1F3A]/60">({m.memberCode})</span>
                        <span className="ml-2 px-2 py-0.5 rounded bg-[#D4AF37]/30 font-semibold">{m.relationship || 'Member'}</span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm(`Remove ${m.fullName} from this family?`)) return;
                          await api.delete(`/members/families/${selectedFamily.id}/members/${m.id}`);
                          const res = await api.get(`/members/families/${selectedFamily.id}`);
                          setSelectedFamily(res.data);
                          loadAll();
                        }}
                        className="text-red-600 font-semibold hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!addMemberId) return;
                await api.post(`/members/families/${selectedFamily.id}/members`, {
                  memberId: Number(addMemberId),
                  relationship: addRel,
                });
                setAddMemberId('');
                const res = await api.get(`/members/families/${selectedFamily.id}`);
                setSelectedFamily(res.data);
                loadAll();
              }}
              className="border-t pt-4 space-y-3"
            >
              <h4 className="font-serif font-bold text-sm">Add Existing Member to Family</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select required value={addMemberId} onChange={(e) => setAddMemberId(e.target.value)} className="sm:col-span-2 px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]">
                  <option value="">Select Registered Member...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.fullName} ({m.memberCode})</option>
                  ))}
                </select>
                <select value={addRel} onChange={(e) => setAddRel(e.target.value)} className="px-3 py-2 border rounded-lg text-xs bg-white text-[#0B1F3A]">
                  <option value="Head">Family Head</option>
                  <option value="Spouse">Spouse</option>
                  <option value="Child">Child</option>
                  <option value="Parent">Parent</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Member">Member</option>
                </select>
              </div>
              <button type="submit" className="bg-[#0B1F3A] text-white px-4 py-2 rounded-lg text-xs font-semibold">
                Add to Family
              </button>
            </form>
          </div>
        </div>
      )}

      {showAddMember && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleAddMember} className="bg-white p-6 rounded-2xl max-w-md w-full space-y-3">
            <div className="flex items-center justify-between"><h3 className="font-serif font-bold text-lg">Add Church Member</h3><button type="button" onClick={() => setShowAddMember(false)}><XCircle className="w-5 h-5" /></button></div>
            <input required placeholder="Full Name" value={newMember.fullName} onChange={(e) => setNewMember({ ...newMember, fullName: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <input required placeholder="Phone (+91...)" value={newMember.phone} onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <input type="email" placeholder="Email (optional)" value={newMember.email} onChange={(e) => setNewMember({ ...newMember, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <select value={newMember.gender} onChange={(e) => setNewMember({ ...newMember, gender: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select>
            <input type="date" value={newMember.dateOfBirth} onChange={(e) => setNewMember({ ...newMember, dateOfBirth: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1F3A]">
              <input
                type="checkbox"
                checked={Boolean((newMember as { isMarried?: boolean }).isMarried)}
                onChange={(e) => setNewMember({ ...newMember, isMarried: e.target.checked } as typeof newMember)}
              />
              Married? (திருமணமானவரா?)
            </label>
            {Boolean((newMember as { isMarried?: boolean }).isMarried) && (
              <div className="space-y-2">
                <input
                  placeholder="Spouse Name"
                  value={(newMember as { spouseName?: string }).spouseName || ''}
                  onChange={(e) => setNewMember({ ...newMember, spouseName: e.target.value } as typeof newMember)}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
                />
                <input
                  type="date"
                  value={(newMember as { weddingAnniversary?: string }).weddingAnniversary || ''}
                  onChange={(e) => setNewMember({ ...newMember, weddingAnniversary: e.target.value } as typeof newMember)}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]"
                />
              </div>
            )}
            <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg text-sm font-semibold">Save Member</button>
          </form>
        </div>
      )}

      {showAddFamily && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleAddFamily} className="bg-white p-6 rounded-2xl max-w-md w-full space-y-3">
            <div className="flex items-center justify-between"><h3 className="font-serif font-bold text-lg">Add Family</h3><button type="button" onClick={() => setShowAddFamily(false)}><XCircle className="w-5 h-5" /></button></div>
            <input required placeholder="Family Name (e.g., Samuel Family)" value={newFamily.familyName} onChange={(e) => setNewFamily({ ...newFamily, familyName: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <input placeholder="Family Head Name" value={newFamily.headName} onChange={(e) => setNewFamily({ ...newFamily, headName: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <input placeholder="Village / Locality" value={newFamily.village} onChange={(e) => setNewFamily({ ...newFamily, village: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-[#0B1F3A]" />
            <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg text-sm font-semibold">Create Family</button>
          </form>
        </div>
      )}
    </div>
  );
}
