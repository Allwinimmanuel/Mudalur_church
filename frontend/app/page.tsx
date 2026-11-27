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
      {/* Hero Section: Full-Screen Professional Split Layout */}
      <section className="relative min-h-[calc(100vh-4rem)] w-full bg-gradient-to-br from-[#071529] via-[#0B1F3A] to-[#112A4C] text-white grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <div className="lg:col-span-7 flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-14 z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-semibold uppercase tracking-widest w-fit mb-5">
            Est. 1797 • Tirunelveli Diocese
          </div>
          <p className="text-xs sm:text-sm uppercase tracking-[0.28em] text-[#D4AF37] font-semibold mb-3">
            Welcome to Our Church
          </p>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-bold tracking-tight leading-[1.12] mb-4">
            C.S.I. ST. MICHAEL AND ALL ANGELS CHURCH
          </h1>
          <div className="flex items-center gap-3 mb-8">
            <span className="h-[2px] w-10 bg-[#D4AF37]" />
            <p className="text-xl sm:text-2xl font-serif text-[#F8F5EE] tracking-[0.25em]">
              MUDALUR
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/about"
              className="bg-[#D4AF37] text-[#0B1F3A] px-6 py-3 rounded-md font-semibold hover:bg-[#e5c252] transition-all shadow-lg"
            >
              Explore Our Church
            </Link>
            <Link
              href="/events"
              className="bg-white/10 backdrop-blur border border-white/40 text-white px-6 py-3 rounded-md font-semibold hover:bg-white/20 transition-all"
            >
              Upcoming Events
            </Link>
            <Link
              href="/login"
              className="bg-[#0B1F3A] border border-[#D4AF37] text-[#D4AF37] px-6 py-3 rounded-md font-semibold hover:bg-[#132f57] transition-all"
            >
              Member Login
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 relative flex items-center justify-center p-6 lg:p-10">
          <div className="relative rounded-2xl overflow-hidden shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] border-2 border-[#D4AF37]/45 bg-[#071529]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={VERIFIED_MUDALUR_PHOTOS.HERO.imageUrl}
              alt={VERIFIED_MUDALUR_PHOTOS.HERO.imageTitle}
              className="block w-auto h-[62vh] lg:h-[78vh] object-contain"
            />
          </div>
        </div>
      </section>

      {/* About Preview */}
      <section className="py-16 bg-[#F8F5EE]">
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
              <p className="text-sm text-[#0B1F3A]/70">
                Worship timings are managed by the church office. Visit the{' '}
                <Link href="/worship" className="underline font-medium">
                  Worship Services
                </Link>{' '}
                page for updates.
              </p>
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
