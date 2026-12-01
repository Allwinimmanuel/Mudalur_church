'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  User,
  LogOut,
  HeartHandshake,
  Calendar,
  BookOpen,
  Music,
  Cake,
  Printer,
  Bell,
  Radio,
  Clock,
  Phone,
} from 'lucide-react';
import { api } from '@/lib/api';

interface UserProfile {
  id: number;
  fullName: string;
  phone?: string;
  member?: {
    memberCode?: string;
    familyId?: number | null;
    status?: string;
  } | null;
}

export default function MemberDashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wishes, setWishes] = useState<{
    birthdays: Array<{ id: number; fullName: string; dateLabel?: string }>;
    anniversaries: Array<{ id: number; fullName: string; dateLabel?: string }>;
  }>({ birthdays: [], anniversaries: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('csim_token') || localStorage.getItem('token')) : null;
    if (!token) {
      router.push('/login');
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setProfile(res.data);
        setLoading(false);
      })
      .catch(() => {
        localStorage.removeItem('csim_token');
        localStorage.removeItem('csim_user');
        localStorage.removeItem('token');
        router.push('/login');
      });
    api
      .get('/pastoral/public-wishes')
      .then((res) => {
        setWishes({
          birthdays: Array.isArray(res.data?.birthdays) ? res.data.birthdays : [],
          anniversaries: Array.isArray(res.data?.anniversaries) ? res.data.anniversaries : [],
        });
      })
      .catch(() => {});
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('csim_token');
    localStorage.removeItem('csim_user');
    localStorage.removeItem('token');
    router.push('/login');
  };

  const handlePrintCard = () => {
    if (!profile) return;
    const w = window.open('', '_blank', 'width=440,height=300');
    if (w) {
      const code = profile.member?.memberCode || `CSIM-${profile.id}`;
      w.document.open();
      w.document.write(
        `<!DOCTYPE html><html><head><title>Member ID Card</title><style>@page{size:85.6mm 54mm;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.card{width:85.6mm;height:54mm;padding:4.5mm;background:#0B1F3A;color:#fff;display:flex;flex-direction:column;justify-content:space-between}.row{display:flex;justify-content:space-between;align-items:flex-start}.gold{color:#D4AF37;font-size:9px;letter-spacing:1px;text-transform:uppercase}.title{font-size:11px;font-weight:700;margin-top:2px}.badge{background:#059669;color:#fff;padding:2px 6px;border-radius:4px;font-size:9px;font-weight:700}.name{font-size:15px;font-weight:700}.code{color:#D4AF37;font-size:11px;margin-top:2px}.footer{font-size:8px;color:#cbd5e1;border-top:1px solid rgba(212,175,55,0.3);padding-top:2mm}</style></head><body><div class="card"><div class="row"><div><div class="gold">Digital Membership Card</div><div class="title">C.S.I. St. Michael &amp; All Angels Church, Mudalur</div></div><span class="badge">ACTIVE</span></div><div><div class="name">${profile.fullName}</div><div class="code">${code}</div></div><div class="footer">Verify ID: CSIM-VERIFY-${code}</div></div></body></html>`
      );
      w.document.close();
      setTimeout(() => {
        w.focus();
        w.print();
      }, 250);
    } else {
      window.print();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-[#0B1F3A] border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-600">Loading your Member Hub...</p>
        </div>
      </div>
    );
  }

  const memberCode = profile?.member?.memberCode || `CSIM-${profile?.id ?? ''}`;

  return (
    <div className="min-h-screen bg-[#FAF8F5] py-6 sm:py-10 px-4 pb-24">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-[#0B1F3A] to-[#1D4E89] text-white p-5 sm:p-6 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37] flex items-center justify-center text-[#D4AF37] shrink-0">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-serif font-bold">
                Welcome, {profile?.fullName}
              </h1>
              <p className="text-xs text-blue-200 mt-0.5">Member ID: {memberCode}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>

        {/* Main Member Services Grid */}
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3 px-1">
            Member Services
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Link
              href="/member/profile"
              className="bg-white hover:bg-blue-50/50 border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 min-h-[76px] transition"
            >
              <div className="p-3 rounded-xl bg-[#0B1F3A]/10 text-[#0B1F3A] shrink-0">
                <User className="w-6 h-6" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0B1F3A]">My Profile</div>
                <div className="text-xs text-slate-500 mt-0.5">View your details &amp; status</div>
              </div>
            </Link>

            <Link
              href="/member/prayer"
              className="bg-white hover:bg-blue-50/50 border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 min-h-[76px] transition"
            >
              <div className="p-3 rounded-xl bg-[#0B1F3A]/10 text-[#0B1F3A] shrink-0">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0B1F3A]">Prayer Requests</div>
                <div className="text-xs text-slate-500 mt-0.5">Submit &amp; track requests</div>
              </div>
            </Link>

            <Link
              href="/member/celebrations"
              className="bg-white hover:bg-amber-50/50 border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 min-h-[76px] transition"
            >
              <div className="p-3 rounded-xl bg-[#D4AF37]/20 text-[#8B6508] shrink-0">
                <Cake className="w-6 h-6" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0B1F3A]">Birthdays &amp; Wishes</div>
                <div className="text-xs text-slate-500 mt-0.5">Church family celebrations</div>
              </div>
            </Link>

            <Link
              href="/events"
              className="bg-white hover:bg-blue-50/50 border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 min-h-[76px] transition"
            >
              <div className="p-3 rounded-xl bg-[#0B1F3A]/10 text-[#0B1F3A] shrink-0">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0B1F3A]">Church Events</div>
                <div className="text-xs text-slate-500 mt-0.5">Upcoming festivals &amp; RSVP</div>
              </div>
            </Link>

            <Link
              href="/bible"
              className="bg-white hover:bg-blue-50/50 border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 min-h-[76px] transition"
            >
              <div className="p-3 rounded-xl bg-[#0B1F3A]/10 text-[#0B1F3A] shrink-0">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0B1F3A]">Tamil Holy Bible</div>
                <div className="text-xs text-slate-500 mt-0.5">Read all 66 books</div>
              </div>
            </Link>

            <Link
              href="/songs/aaradhanai-geethangal"
              className="bg-white hover:bg-blue-50/50 border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 min-h-[76px] transition"
            >
              <div className="p-3 rounded-xl bg-[#0B1F3A]/10 text-[#0B1F3A] shrink-0">
                <Music className="w-6 h-6" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0B1F3A]">Aaradhanai Geethangal</div>
                <div className="text-xs text-slate-500 mt-0.5">861 Tamil worship songs</div>
              </div>
            </Link>
          </div>
        </div>

        {/* Birthday & Church Greetings Banner */}
        <div className="bg-white rounded-2xl border border-[#D4AF37]/40 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-bold text-[#0B1F3A] flex items-center gap-2">
              <Cake className="w-5 h-5 text-[#B8860B]" />
              <span>Birthday Wishes &amp; Church Greetings</span>
            </h2>
            <Link href="/member/celebrations" className="text-xs font-semibold text-[#1D4E89] hover:underline">
              View All
            </Link>
          </div>
          {wishes.birthdays.length === 0 && wishes.anniversaries.length === 0 ? (
            <p className="text-xs sm:text-sm text-slate-500">
              No birthdays or anniversaries today. Automated church greetings for birthdays, anniversaries, Christmas, and New Year are sent at 12:00 AM IST.
            </p>
          ) : (
            <div className="space-y-2 text-sm">
              {wishes.birthdays.map((b) => (
                <div key={`b-${b.id}`} className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/60 flex items-center justify-between">
                  <span className="font-semibold text-[#0B1F3A]">🎂 Happy Birthday, {b.fullName}!</span>
                  {b.dateLabel && <span className="text-xs text-slate-600">{b.dateLabel}</span>}
                </div>
              ))}
              {wishes.anniversaries.map((a) => (
                <div key={`a-${a.id}`} className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200/60 flex items-center justify-between">
                  <span className="font-semibold text-[#0B1F3A]">💐 Happy Anniversary, {a.fullName}!</span>
                  {a.dateLabel && <span className="text-xs text-slate-600">{a.dateLabel}</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Row: Digital ID Card + Quick Links */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Digital Membership Card */}
          <div
            id="printable-member-card"
            className="bg-[#0B1F3A] text-white p-6 rounded-2xl border border-[#D4AF37]/40 shadow-sm flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-[#D4AF37]">
                  Digital Membership Card
                </div>
                <div className="text-sm font-serif font-bold mt-0.5">
                  C.S.I. St. Michael &amp; All Angels Church, Mudalur
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                ACTIVE
              </span>
            </div>

            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-lg font-bold">{profile?.fullName}</div>
                <div className="text-xs text-[#D4AF37]">{memberCode}</div>
              </div>
              <button
                type="button"
                onClick={handlePrintCard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-[#D4AF37] hover:bg-[#C29B27] text-[#0B1F3A] text-xs font-bold transition"
              >
                <Printer className="w-4 h-4" />
                <span>Print Card</span>
              </button>
            </div>
          </div>

          {/* Church Quick Links */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-base font-bold text-[#0B1F3A] mb-3">Church Quick Links</h2>
            <div className="grid grid-cols-2 gap-2.5 text-sm">
              <Link
                href="/announcements"
                className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 hover:bg-blue-50 text-[#0B1F3A] font-medium min-h-[44px]"
              >
                <Bell className="w-4 h-4 text-[#1D4E89]" />
                <span>Announcements</span>
              </Link>
              <Link
                href="/live"
                className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 hover:bg-blue-50 text-[#0B1F3A] font-medium min-h-[44px]"
              >
                <Radio className="w-4 h-4 text-rose-600" />
                <span>YouTube LIVE</span>
              </Link>
              <Link
                href="/worship"
                className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 hover:bg-blue-50 text-[#0B1F3A] font-medium min-h-[44px]"
              >
                <Clock className="w-4 h-4 text-[#1D4E89]" />
                <span>Worship Times</span>
              </Link>
              <Link
                href="/contact"
                className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 hover:bg-blue-50 text-[#0B1F3A] font-medium min-h-[44px]"
              >
                <Phone className="w-4 h-4 text-[#1D4E89]" />
                <span>Contact Us</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
