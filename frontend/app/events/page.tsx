'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, MapPin, Clock } from 'lucide-react';
import { api } from '@/lib/api';

const EVENT_CATEGORIES = [
  'All',
  'Annual Festival Programme',
  'Worship Services',
  'Prayer Meetings',
  'Youth Ministry',
  "Women's Ministry",
  "Men's Ministry",
  "Children's Ministry",
  'Choir and Music',
  'Mission and Outreach',
  'Special Church Events',
];

interface EventItem {
  id: number;
  name: string;
  description?: string;
  startDate: string;
  time?: string;
  venue?: string;
  category: string;
  categoryGroup?: string;
  status: string;
}

export default function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [festivals, setFestivals] = useState<EventItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [festView, setFestView] = useState<'LIST' | 'MONTH'>('LIST');
  const [festMonth, setFestMonth] = useState<number>(0);
  const [festCat, setFestCat] = useState('All');

  useEffect(() => {
    api.get('/events').then((r) => setEvents(r.data)).catch(() => {});
    api.get('/festivals').then((r) => setFestivals(r.data)).catch(() => {});
  }, []);

  const filteredEvents =
    selectedCategory === 'All'
      ? events
      : events.filter((e) => (e.categoryGroup || e.category) === selectedCategory);

  const filteredFestivals = festivals
    .filter((f) => festCat === 'All' || (f.categoryGroup || 'Annual Church') === festCat)
    .filter((f) => festView === 'LIST' || new Date(f.startDate).getMonth() === festMonth);

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="bg-[#0B1F3A] text-white py-10 sm:py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Parish Calendar</p>
        <h1 className="text-2xl sm:text-4xl font-serif font-bold mt-2">Festival &amp; Events Schedule</h1>
        <p className="text-sm text-white/75 mt-2 max-w-2xl mx-auto">
          Explore the worship services, prayer meetings, festivals and special programmes of our church.
        </p>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12 space-y-10 sm:space-y-12">
        <section>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <h2 className="text-2xl font-serif font-bold text-[#0B1F3A]">Church Festivals</h2>
            <div className="flex flex-wrap items-center gap-2">
              <select value={festCat} onChange={(e) => setFestCat(e.target.value)} className="px-3 py-1.5 border border-[#D4AF37]/40 rounded-lg text-xs bg-white text-[#0B1F3A]">
                <option value="All">All Categories</option>
                <option value="Liturgical">Liturgical</option>
                <option value="Annual Church">Annual Church</option>
                <option value="Community">Community</option>
              </select>
              <button type="button" onClick={() => setFestView('LIST')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${festView === 'LIST' ? 'bg-[#0B1F3A] text-white' : 'bg-[#F8F5EE] text-[#0B1F3A]'}`}>
                List View
              </button>
              <button type="button" onClick={() => setFestView('MONTH')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${festView === 'MONTH' ? 'bg-[#0B1F3A] text-white' : 'bg-[#F8F5EE] text-[#0B1F3A]'}`}>
                Month View
              </button>
            </div>
          </div>
          {festView === 'MONTH' && (
            <div className="flex items-center justify-between bg-[#F8F5EE] px-4 py-2.5 rounded-xl border border-[#D4AF37]/30 mb-4 text-[#0B1F3A]">
              <button type="button" onClick={() => setFestMonth((m) => (m + 11) % 12)} className="text-xs font-semibold hover:underline">← Prev</button>
              <span className="font-serif font-bold text-sm">{MONTHS[festMonth]}</span>
              <button type="button" onClick={() => setFestMonth((m) => (m + 1) % 12)} className="text-xs font-semibold hover:underline">Next →</button>
            </div>
          )}
          {filteredFestivals.length === 0 ? (
            <div className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30 text-sm text-[#0B1F3A]/75">
              No published festivals in this view.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredFestivals.map((f) => (
                <div key={f.id} className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30">
                  <span className="text-xs font-semibold uppercase text-[#B8860B]">{f.status}</span>
                  <h3 className="text-xl font-serif font-bold text-[#0B1F3A] mt-1 mb-2">{f.name}</h3>
                  {f.description && <p className="text-sm text-[#0B1F3A]/80 mb-3">{f.description}</p>}
                  <div className="text-xs text-[#0B1F3A]/70 flex flex-wrap gap-4">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> {new Date(f.startDate).toLocaleDateString()}
                    </span>
                    {f.time && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {f.time}
                      </span>
                    )}
                    {f.venue && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> {f.venue}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <h2 className="text-2xl font-serif font-bold text-[#0B1F3A]">Upcoming Events</h2>
            <div className="flex flex-wrap gap-2">
              {EVENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-[#0B1F3A] text-white'
                      : 'bg-[#F8F5EE] text-[#0B1F3A] border border-[#D4AF37]/30 hover:bg-[#D4AF37]/20'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          {filteredEvents.length === 0 ? (
            <div className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30 text-sm text-[#0B1F3A]/75">
              No upcoming events scheduled in this category yet.
            </div>
          ) : (
            <div className="space-y-4">
              {Object.entries(
                filteredEvents.reduce<Record<string, EventItem[]>>((acc, ev) => {
                  const d = new Date(ev.startDate);
                  const key = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
                  if (!acc[key]) acc[key] = [];
                  acc[key].push(ev);
                  return acc;
                }, {})
              ).map(([dateLabel, dayEvents]) => (
                <div key={dateLabel} className="bg-[#F8F5EE] p-5 rounded-xl border border-[#D4AF37]/30">
                  <h3 className="text-base font-serif font-bold text-[#0B1F3A] border-b border-[#D4AF37]/30 pb-2 mb-3">
                    {dateLabel}
                  </h3>
                  <ul className="space-y-2">
                    {dayEvents.map((e) => (
                      <li key={e.id}>
                        <Link href={`/events/${e.id}`} className="text-sm text-[#0B1F3A] hover:text-[#B8860B] flex flex-wrap items-center gap-2">
                          {e.time && <span className="font-semibold text-[#8B6508]">{e.time} –</span>}
                          <span className="font-medium">{e.name}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
