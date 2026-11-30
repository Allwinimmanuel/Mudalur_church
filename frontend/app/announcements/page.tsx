'use client';

import React, { useEffect, useState } from 'react';
import { Bell, Calendar, Tag } from 'lucide-react';
import { api } from '@/lib/api';

interface AnnouncementItem {
  id: number;
  title: string;
  content: string;
  category?: string;
  isPublished?: boolean;
  createdAt?: string;
}

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/announcements')
      .then((res) => {
        const list: AnnouncementItem[] = Array.isArray(res.data) ? res.data : [];
        setAnnouncements(list.filter((a) => a.isPublished !== false));
        setLoading(false);
      })
      .catch(() => {
        setError('Unable to load church announcements right now.');
        setLoading(false);
      });
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <div className="bg-gradient-to-r from-[#0F2A44] to-[#1D4E89] text-white py-10 px-4">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <div className="p-2.5 bg-white/10 rounded-xl">
            <Bell className="w-7 h-7 text-amber-300" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Church Announcements</h1>
            <p className="text-blue-100 text-sm">
              Latest notices and updates from C.S.I. St. Michael &amp; All Angels Church, Mudalur
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 mt-8">
        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-sm">
            <div className="animate-spin w-8 h-8 border-4 border-[#1D4E89] border-t-transparent rounded-full mx-auto mb-3" />
            <p className="text-slate-600 font-medium">Loading announcements...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-red-700 font-medium">
            {error}
          </div>
        )}

        {!loading && !error && announcements.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
            <Bell className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-slate-800">No Announcements Published</h2>
            <p className="text-sm text-slate-500 mt-1">
              Please check back later for upcoming church notices and updates.
            </p>
          </div>
        )}

        {!loading && !error && announcements.length > 0 && (
          <div className="space-y-4">
            {announcements.map((item) => (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1D4E89]/10 text-[#1D4E89] text-xs font-semibold">
                    <Tag className="w-3.5 h-3.5" />
                    {item.category || 'General'}
                  </span>
                  {item.createdAt && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[#0F2A44]">{item.title}</h2>
                <p className="text-slate-700 text-sm sm:text-base mt-2 whitespace-pre-wrap leading-relaxed">
                  {item.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
