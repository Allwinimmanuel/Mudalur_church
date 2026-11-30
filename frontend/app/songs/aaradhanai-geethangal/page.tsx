'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  Music,
  Search,
  ChevronLeft,
  ChevronRight,
  Heart,
  Copy,
  Share2,
  Check,
  Type,
  Clock,
} from 'lucide-react';

interface AaradhanaiSong {
  songNumber: number;
  titleTamil: string;
  titleRomanized: string;
  lyrics: string;
  verses: string[];
  originalOrder: number;
  sourceResource: string;
  encoding: string;
  validationStatus: string;
}

interface AaradhanaiDataset {
  collectionName: string;
  sourceApp: string;
  totalSongs: number;
  uniqueSongNumbers: number;
  language: string;
  encoding: string;
  songs: AaradhanaiSong[];
}

export default function AaradhanaiGeethangalPage() {
  const [dataset, setDataset] = useState<AaradhanaiDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [showFavouritesOnly, setShowFavouritesOnly] = useState(false);

  const [favourites, setFavourites] = useState<number[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const favs = localStorage.getItem('aaradhanai_favourites');
      return favs ? JSON.parse(favs) : [];
    } catch {
      return [];
    }
  });
  const [recentOrders, setRecentOrders] = useState<number[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const rec = localStorage.getItem('aaradhanai_recent');
      return rec ? JSON.parse(rec) : [];
    } catch {
      return [];
    }
  });
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg' | 'xl'>(() => {
    if (typeof window === 'undefined') return 'md';
    try {
      const fsize = localStorage.getItem('aaradhanai_font_size');
      return fsize === 'sm' || fsize === 'md' || fsize === 'lg' || fsize === 'xl' ? fsize : 'md';
    } catch {
      return 'md';
    }
  });
  const [copied, setCopied] = useState(false);
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  useEffect(() => {
    fetch('/data/songs/aaradhanai-geethangal-861.json')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Aaradhanai Geethangal dataset');
        return res.json();
      })
      .then((data: AaradhanaiDataset) => {
        setDataset(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load songbook');
        setLoading(false);
      });
  }, []);

  const songs = useMemo(() => {
    const raw = dataset?.songs ?? [];
    const seen = new Set<number>();
    return raw.filter((s) => {
      if (seen.has(s.songNumber)) return false;
      seen.add(s.songNumber);
      return true;
    });
  }, [dataset]);

  const alphabetLetters = useMemo(() => {
    const set = new Set<string>();
    for (const s of songs) {
      const first = s.titleTamil.trim().charAt(0);
      if (first) set.add(first);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ta'));
  }, [songs]);

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return songs.filter((s) => {
      if (showFavouritesOnly && !favourites.includes(s.originalOrder)) return false;
      if (selectedLetter !== 'ALL' && !s.titleTamil.startsWith(selectedLetter)) return false;
      if (!q) return true;
      if (String(s.songNumber) === q || String(s.songNumber).startsWith(q)) return true;
      return (
        s.titleTamil.toLowerCase().includes(q) ||
        s.titleRomanized.toLowerCase().includes(q) ||
        s.lyrics.toLowerCase().includes(q)
      );
    });
  }, [songs, searchQuery, selectedLetter, showFavouritesOnly, favourites]);

  const currentIndex = useMemo(
    () => songs.findIndex((s) => s.originalOrder === selectedOrder),
    [songs, selectedOrder]
  );
  const currentSong = currentIndex >= 0 ? songs[currentIndex] : songs[0];

  const selectSong = (order: number) => {
    setSelectedOrder(order);
    const nextRecent = [order, ...recentOrders.filter((o) => o !== order)].slice(0, 10);
    setRecentOrders(nextRecent);
    try {
      localStorage.setItem('aaradhanai_recent', JSON.stringify(nextRecent));
    } catch { }
  };

  const toggleFavourite = (order: number) => {
    const next = favourites.includes(order)
      ? favourites.filter((o) => o !== order)
      : [order, ...favourites];
    setFavourites(next);
    try {
      localStorage.setItem('aaradhanai_favourites', JSON.stringify(next));
    } catch { }
  };

  const cycleFontSize = () => {
    const order: Array<'sm' | 'md' | 'lg' | 'xl'> = ['sm', 'md', 'lg', 'xl'];
    const next = order[(order.indexOf(fontSize) + 1) % order.length];
    setFontSize(next);
    try {
      localStorage.setItem('aaradhanai_font_size', next);
    } catch { }
  };

  const copyLyrics = async () => {
    if (!currentSong) return;
    const text = `${currentSong.songNumber}. ${currentSong.titleTamil}\n\n${currentSong.lyrics}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { }
  };

  const shareLyrics = async () => {
    if (!currentSong) return;
    const text = `${currentSong.songNumber}. ${currentSong.titleTamil}\n\n${currentSong.lyrics}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${currentSong.songNumber}. ${currentSong.titleTamil}`, text });
        return;
      } catch { }
    }
    copyLyrics();
  };

  const textSizeClass = {
    sm: 'text-[15px] leading-[1.85]',
    md: 'text-[17px] leading-[1.95]',
    lg: 'text-[19px] leading-[2.0]',
    xl: 'text-[22px] leading-[2.05]',
  }[fontSize];

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0F2A44] to-[#1D4E89] text-white py-8 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/10 rounded-xl">
                <Music className="w-7 h-7 text-amber-300" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold">ஆராதனை கீதங்கள்</h1>
                <p className="text-blue-100 text-sm">
                  Christian Aaradhanai Geethangal — {dataset ? `${dataset.uniqueSongNumbers} Songs` : 'Loading...'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={cycleFontSize}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-medium transition"
              >
                <Type className="w-4 h-4" />
                <span>{isClient ? fontSize.toUpperCase() : 'MD'}</span>
              </button>
              <button
                onClick={() => setShowFavouritesOnly(!showFavouritesOnly)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition ${showFavouritesOnly ? 'bg-rose-500 text-white' : 'bg-white/10 hover:bg-white/20'
                  }`}
              >
                <Heart className="w-4 h-4" fill={showFavouritesOnly ? 'currentColor' : 'none'} />
                <span>Favourites ({isClient ? favourites.length : 0})</span>
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="mt-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by song number (e.g. 1, 250), Tamil title, or lyrics..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 mt-6">
        {loading && (
          <div className="bg-white rounded-2xl p-10 text-center shadow-sm border border-slate-200">
            <div className="animate-spin w-8 h-8 border-4 border-[#1D4E89] border-t-transparent rounded-full mx-auto mb-3" />
            <p className="text-slate-600 font-medium">Loading 861 Aaradhanai Geethangal Songs...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-red-700">
            <p className="font-semibold">{error}</p>
          </div>
        )}

        {!loading && !error && dataset && (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left Sidebar: Alphabet + Song List */}
            <div className="lg:col-span-5 space-y-4">
              {/* Alphabet Filter */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setSelectedLetter('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${selectedLetter === 'ALL' ? 'bg-[#1D4E89] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                  >
                    All ({dataset.uniqueSongNumbers})
                  </button>
                  {alphabetLetters.map((letter) => (
                    <button
                      key={letter}
                      onClick={() => setSelectedLetter(letter)}
                      className={`px-2 py-1 rounded-lg text-xs font-semibold transition ${selectedLetter === letter ? 'bg-[#1D4E89] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                    >
                      {letter}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recently Viewed */}
              {recentOrders.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
                  <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mb-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Recently Viewed</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentOrders.map((ord) => {
                      const s = songs.find((x) => x.originalOrder === ord);
                      if (!s) return null;
                      return (
                        <button
                          key={ord}
                          onClick={() => selectSong(ord)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-xs font-medium text-slate-700 truncate max-w-[160px]"
                        >
                          #{s.songNumber} {s.titleTamil}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Song List */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  Showing {filteredSongs.length} songs
                </div>
                <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
                  {filteredSongs.map((song) => {
                    const isActive = currentSong?.originalOrder === song.originalOrder;
                    const isFav = favourites.includes(song.originalOrder);
                    return (
                      <button
                        key={song.originalOrder}
                        onClick={() => selectSong(song.originalOrder)}
                        className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition ${isActive ? 'bg-blue-50 border-l-4 border-[#1D4E89]' : 'hover:bg-slate-50'
                          }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-800 truncate">
                            <span className="text-[#1D4E89] mr-1.5">#{song.songNumber}</span>
                            {song.titleTamil}
                          </div>
                          <div className="text-xs text-slate-400">{song.titleRomanized}</div>
                        </div>
                        {isFav && <Heart className="w-4 h-4 text-rose-500 shrink-0" fill="currentColor" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Panel: Selected Song Lyrics */}
            <div className="lg:col-span-7">
              {currentSong && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1D4E89]/10 text-[#1D4E89] text-xs font-bold mb-1">
                        Song #{currentSong.songNumber}
                      </span>
                      <h2 className="text-xl font-bold text-[#0F2A44]">{currentSong.titleTamil}</h2>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => toggleFavourite(currentSong.originalOrder)}
                        className={`p-2 rounded-xl border transition ${favourites.includes(currentSong.originalOrder)
                            ? 'bg-rose-50 border-rose-200 text-rose-600'
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100'
                          }`}
                        title="Favourite"
                      >
                        <Heart
                          className="w-4 h-4"
                          fill={favourites.includes(currentSong.originalOrder) ? 'currentColor' : 'none'}
                        />
                      </button>
                      <button
                        onClick={copyLyrics}
                        className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition"
                        title="Copy lyrics"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={shareLyrics}
                        className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition"
                        title="Share lyrics"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div
                    className={`p-6 whitespace-pre-wrap text-slate-800 leading-[1.9] ${textSizeClass}`}
                    style={{ fontFamily: "'Noto Sans Tamil', 'Latha', 'Vijaya', sans-serif" }}
                  >
                    {currentSong.lyrics}
                  </div>

                  <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                    <button
                      onClick={() => currentIndex > 0 && selectSong(songs[currentIndex - 1].originalOrder)}
                      disabled={currentIndex <= 0}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-sm font-medium text-slate-700 transition"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous Song</span>
                    </button>
                    <button
                      onClick={() =>
                        currentIndex >= 0 &&
                        currentIndex + 1 < songs.length &&
                        selectSong(songs[currentIndex + 1].originalOrder)
                      }
                      disabled={currentIndex < 0 || currentIndex + 1 >= songs.length}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4E89] hover:bg-[#163C6B] disabled:opacity-40 text-sm font-medium text-white transition"
                    >
                      <span>Next Song</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
