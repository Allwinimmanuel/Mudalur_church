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
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'MEMBERS' | 'SONGS' | 'FESTIVALS' | 'ANNOUNCEMENTS'>('OVERVIEW');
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
            <a
              href={`${API_BASE_URL}/members/export/excel`}
              className="inline-flex items-center gap-2 bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-sm font-semibold"
            >
              <Download className="w-4 h-4" /> Export Members Excel
            </a>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg text-sm"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['OVERVIEW', 'MEMBERS', 'FESTIVALS', 'ANNOUNCEMENTS'] as const).map((tab) => (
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
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleAddMember} className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3">
              <h2 className="font-serif font-bold text-lg text-[#0B1F3A] flex items-center gap-2">
                <Plus className="w-4 h-4" /> Add Member
              </h2>
              <input
                required
                placeholder="Full Name"
                value={newMember.fullName}
                onChange={(e) => setNewMember({ ...newMember, fullName: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
              <input
                required
                placeholder="Phone Number"
                value={newMember.phone}
                onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
              <select
                value={newMember.gender}
                onChange={(e) => setNewMember({ ...newMember, gender: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
              </select>
              <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2.5 rounded-lg text-sm font-semibold">
                Save Member
              </button>
            </form>

            <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30 overflow-x-auto">
              <h2 className="font-serif font-bold text-lg text-[#0B1F3A] mb-4">Registered Members</h2>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b text-xs uppercase text-[#0B1F3A]/60">
                    <th className="py-2">Member ID</th>
                    <th className="py-2">Name</th>
                    <th className="py-2">Phone</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="py-2.5 font-mono text-xs">{m.memberCode}</td>
                      <td className="py-2.5 font-medium">{m.fullName}</td>
                      <td className="py-2.5">{m.phone}</td>
                      <td className="py-2.5 text-xs font-semibold text-green-700">{m.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'FESTIVALS' && (
          <form onSubmit={handleCreateFestival} className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 max-w-lg space-y-3">
            <h2 className="font-serif font-bold text-lg text-[#0B1F3A]">Create / Update Festival</h2>
            <input
              required
              placeholder="Festival Name (e.g., Annual Church Festival)"
              value={newFestival.name}
              onChange={(e) => setNewFestival({ ...newFestival, name: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <input
              required
              type="date"
              value={newFestival.startDate}
              onChange={(e) => setNewFestival({ ...newFestival, startDate: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
            <button type="submit" className="bg-[#0B1F3A] text-white px-5 py-2.5 rounded-lg text-sm font-semibold">
              Save Festival
            </button>
          </form>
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
