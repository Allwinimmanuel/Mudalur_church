'use client';

import React, { useEffect, useState } from 'react';
import { Radio, ExternalLink, Calendar, Video } from 'lucide-react';
import { api } from '@/lib/api';

interface StreamItem {
  id: string;
  title: string;
  date: string;
  time: string;
  description: string;
  youtubeUrl: string;
  videoId: string;
  embedUrl: string;
}

interface RecordingItem {
  id: string;
  title: string;
  date: string;
  description: string;
  youtubeUrl: string;
  videoId: string;
  embedUrl: string;
  thumbnailUrl: string;
  category: 'WORSHIP_SERVICE' | 'YOUTH_MEETING' | 'SPECIAL_PROGRAMME' | 'OTHER';
}

interface LiveConfig {
  channelName: string;
  channelUrl: string;
  channelId: string;
  videoId: string;
  embedUrl: string;
  isLive: boolean;
  scheduledText: string;
  upcomingStreams: StreamItem[];
  recordings: RecordingItem[];
}

const CATEGORY_LABELS: Record<RecordingItem['category'], string> = {
  WORSHIP_SERVICE: 'Worship Services',
  YOUTH_MEETING: 'Youth Meetings',
  SPECIAL_PROGRAMME: 'Special Programmes',
  OTHER: 'Other',
};

export default function LiveChurchServicePage() {
  const [config, setConfig] = useState<LiveConfig | null>(null);

  useEffect(() => {
    api.get('/live-config').then((r) => setConfig(r.data)).catch(() => {});
  }, []);

  const channelUrl = config?.channelUrl || 'https://www.youtube.com/channel/UClLSO8J6hQHY8X5_OMZDfEA';
  const channelName = config?.channelName || 'Mudalur St Michaels church';
  const safeEmbed = config?.isLive && config?.embedUrl?.startsWith('https://www.youtube.com/embed/') ? config.embedUrl : '';

  return (
    <div className="w-full bg-[#F8F5EE] min-h-[75vh]">
      <div className="bg-[#0B1F3A] text-white py-14 px-4 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-bold uppercase tracking-widest mb-3">
          <Radio className={`w-3.5 h-3.5 ${safeEmbed ? 'text-red-400 animate-pulse' : 'text-[#D4AF37]'}`} />
          {safeEmbed ? 'LIVE NOW' : 'OFFLINE'}
        </div>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold">{channelName}</h1>
        <p className="text-sm text-white/75 mt-2">C.S.I. St. Michael and All Angels Church, Mudalur</p>
        <div className="mt-4">
          <a
            href={channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[#D4AF37] text-[#0B1F3A] px-4 py-2 rounded-lg text-xs font-bold"
          >
            Open Official YouTube Channel <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10 text-[#0B1F3A]">
        {safeEmbed ? (
          <div className="aspect-video w-full rounded-2xl overflow-hidden shadow-xl border-2 border-[#D4AF37]/40 bg-black">
            <iframe
              src={safeEmbed}
              title="CSI Mudalur Church Live Worship"
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="w-full bg-white p-10 rounded-2xl border border-[#D4AF37]/30 text-center space-y-3">
            <p className="font-serif font-bold text-lg">Currently Offline</p>
            <p className="text-sm text-[#0B1F3A]/70">{config?.scheduledText || 'Sunday Worship: Every Sunday at 10:30 AM'}</p>
            <a
              href={channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#0B1F3A] text-white px-4 py-2 rounded-lg text-xs font-semibold"
            >
              Visit {channelName} <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        <section className="w-full space-y-4">
          <h2 className="text-2xl font-serif font-bold flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#B8860B]" /> Upcoming Live Services
          </h2>
          {!config?.upcomingStreams?.length ? (
            <div className="w-full bg-white p-6 rounded-xl border border-[#D4AF37]/30 text-sm text-[#0B1F3A]/70">
              No upcoming livestreams scheduled right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
              {config.upcomingStreams.map((s) => (
                <div key={s.id} className="bg-white rounded-xl border border-[#D4AF37]/30 overflow-hidden shadow-sm">
                  <div className="relative w-full aspect-video bg-[#0B1F3A] flex items-center justify-center overflow-hidden">
                    <div className="text-center text-white/80 px-4 space-y-1">
                      <Video className="w-8 h-8 text-[#D4AF37] mx-auto" />
                      <div className="text-xs font-semibold">{channelName}</div>
                    </div>
                    {s.videoId && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://img.youtube.com/vi/${s.videoId}/hqdefault.jpg`}
                        alt={s.title}
                        className="absolute inset-0 w-full h-full object-cover"
                        onLoad={(e) => {
                          if (e.currentTarget.naturalWidth <= 120) e.currentTarget.style.display = 'none';
                        }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="text-xs font-semibold text-[#B8860B]">{s.date} {s.time && `• ${s.time}`}</div>
                    <h3 className="font-serif font-bold text-base">{s.title}</h3>
                    {s.description && <p className="text-xs text-[#0B1F3A]/75">{s.description}</p>}
                    <a href={s.youtubeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold underline">
                      Watch on YouTube <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="w-full space-y-6">
          <h2 className="text-2xl font-serif font-bold flex items-center gap-2">
            <Video className="w-5 h-5 text-[#B8860B]" /> Previous Church Services
          </h2>
          {!config?.recordings?.length ? (
            <div className="w-full bg-white p-6 rounded-xl border border-[#D4AF37]/30 text-sm text-[#0B1F3A]/70">
              No previous service recordings published yet.
            </div>
          ) : (
            (Object.keys(CATEGORY_LABELS) as Array<RecordingItem['category']>).map((cat) => {
              const items = config.recordings.filter((r) => r.category === cat);
              if (!items.length) return null;
              return (
                <div key={cat} className="w-full space-y-3">
                  <h3 className="font-serif font-bold text-lg">{CATEGORY_LABELS[cat]}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
                    {items.map((r) => {
                      const thumbSrc = r.videoId
                        ? `https://img.youtube.com/vi/${r.videoId}/hqdefault.jpg`
                        : r.thumbnailUrl;
                      return (
                        <a
                          key={r.id}
                          href={r.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block bg-white rounded-xl border border-[#D4AF37]/30 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div className="relative w-full aspect-video bg-[#0B1F3A] flex items-center justify-center overflow-hidden">
                            <div className="text-center text-white/80 px-4 space-y-1">
                              <Video className="w-8 h-8 text-[#D4AF37] mx-auto" />
                              <div className="text-xs font-semibold">{channelName}</div>
                            </div>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={thumbSrc}
                              alt={r.title}
                              className="absolute inset-0 w-full h-full object-cover"
                              onLoad={(e) => {
                                if (e.currentTarget.naturalWidth <= 120) e.currentTarget.style.display = 'none';
                              }}
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          </div>
                          <div className="p-4 space-y-1.5">
                            <div className="text-[11px] text-[#0B1F3A]/60">{r.date}</div>
                            <div className="font-serif font-bold text-sm">{r.title}</div>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold underline">
                              Watch on YouTube <ExternalLink className="w-3 h-3" />
                            </span>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
