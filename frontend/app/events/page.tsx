'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, MapPin, Clock } from 'lucide-react';
import { api } from '@/lib/api';

interface EventItem {
  id: number;
  name: string;
  description?: string;
  startDate: string;
  time?: string;
  venue?: string;
  category: string;
  status: string;
}

export default function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [festivals, setFestivals] = useState<EventItem[]>([]);

  useEffect(() => {
    api.get('/events').then((r) => setEvents(r.data)).catch(() => {});
    api.get('/festivals').then((r) => setFestivals(r.data)).catch(() => {});
  }, []);

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="bg-[#0B1F3A] text-white py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Parish Calendar</p>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold mt-2">Events &amp; Festivals</h1>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-12 space-y-12">
        <section>
          <h2 className="text-2xl font-serif font-bold text-[#0B1F3A] mb-6">Church Festivals</h2>
          {festivals.length === 0 ? (
            <div className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30 text-sm text-[#0B1F3A]/75">
              Annual festival dates (Christmas, Easter, Harvest Festival, Annual Church Festival) are dynamically managed by the administrator.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {festivals.map((f) => (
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
          <h2 className="text-2xl font-serif font-bold text-[#0B1F3A] mb-6">Upcoming Events</h2>
          {events.length === 0 ? (
            <div className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30 text-sm text-[#0B1F3A]/75">
              No upcoming events scheduled yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {events.map((e) => (
                <div key={e.id} className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30">
                  <span className="text-xs font-semibold uppercase text-[#B8860B]">{e.category}</span>
                  <h3 className="text-lg font-bold text-[#0B1F3A] mt-1 mb-2">{e.name}</h3>
                  <div className="text-xs text-[#0B1F3A]/70 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> {new Date(e.startDate).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
