'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, Clock, Music, Bell, ArrowRight, ShieldCheck, MapPin } from 'lucide-react';
import { api } from '@/lib/api';
import { ChurchImage, VERIFIED_MUDALUR_PHOTOS } from '@/lib/churchMedia';

interface WorshipSchedule {
  id: number;
  title: string;
  dayOfWeek: string;
  time: string;
  location?: string;
}

interface EventItem {
  id: number;
  name: string;
  startDate: string;
  venue?: string;
  category: string;
}

interface Announcement {
  id: number;
  title: string;
  content: string;
  category: string;
  isUrgent: boolean;
}

export default function HomePage() {
  const [schedules, setSchedules] = useState<WorshipSchedule[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  useEffect(() => {
    api.get('/worship-schedules').then((r) => setSchedules(r.data)).catch(() => {});
    api.get('/events').then((r) => setEvents(r.data.slice(0, 3))).catch(() => {});
    api.get('/announcements').then((r) => setAnnouncements(r.data.slice(0, 3))).catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero Section: Full-Screen Church Photo Background */}
      <section className="relative min-h-[540px] sm:min-h-[calc(100vh-4rem)] w-full text-white flex items-center overflow-hidden bg-[#071529]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/mudalur-church-hero.jpg"
          alt="C.S.I. St. Michael and All Angels Church, Mudalur"
          className="absolute inset-0 w-full h-full object-cover object-[center_25%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071529]/90 via-[#0B1F3A]/65 to-[#071529]/35" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-12 lg:px-16 py-12 sm:py-16">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] text-[11px] sm:text-xs font-semibold uppercase tracking-widest w-fit mb-4 sm:mb-5">
              Est. 1797 • Tirunelveli Diocese
            </div>
            <p className="text-xs sm:text-sm uppercase tracking-[0.2em] sm:tracking-[0.28em] text-[#D4AF37] font-semibold mb-2 sm:mb-3">
              Welcome to Our Church
            </p>
            <h1 className="text-2xl sm:text-5xl lg:text-6xl font-serif font-bold tracking-tight leading-[1.15] mb-3 sm:mb-4 drop-shadow-md">
              C.S.I. ST. MICHAEL AND ALL ANGELS CHURCH
            </h1>
            <div className="flex items-center gap-3 mb-6 sm:mb-8">
              <span className="h-[2px] w-8 sm:w-10 bg-[#D4AF37]" />
              <p className="text-lg sm:text-2xl font-serif text-[#F8F5EE] tracking-[0.2em] sm:tracking-[0.25em]">
                MUDALUR
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
              <Link
                href="/about"
                className="min-h-[44px] flex items-center justify-center bg-[#D4AF37] text-[#0B1F3A] px-6 py-3 rounded-lg font-semibold hover:bg-[#e5c252] transition-all shadow-lg text-sm sm:text-base"
              >
                Explore Our Church
              </Link>
              <Link
                href="/events"
                className="min-h-[44px] flex items-center justify-center bg-white/10 backdrop-blur border border-white/40 text-white px-6 py-3 rounded-lg font-semibold hover:bg-white/20 transition-all text-sm sm:text-base"
              >
                Upcoming Events
              </Link>
              <Link
                href="/login"
                className="min-h-[44px] flex items-center justify-center bg-[#0B1F3A]/90 border border-[#D4AF37] text-[#D4AF37] px-6 py-3 rounded-lg font-semibold hover:bg-[#132f57] transition-all text-sm sm:text-base"
              >
                Member Login
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* About Preview */}
      <section className="py-12 sm:py-16 bg-[#F8F5EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <span className="text-xs uppercase tracking-widest text-[#B8860B] font-semibold">
              Historic Christian Heritage
            </span>
            <h2 className="text-3xl font-serif font-bold text-[#0B1F3A] mt-2 mb-4">
              A Beacon of Faith in Mudalur
            </h2>
            <p className="text-[#0B1F3A]/80 leading-relaxed mb-6">
              C.S.I. St. Michael and All Angels Church, Mudalur stands as a cherished spiritual home
              in Thoothukudi District, Tamil Nadu. Known for its iconic Gothic tower and vibrant
              congregational life, our parish unites generations in worship, Tamil and English
              hymnody, and Christian service.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                href="/history"
                className="inline-flex items-center gap-2 text-[#0B1F3A] font-semibold hover:text-[#B8860B]"
              >
                Read Church History <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
          <ChurchImage
            src={VERIFIED_MUDALUR_PHOTOS.EXTERIOR.imageUrl}
            alt={VERIFIED_MUDALUR_PHOTOS.EXTERIOR.imageTitle}
            className="h-80 rounded-xl shadow-lg border border-[#D4AF37]/30"
            attribution="Wikimedia Commons (CC BY-SA 4.0)"
          />
        </div>
      </section>

      {/* Worship Timings & Announcements */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="bg-[#F8F5EE] p-8 rounded-xl border border-[#D4AF37]/30">
            <div className="flex items-center gap-2 text-[#B8860B] font-semibold text-sm uppercase tracking-wider mb-2">
              <Clock className="w-4 h-4" /> Worship Services
            </div>
            <h3 className="text-2xl font-serif font-bold text-[#0B1F3A] mb-6">
              Weekly Worship Schedule
            </h3>
            {schedules.length === 0 ? (
              <ul className="space-y-2.5 text-sm text-[#0B1F3A]">
                <li className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-2">
                  <span className="font-medium">Daily Morning Prayer</span>
                  <span className="text-xs font-semibold text-[#B8860B]">5:15 AM</span>
                </li>
                <li className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-2">
                  <span className="font-medium">Daily Night Prayer</span>
                  <span className="text-xs font-semibold text-[#B8860B]">7:00 PM</span>
                </li>
                <li className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-2">
                  <span className="font-medium">Sunday Worship</span>
                  <span className="text-xs font-semibold text-[#B8860B]">10:30 AM</span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="font-medium">Holy Communion</span>
                  <span className="text-xs font-semibold text-[#B8860B]">1st &amp; 3rd Sundays</span>
                </li>
              </ul>
            ) : (
              <div className="space-y-4">
                {schedules.slice(0, 5).map((s) => (
                  <div key={s.id} className="flex justify-between items-center border-b border-[#D4AF37]/20 pb-3">
                    <div>
                      <div className="font-semibold text-[#0B1F3A]">{s.title}</div>
                      <div className="text-xs text-[#0B1F3A]/70">{s.dayOfWeek}</div>
                    </div>
                    <span className="text-sm font-semibold text-[#B8860B]">{s.time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#0B1F3A] text-white p-8 rounded-xl shadow-lg">
            <div className="flex items-center gap-2 text-[#D4AF37] font-semibold text-sm uppercase tracking-wider mb-2">
              <Bell className="w-4 h-4" /> Church Notices
            </div>
            <h3 className="text-2xl font-serif font-bold mb-6">Latest Announcements</h3>
            {announcements.length === 0 ? (
              <p className="text-sm text-white/75">
                No new announcements published yet. Administrators can publish notices from the Admin Dashboard.
              </p>
            ) : (
              <div className="space-y-4">
                {announcements.map((a) => (
                  <div key={a.id} className="border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      {a.isUrgent && (
                        <span className="text-[10px] bg-red-500 text-white px-2 py-0.5 rounded uppercase font-bold">
                          Urgent
                        </span>
                      )}
                      <h4 className="font-semibold text-[#D4AF37]">{a.title}</h4>
                    </div>
                    <p className="text-sm text-white/80 mt-1 line-clamp-2">{a.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Upcoming Events & Quick Portals */}
      <section className="py-16 bg-[#F8F5EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div>
              <span className="text-xs uppercase tracking-widest text-[#B8860B] font-semibold">
                Parish Calendar
              </span>
              <h2 className="text-3xl font-serif font-bold text-[#0B1F3A]">
                Upcoming Events &amp; Festivals
              </h2>
            </div>
            <Link href="/events" className="text-sm font-semibold text-[#0B1F3A] hover:text-[#B8860B] inline-flex items-center gap-1">
              View All Events <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {events.length === 0 ? (
            <div className="bg-white p-8 rounded-xl border border-[#D4AF37]/30 text-center text-sm text-[#0B1F3A]/75">
              Upcoming festival and event dates are dynamically managed by the church administrator.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {events.map((ev) => (
                <div key={ev.id} className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 shadow-sm">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#B8860B]">
                    {ev.category}
                  </span>
                  <h3 className="text-lg font-bold text-[#0B1F3A] mt-1 mb-2">{ev.name}</h3>
                  <div className="text-xs text-[#0B1F3A]/70 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(ev.startDate).toLocaleDateString()}
                  </div>
                  {ev.venue && (
                    <div className="text-xs text-[#0B1F3A]/70 flex items-center gap-1.5 mt-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {ev.venue}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
            <Link
              href="/songs"
              className="flex items-center justify-between bg-white p-6 rounded-xl border border-[#D4AF37]/30 hover:shadow-md transition-all"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-[#0B1F3A] text-[#D4AF37] flex items-center justify-center">
                  <Music className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-[#0B1F3A]">Church Songs &amp; Hymns</h3>
                  <p className="text-sm text-[#0B1F3A]/70">Tamil &amp; English lyrics and audio library</p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-[#B8860B]" />
            </Link>

            <Link
              href="/login"
              className="flex items-center justify-between bg-white p-6 rounded-xl border border-[#D4AF37]/30 hover:shadow-md transition-all"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-[#0B1F3A] text-[#D4AF37] flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-[#0B1F3A]">Member &amp; Admin Portal</h3>
                  <p className="text-sm text-[#0B1F3A]/70">Secure phone OTP login for church members</p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-[#B8860B]" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
