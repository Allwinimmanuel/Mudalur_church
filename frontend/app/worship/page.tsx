'use client';

import React, { useEffect, useState } from 'react';
import { Clock, MapPin } from 'lucide-react';
import { api } from '@/lib/api';

interface WorshipSchedule {
  id: number;
  title: string;
  dayOfWeek: string;
  time: string;
  location?: string;
  description?: string;
  isSpecial: boolean;
}

export default function WorshipPage() {
  const [schedules, setSchedules] = useState<WorshipSchedule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/worship-schedules')
      .then((res) => setSchedules(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-white">
      <div className="bg-[#0B1F3A] text-white py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Join Us in Prayer</p>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold mt-2">Worship Services</h1>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-14">
        {loading ? (
          <p className="text-center text-[#0B1F3A]/70">Loading worship schedule...</p>
        ) : schedules.length === 0 ? (
          <div className="bg-[#F8F5EE] p-8 rounded-xl border border-[#D4AF37]/30 text-center">
            <p className="text-[#0B1F3A]/80">
              Worship schedules are managed by the church administrator and will appear here once published.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {schedules.map((s) => (
              <div key={s.id} className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#B8860B]">
                    {s.dayOfWeek}
                  </span>
                  {s.isSpecial && (
                    <span className="text-[10px] bg-[#0B1F3A] text-[#D4AF37] px-2 py-0.5 rounded font-semibold">
                      Special Service
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-serif font-bold text-[#0B1F3A] mb-2">{s.title}</h2>
                <div className="flex items-center gap-2 text-sm text-[#0B1F3A]/80 mb-1">
                  <Clock className="w-4 h-4 text-[#B8860B]" /> {s.time}
                </div>
                {s.location && (
                  <div className="flex items-center gap-2 text-sm text-[#0B1F3A]/80 mb-2">
                    <MapPin className="w-4 h-4 text-[#B8860B]" /> {s.location}
                  </div>
                )}
                {s.description && <p className="text-sm text-[#0B1F3A]/75 mt-2">{s.description}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
