'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Bell, HeartHandshake, LogOut, User, Cake } from 'lucide-react';
import { api } from '@/lib/api';

interface UserProfile {
  id: number;
  fullName: string;
  phone: string;
  role: string;
  member?: { memberCode: string; village?: string; status: string } | null;
}

interface PrayerRequest {
  id: number;
  requestText: string;
  status: string;
  isPrivate: boolean;
  createdAt: string;
}

export default function MemberDashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [prayers, setPrayers] = useState<PrayerRequest[]>([]);
  const [birthdays, setBirthdays] = useState<{ id: number; member: { fullName: string } }[]>([]);
  const [prayerText, setPrayerText] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('csim_token');
    if (!token) {
      router.push('/login');
      return;
    }
    api.get('/auth/me').then((r) => setProfile(r.data)).catch(() => router.push('/login'));
    api.get('/prayer-requests').then((r) => setPrayers(r.data)).catch(() => {});
    api.get('/birthdays/today').then((r) => setBirthdays(r.data)).catch(() => {});
  }, [router]);

  const submitPrayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prayerText.trim()) return;
    const res = await api.post('/prayer-requests', { requestText: prayerText, isPrivate });
    setPrayers([res.data, ...prayers]);
    setPrayerText('');
  };

  const handleLogout = () => {
    localStorage.removeItem('csim_token');
    localStorage.removeItem('csim_user');
    router.push('/login');
  };

  if (!profile) {
    return <div className="p-12 text-center text-[#0B1F3A]/70">Loading Member Dashboard...</div>;
  }

  return (
    <div className="bg-[#F8F5EE] min-h-[80vh] py-10 px-4">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="bg-[#0B1F3A] text-white p-6 rounded-2xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37] flex items-center justify-center text-[#D4AF37]">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-serif font-bold">Welcome, {profile.fullName}</h1>
              <p className="text-xs text-[#D4AF37]">
                {profile.member?.memberCode ? `Member ID: ${profile.member.memberCode}` : profile.phone}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg text-sm"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-[#D4AF37]/30">
            <h2 className="text-lg font-serif font-bold text-[#0B1F3A] flex items-center gap-2 mb-4">
              <HeartHandshake className="w-5 h-5 text-[#B8860B]" /> Submit Prayer Request
            </h2>
            <form onSubmit={submitPrayer} className="space-y-3 mb-6">
              <textarea
                rows={3}
                value={prayerText}
                onChange={(e) => setPrayerText(e.target.value)}
                placeholder="Share your prayer request with the pastoral team..."
                className="w-full p-3 rounded-lg border border-[#D4AF37]/40 text-sm"
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-[#0B1F3A]/80">
                  <input
                    type="checkbox"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                  />
                  Keep private (visible only to Pastor &amp; Prayer Team)
                </label>
                <button
                  type="submit"
                  className="bg-[#0B1F3A] text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-[#132f57]"
                >
                  Submit Request
                </button>
              </div>
            </form>

            <h3 className="text-sm font-bold text-[#0B1F3A] mb-3">Your Prayer Requests</h3>
            <div className="space-y-2">
              {prayers.length === 0 ? (
                <p className="text-xs text-[#0B1F3A]/60">No prayer requests submitted yet.</p>
              ) : (
                prayers.map((p) => (
                  <div key={p.id} className="p-3 rounded-lg bg-[#F8F5EE] border border-[#D4AF37]/20 flex justify-between items-start gap-4">
                    <p className="text-sm text-[#0B1F3A]">{p.requestText}</p>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#0B1F3A] text-[#D4AF37] shrink-0">
                      {p.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30">
              <h2 className="text-lg font-serif font-bold text-[#0B1F3A] flex items-center gap-2 mb-3">
                <Cake className="w-5 h-5 text-[#B8860B]" /> Today&apos;s Birthdays
              </h2>
              {birthdays.length === 0 ? (
                <p className="text-xs text-[#0B1F3A]/65">No public birthdays today.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {birthdays.map((b) => (
                    <li key={b.id} className="font-medium text-[#0B1F3A]">
                      {b.member.fullName}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-2 text-sm">
              <h2 className="text-lg font-serif font-bold text-[#0B1F3A] flex items-center gap-2 mb-2">
                <Calendar className="w-5 h-5 text-[#B8860B]" /> Quick Links
              </h2>
              <a href="/worship" className="block text-[#0B1F3A] hover:text-[#B8860B]">
                • Worship Schedule
              </a>
              <a href="/events" className="block text-[#0B1F3A] hover:text-[#B8860B]">
                • Upcoming Festivals &amp; Events
              </a>
              <a href="/songs" className="block text-[#0B1F3A] hover:text-[#B8860B]">
                • Tamil &amp; English Song Library
              </a>
              <div className="pt-2 flex items-center gap-1.5 text-xs text-[#0B1F3A]/60">
                <Bell className="w-3.5 h-3.5" /> Notifications active
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
