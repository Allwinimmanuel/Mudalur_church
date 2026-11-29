'use client';

import React, { useEffect, useState } from 'react';
import { Music, Search, Heart, Clock, ChevronLeft, ChevronRight, Copy, Share2, FileText } from 'lucide-react';
import { api } from '@/lib/api';

interface Song {
  id: number;
  songNumber?: string;
  title: string;
  language: string;
  lyrics: string;
  audioUrl?: string;
  pdfUrl?: string;
  copyrightNotice?: string;
  category?: { id: number; name: string };
}

interface Category {
  id: number;
  name: string;
}

export default function SongsPage() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [selected, setSelected] = useState<Song | null>(null);
  const [fontSize, setFontSize] = useState(16);
  const [favIds, setFavIds] = useState<number[]>([]);
  const [recentIds, setRecentIds] = useState<number[]>([]);
  const [showFavOnly, setShowFavOnly] = useState(false);
  const [copyMsg, setCopyMsg] = useState('');

  useEffect(() => {
    try {
      const f = JSON.parse(localStorage.getItem('csim_fav_songs') || '[]');
      const r = JSON.parse(localStorage.getItem('csim_recent_songs') || '[]');
      if (Array.isArray(f)) setFavIds(f);
      if (Array.isArray(r)) setRecentIds(r);
    } catch {}
    api.get('/songs/categories').then((res) => setCategories(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    api
      .get('/songs', {
        params: {
          search: search || undefined,
          language: language || undefined,
          categoryId: categoryId || undefined,
        },
      })
      .then((res) => setSongs(res.data))
      .catch(() => {});
  }, [search, language, categoryId]);

  const displayedSongs = showFavOnly ? songs.filter((s) => favIds.includes(s.id)) : songs;

  const openSong = (song: Song) => {
    setSelected(song);
    setCopyMsg('');
    setRecentIds((prev) => {
      const next = [song.id, ...prev.filter((id) => id !== song.id)].slice(0, 10);
      try { localStorage.setItem('csim_recent_songs', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const toggleFav = (id: number) => {
    setFavIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem('csim_fav_songs', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const currentIdx = selected ? displayedSongs.findIndex((s) => s.id === selected.id) : -1;

  return (
    <div className="bg-[#F8F5EE] min-h-[75vh] text-[#0B1F3A]">
      <div className="bg-[#0B1F3A] text-white py-10 sm:py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Tamil &amp; English Songbook</p>
        <h1 className="text-2xl sm:text-4xl font-serif font-bold mt-2">Church Songs &amp; Hymns</h1>
        <p className="text-xs sm:text-sm text-white/75 mt-2 max-w-2xl mx-auto">
          ஆராதனை கீதங்கள், ஸ்தோத்திர கீதங்கள் &amp; Hymns — public access without login.
        </p>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-white p-4 rounded-xl border border-[#D4AF37]/30 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3 text-[#0B1F3A]/50" />
              <input
                type="text"
                placeholder="Search by title, song number, first line, or lyrics..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-[#D4AF37]/40 rounded-lg text-sm bg-white"
              />
            </div>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="px-3 py-2.5 border border-[#D4AF37]/40 rounded-lg text-sm bg-white"
            >
              <option value="">All Languages</option>
              <option value="Tamil">Tamil</option>
              <option value="English">English</option>
            </select>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="px-3 py-2.5 border border-[#D4AF37]/40 rounded-lg text-sm bg-white"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowFavOnly(!showFavOnly)}
                className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold border ${
                  showFavOnly ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]' : 'bg-[#F8F5EE] border-[#D4AF37]/40'
                }`}
              >
                <Heart className="w-3.5 h-3.5" /> Favourites ({favIds.length})
              </button>
              {recentIds.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[#0B1F3A]/70">
                  <Clock className="w-3.5 h-3.5" /> Recently viewed: {recentIds.length}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <span>Font:</span>
              <button type="button" onClick={() => setFontSize((f) => Math.max(13, f - 2))} className="px-2.5 py-1 border rounded font-bold">A-</button>
              <button type="button" onClick={() => setFontSize((f) => Math.min(26, f + 2))} className="px-2.5 py-1 border rounded font-bold">A+</button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
            {displayedSongs.length === 0 ? (
              <div className="bg-white p-6 rounded-xl border border-[#D4AF37]/30 text-xs text-[#0B1F3A]/70">
                No published songs found. Authorized song collections can be imported by the Church Admin.
              </div>
            ) : (
              displayedSongs.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => openSong(s)}
                  className={`w-full text-left p-4 rounded-xl border transition-all ${
                    selected?.id === s.id
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-white border-[#D4AF37]/30 hover:border-[#D4AF37]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif font-bold text-sm">
                      {s.songNumber ? `#${s.songNumber} ` : ''}{s.title}
                    </span>
                    {favIds.includes(s.id) && <Heart className="w-3.5 h-3.5 text-[#D4AF37] fill-[#D4AF37] shrink-0" />}
                  </div>
                  <div className={`text-[11px] mt-1 ${selected?.id === s.id ? 'text-white/75' : 'text-[#0B1F3A]/60'}`}>
                    {s.language} {s.category?.name ? `• ${s.category.name}` : ''}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-2 bg-white p-5 sm:p-8 rounded-xl border border-[#D4AF37]/30 shadow-sm space-y-4">
            {!selected ? (
              <div className="py-16 text-center text-sm text-[#0B1F3A]/60 space-y-2">
                <Music className="w-10 h-10 text-[#D4AF37] mx-auto" />
                <p>Select a song to read its lyrics.</p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
                  <div>
                    <div className="text-xs font-semibold text-[#B8860B]">
                      {selected.songNumber ? `Song #${selected.songNumber} • ` : ''}{selected.language} {selected.category?.name ? `• ${selected.category.name}` : ''}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-serif font-bold mt-1">{selected.title}</h2>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button type="button" onClick={() => toggleFav(selected.id)} className="min-h-[36px] px-3 py-1.5 border rounded-lg inline-flex items-center gap-1">
                      <Heart className={`w-3.5 h-3.5 ${favIds.includes(selected.id) ? 'text-red-600 fill-red-600' : ''}`} />
                      {favIds.includes(selected.id) ? 'Saved' : 'Favourite'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(`${selected.title}\n\n${selected.lyrics}`);
                        setCopyMsg('Copied!');
                      }}
                      className="min-h-[36px] px-3 py-1.5 border rounded-lg inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.share) {
                          navigator.share({ title: selected.title, text: selected.lyrics }).catch(() => {});
                        }
                      }}
                      className="min-h-[36px] px-3 py-1.5 border rounded-lg inline-flex items-center gap-1"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Share
                    </button>
                  </div>
                </div>
                {copyMsg && <div className="text-xs text-green-700 font-semibold">{copyMsg}</div>}
                {selected.audioUrl && (
                  <audio controls src={selected.audioUrl} className="w-full" />
                )}
                {selected.pdfUrl && (
                  <a href={selected.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold underline text-[#0B1F3A]">
                    <FileText className="w-4 h-4 text-[#B8860B]" /> Open Authorized Sheet Music / PDF
                  </a>
                )}
                <pre style={{ fontSize: `${fontSize}px` }} className="whitespace-pre-wrap font-sans leading-relaxed text-[#0B1F3A]">
                  {selected.lyrics}
                </pre>
                {selected.copyrightNotice && (
                  <p className="text-[11px] text-[#0B1F3A]/60 border-t pt-3">{selected.copyrightNotice}</p>
                )}
                <div className="flex items-center justify-between pt-4 border-t text-xs">
                  <button
                    type="button"
                    disabled={currentIdx <= 0}
                    onClick={() => currentIdx > 0 && openSong(displayedSongs[currentIdx - 1])}
                    className="min-h-[40px] px-3 py-1.5 border rounded-lg inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button
                    type="button"
                    disabled={currentIdx === -1 || currentIdx >= displayedSongs.length - 1}
                    onClick={() => currentIdx < displayedSongs.length - 1 && openSong(displayedSongs[currentIdx + 1])}
                    className="min-h-[40px] px-3 py-1.5 border rounded-lg inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
