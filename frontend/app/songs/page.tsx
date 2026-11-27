'use client';

import React, { useEffect, useState } from 'react';
import { Music, Search } from 'lucide-react';
import { api } from '@/lib/api';

interface Song {
  id: number;
  songNumber?: string;
  title: string;
  language: string;
  lyrics: string;
  audioUrl?: string;
  category?: { name: string };
}

export default function SongsPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('');
  const [selected, setSelected] = useState<Song | null>(null);

  useEffect(() => {
    api
      .get('/songs', { params: { search: search || undefined, language: language || undefined } })
      .then((res) => setSongs(res.data))
      .catch(() => {});
  }, [search, language]);

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="bg-[#0B1F3A] text-white py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Tamil &amp; English</p>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold mt-2">Church Songs &amp; Hymns</h1>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="flex flex-wrap gap-4 mb-8">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-3 text-[#0B1F3A]/50" />
            <input
              type="text"
              placeholder="Search by song title, number, or lyrics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-[#D4AF37]/40 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="px-4 py-2.5 border border-[#D4AF37]/40 rounded-lg text-sm bg-white"
          >
            <option value="">All Languages</option>
            <option value="Tamil">Tamil</option>
            <option value="English">English</option>
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-3">
            {songs.length === 0 ? (
              <div className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30 text-sm text-[#0B1F3A]/75">
                No songs found. Administrators can add Tamil and English songs from the Admin Dashboard.
              </div>
            ) : (
              songs.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelected(s)}
                  className={`w-full text-left p-4 rounded-xl border transition-all ${
                    selected?.id === s.id
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-[#F8F5EE] text-[#0B1F3A] border-[#D4AF37]/30 hover:border-[#D4AF37]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs opacity-75 mb-1">
                    <span>{s.language}</span>
                    {s.songNumber && <span>#{s.songNumber}</span>}
                  </div>
                  <div className="font-semibold">{s.title}</div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-2">
            {selected ? (
              <div className="bg-[#F8F5EE] p-8 rounded-xl border border-[#D4AF37]/30">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#B8860B] font-semibold mb-2">
                  <Music className="w-4 h-4" /> {selected.language} • {selected.category?.name || 'Hymn'}
                </div>
                <h2 className="text-2xl font-serif font-bold text-[#0B1F3A] mb-4">
                  {selected.songNumber ? `${selected.songNumber}. ` : ''}
                  {selected.title}
                </h2>
                {selected.audioUrl && (
                  <audio controls className="w-full mb-6">
                    <source src={selected.audioUrl} />
                  </audio>
                )}
                <pre className="whitespace-pre-wrap font-sans text-[#0B1F3A]/90 leading-relaxed text-base">
                  {selected.lyrics}
                </pre>
              </div>
            ) : (
              <div className="bg-[#F8F5EE] p-12 rounded-xl border border-[#D4AF37]/30 text-center text-[#0B1F3A]/65">
                Select a song from the list to view lyrics and play audio.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
