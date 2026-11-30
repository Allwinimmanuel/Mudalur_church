'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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
  const [birthdayData, setBirthdayData] = useState<{
    todaysBirthdays: { id: number; fullName: string; profilePhoto?: string; month: number; day: number; daysUntil: number }[];
    upcoming7: { id: number; fullName: string; profilePhoto?: string; month: number; day: number; daysUntil: number }[];
    upcoming30: { id: number; fullName: string; profilePhoto?: string; month: number; day: number; daysUntil: number }[];
    monthBirthdays: { id: number; fullName: string; profilePhoto?: string; month: number; day: number; daysUntil: number }[];
  } | null>(null);
  const [showAll30, setShowAll30] = useState(false);
  const [calMonth, setCalMonth] = useState(11);
  const [calYear, setCalYear] = useState(2026);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [card, setCard] = useState<{ memberCode: string; fullName: string; status: string; verifyToken: string; family?: { familyName: string } | null } | null>(null);
  const [selfDob, setSelfDob] = useState('');
  const [selfAnniv, setSelfAnniv] = useState('');
  const [showBdayPub, setShowBdayPub] = useState(true);
  const [bdayGreetingConsent, setBdayGreetingConsent] = useState(true);
  const [showAnnivPub, setShowAnnivPub] = useState(false);
  const [bdayStatus, setBdayStatus] = useState<string | null>(null);
  const [annivStatus, setAnnivStatus] = useState<string | null>(null);
  const [selfMsg, setSelfMsg] = useState('');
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
    api.get('/pastoral/member-birthdays').then((r) => setBirthdayData(r.data)).catch(() => {});
    api.get('/members/me/card').then((r) => setCard(r.data)).catch(() => {});
    api.get('/pastoral/me/celebrations').then((r) => {
      const d = r.data;
      if (d.dateOfBirth) setSelfDob(String(d.dateOfBirth).slice(0, 10));
      else if (d.pendingDob) setSelfDob(String(d.pendingDob).slice(0, 10));
      if (d.weddingAnniversary) setSelfAnniv(String(d.weddingAnniversary).slice(0, 10));
      else if (d.pendingAnniversary) setSelfAnniv(String(d.pendingAnniversary).slice(0, 10));
      if (typeof d.showBirthdayPublic === 'boolean') setShowBdayPub(d.showBirthdayPublic);
      if (typeof d.birthdayGreetingConsent === 'boolean') setBdayGreetingConsent(d.birthdayGreetingConsent);
      if (typeof d.showAnniversaryPublic === 'boolean') setShowAnnivPub(d.showAnniversaryPublic);
      setBdayStatus(d.birthdayApprovalStatus ?? null);
      setAnnivStatus(d.anniversaryApprovalStatus ?? null);
    }).catch(() => {});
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
                className="w-full p-3 rounded-lg border border-[#D4AF37]/40 text-sm bg-white text-[#0B1F3A] placeholder:text-[#0B1F3A]/50"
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
            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-serif font-bold text-[#0B1F3A] flex items-center gap-2">
                  <Cake className="w-5 h-5 text-[#B8860B]" /> Birthday Wishes
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAll30(!showAll30)}
                  className="text-xs font-semibold text-[#0B1F3A] underline"
                >
                  {showAll30 ? 'Show 7 Days' : 'View All (30 Days)'}
                </button>
              </div>

              {birthdayData?.todaysBirthdays && birthdayData.todaysBirthdays.length > 0 && (
                <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#D4AF37]/40 space-y-1.5">
                  <div className="text-xs font-bold uppercase text-[#8B6508]">Today&apos;s Birthdays</div>
                  {birthdayData.todaysBirthdays.map((b) => (
                    <div key={b.id} className="text-sm font-medium text-[#0B1F3A]">
                      🎂 Happy Birthday, {b.fullName}! May God bless you abundantly.
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase text-[#0B1F3A]/60">
                  Upcoming Birthdays ({showAll30 ? 'Next 30 Days' : 'Next 7 Days'})
                </div>
                {(!birthdayData || (showAll30 ? birthdayData.upcoming30 : birthdayData.upcoming7).length === 0) ? (
                  <p className="text-xs text-[#0B1F3A]/65">No upcoming birthdays in this period.</p>
                ) : (
                  (showAll30 ? birthdayData.upcoming30 : birthdayData.upcoming7).map((b) => (
                    <div key={b.id} className="flex items-center justify-between gap-3 text-sm border-b pb-2 last:border-0">
                      <div className="flex items-center gap-2.5">
                        {b.profilePhoto ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={b.profilePhoto} alt={b.fullName} className="w-8 h-8 rounded-full object-cover border border-[#D4AF37]" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#0B1F3A] text-[#D4AF37] flex items-center justify-center text-xs font-bold">
                            {b.fullName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span className="font-semibold text-[#0B1F3A]">{b.fullName}</span>
                      </div>
                      <span className={`text-xs font-semibold ${b.daysUntil <= 1 ? 'text-[#B8860B]' : 'text-[#0B1F3A]/60'}`}>
                        {b.daysUntil === 0 ? 'Today' : b.daysUntil === 1 ? 'Tomorrow' : `${b.day} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][b.month - 1]}`}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-3 border-t space-y-2 text-xs text-[#0B1F3A]">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={async () => {
                      const nextMonth = calMonth === 1 ? 12 : calMonth - 1;
                      const nextYear = calMonth === 1 ? calYear - 1 : calYear;
                      setCalMonth(nextMonth);
                      setCalYear(nextYear);
                      setSelectedDay(null);
                      const res = await api.get(`/pastoral/member-birthdays?month=${nextMonth}`);
                      setBirthdayData(res.data);
                    }}
                    className="font-semibold hover:underline"
                  >
                    ← Prev Month
                  </button>
                  <span className="font-serif font-bold">
                    {['January','February','March','April','May','June','July','August','September','October','November','December'][calMonth - 1]} {calYear} ({birthdayData?.monthBirthdays?.length ?? 0})
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const nextMonth = calMonth === 12 ? 1 : calMonth + 1;
                      const nextYear = calMonth === 12 ? calYear + 1 : calYear;
                      setCalMonth(nextMonth);
                      setCalYear(nextYear);
                      setSelectedDay(null);
                      const res = await api.get(`/pastoral/member-birthdays?month=${nextMonth}`);
                      setBirthdayData(res.data);
                    }}
                    className="font-semibold hover:underline"
                  >
                    Next Month →
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center pt-1">
                  {Array.from({ length: new Date(calYear, calMonth, 0).getDate() }, (_, i) => i + 1).map((d) => {
                    const hasBday = birthdayData?.monthBirthdays?.some((b) => b.day === d);
                    const now = new Date();
                    const isToday = calYear === now.getFullYear() && calMonth === now.getMonth() + 1 && d === now.getDate();
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSelectedDay(d)}
                        className={`py-1 rounded text-[11px] font-semibold flex flex-col items-center justify-center ${
                          selectedDay === d
                            ? 'bg-[#0B1F3A] text-white'
                            : hasBday
                              ? 'bg-[#D4AF37]/30 text-[#0B1F3A] border border-[#D4AF37]'
                              : 'text-[#0B1F3A]/60 hover:bg-[#F8F5EE]'
                        } ${isToday ? 'ring-2 ring-[#B8860B]' : ''}`}
                      >
                        <span>{d}</span>
                        {hasBday && <span className={`w-1 h-1 rounded-full mt-0.5 ${selectedDay === d ? 'bg-[#D4AF37]' : 'bg-[#B8860B]'}`} />}
                      </button>
                    );
                  })}
                </div>
                {selectedDay !== null && (
                  <div className="p-2.5 rounded bg-[#F8F5EE] text-xs space-y-1.5">
                    <div className="font-bold">
                      {selectedDay} {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][calMonth - 1]}:
                    </div>
                    {(birthdayData?.monthBirthdays?.filter((b) => b.day === selectedDay) || []).length === 0 ? (
                      <div className="text-[#0B1F3A]/65">No birthdays on this date</div>
                    ) : (
                      birthdayData?.monthBirthdays
                        ?.filter((b) => b.day === selectedDay)
                        .map((b) => (
                          <div key={b.id} className="flex items-center gap-2">
                            {b.profilePhoto ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={b.profilePhoto} alt={b.fullName} className="w-6 h-6 rounded-full object-cover border border-[#D4AF37]" />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-[#0B1F3A] text-[#D4AF37] flex items-center justify-center text-[10px] font-bold">
                                {b.fullName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span className="font-semibold">{b.fullName}</span>
                          </div>
                        ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {card && (
              <div className="bg-[#0B1F3A] text-white p-5 rounded-xl border-2 border-[#D4AF37] space-y-3 shadow-md">
                <div className="flex items-center justify-between border-b border-[#D4AF37]/30 pb-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-bold">Digital Membership Card</div>
                    <div className="text-xs font-serif font-bold">C.S.I. St. Michael &amp; All Angels Church, Mudalur</div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-green-600/20 text-green-300 text-[10px] font-bold">{card.status}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-base font-serif font-bold">{card.fullName}</div>
                    <div className="text-xs font-mono text-[#D4AF37]">{card.memberCode}</div>
                    {card.family && <div className="text-[11px] text-white/70 mt-0.5">Family: {card.family.familyName}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="bg-[#D4AF37] text-[#0B1F3A] px-3 py-1.5 rounded text-xs font-bold shrink-0"
                  >
                    Print Card
                  </button>
                </div>
                <div className="text-[10px] font-mono text-white/50 truncate">Verify ID: {card.verifyToken}</div>
              </div>
            )}

            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-3 text-sm">
              <h2 className="text-lg font-serif font-bold text-[#0B1F3A]">My Birthday &amp; Anniversary</h2>
              {(bdayStatus || annivStatus) ? (
                <div className="space-y-1 text-xs">
                  {bdayStatus === 'NOT_PROVIDED' && <p className="text-[#0B1F3A]/60">Birthday: Not provided.</p>}
                  {bdayStatus === 'APPROVED' && <p className="text-green-700 font-medium">Birthday: Approved by Admin.</p>}
                  {bdayStatus === 'PENDING' && <p className="text-amber-700 font-medium">Birthday: Pending Admin approval.</p>}
                  {bdayStatus === 'REJECTED' && <p className="text-red-700 font-medium">Birthday: Rejected by Admin. You may submit a corrected date.</p>}
                  {annivStatus === 'NOT_PROVIDED' && <p className="text-[#0B1F3A]/60">Anniversary: Not provided.</p>}
                  {annivStatus === 'APPROVED' && <p className="text-green-700 font-medium">Anniversary: Approved by Admin.</p>}
                  {annivStatus === 'PENDING' && <p className="text-amber-700 font-medium">Anniversary: Pending Admin approval.</p>}
                  {annivStatus === 'REJECTED' && <p className="text-red-700 font-medium">Anniversary: Rejected by Admin. You may submit a corrected date.</p>}
                </div>
              ) : (
                <p className="text-xs text-[#0B1F3A]/70">Submit your dates below for Admin approval.</p>
              )}
              {selfMsg && <div className="p-2 rounded bg-green-50 text-green-800 text-xs">{selfMsg}</div>}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSelfMsg('');
                  const res = await api.patch('/pastoral/me/celebrations', {
                    ...(selfDob ? { dateOfBirth: selfDob } : {}),
                    ...(selfAnniv ? { weddingAnniversary: selfAnniv } : {}),
                    showBirthdayPublic: showBdayPub,
                    birthdayGreetingConsent: bdayGreetingConsent,
                    showAnniversaryPublic: showAnnivPub,
                  });
                  setSelfMsg(res.data?.message || 'Preferences saved.');
                  const updated = await api.get('/pastoral/me/celebrations');
                  setBdayStatus(updated.data?.birthdayApprovalStatus ?? null);
                  setAnnivStatus(updated.data?.anniversaryApprovalStatus ?? null);
                }}
                className="space-y-2.5 text-xs text-[#0B1F3A]"
              >
                <div>
                  <label className="block font-semibold mb-1">Date of Birth</label>
                  <input type="date" value={selfDob} onChange={(e) => setSelfDob(e.target.value)} className="w-full px-3 py-1.5 border rounded bg-white text-[#0B1F3A]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Wedding Anniversary</label>
                  <input type="date" value={selfAnniv} onChange={(e) => setSelfAnniv(e.target.value)} className="w-full px-3 py-1.5 border rounded bg-white text-[#0B1F3A]" />
                </div>
                <label className="flex items-center gap-2"><input type="checkbox" checked={showBdayPub} onChange={(e) => setShowBdayPub(e.target.checked)} /> Show my birthday publicly</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={bdayGreetingConsent} onChange={(e) => setBdayGreetingConsent(e.target.checked)} /> Receive birthday greeting emails</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={showAnnivPub} onChange={(e) => setShowAnnivPub(e.target.checked)} /> Show my anniversary publicly</label>
                <button type="submit" className="w-full bg-[#0B1F3A] text-white py-2 rounded-lg font-semibold">Save Preferences</button>
              </form>
            </div>

            <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 space-y-2 text-sm">
              <h2 className="text-lg font-serif font-bold text-[#0B1F3A] flex items-center gap-2 mb-2">
                <Calendar className="w-5 h-5 text-[#B8860B]" /> Quick Links
              </h2>
              <a href="/worship" className="block text-[#0B1F3A] hover:text-[#B8860B]">
                • Worship Schedule
              </a>
              <Link href="/events" className="block text-[#0B1F3A] hover:text-[#B8860B]">
                • Upcoming Festivals &amp; Events
              </Link>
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
