'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Heart,
  Copy,
  Share2,
  Check,
  Type,
  X,
  List,
} from 'lucide-react';

interface BibleVerse {
  Verseid: string;
  Verse: string;
}

interface BibleChapter {
  Verse: BibleVerse[];
}

interface BibleBookData {
  Chapter: BibleChapter[];
}

interface BibleDataset {
  Book: BibleBookData[];
}

interface BookMeta {
  index: number;
  testament: 'OT' | 'NT';
  tamil: string;
  english: string;
}

const BIBLE_BOOKS: BookMeta[] = [
  // Old Testament (39)
  { index: 0, testament: 'OT', tamil: 'ஆதியாகமம்', english: 'Genesis' },
  { index: 1, testament: 'OT', tamil: 'யாத்திராகமம்', english: 'Exodus' },
  { index: 2, testament: 'OT', tamil: 'லேவியராகமம்', english: 'Leviticus' },
  { index: 3, testament: 'OT', tamil: 'எண்ணாகமம்', english: 'Numbers' },
  { index: 4, testament: 'OT', tamil: 'உபாகமம்', english: 'Deuteronomy' },
  { index: 5, testament: 'OT', tamil: 'யோசுவா', english: 'Joshua' },
  { index: 6, testament: 'OT', tamil: 'நியாயாதிபதிகள்', english: 'Judges' },
  { index: 7, testament: 'OT', tamil: 'ரூத்', english: 'Ruth' },
  { index: 8, testament: 'OT', tamil: '1 சாமுவேல்', english: '1 Samuel' },
  { index: 9, testament: 'OT', tamil: '2 சாமுவேல்', english: '2 Samuel' },
  { index: 10, testament: 'OT', tamil: '1 இராஜாக்கள்', english: '1 Kings' },
  { index: 11, testament: 'OT', tamil: '2 இராஜாக்கள்', english: '2 Kings' },
  { index: 12, testament: 'OT', tamil: '1 நாளாகமம்', english: '1 Chronicles' },
  { index: 13, testament: 'OT', tamil: '2 நாளாகமம்', english: '2 Chronicles' },
  { index: 14, testament: 'OT', tamil: 'எஸ்றா', english: 'Ezra' },
  { index: 15, testament: 'OT', tamil: 'நெகேமியா', english: 'Nehemiah' },
  { index: 16, testament: 'OT', tamil: 'எஸ்தர்', english: 'Esther' },
  { index: 17, testament: 'OT', tamil: 'யோபு', english: 'Job' },
  { index: 18, testament: 'OT', tamil: 'சங்கீதம்', english: 'Psalms' },
  { index: 19, testament: 'OT', tamil: 'நீதிமொழிகள்', english: 'Proverbs' },
  { index: 20, testament: 'OT', tamil: 'பிரசங்கி', english: 'Ecclesiastes' },
  { index: 21, testament: 'OT', tamil: 'உன்னதப்பாட்டு', english: 'Song of Solomon' },
  { index: 22, testament: 'OT', tamil: 'ஏசாயா', english: 'Isaiah' },
  { index: 23, testament: 'OT', tamil: 'எரேமியா', english: 'Jeremiah' },
  { index: 24, testament: 'OT', tamil: 'புலம்பல்', english: 'Lamentations' },
  { index: 25, testament: 'OT', tamil: 'எசேக்கியேல்', english: 'Ezekiel' },
  { index: 26, testament: 'OT', tamil: 'தானியேல்', english: 'Daniel' },
  { index: 27, testament: 'OT', tamil: 'ஓசியா', english: 'Hosea' },
  { index: 28, testament: 'OT', tamil: 'யோவேல்', english: 'Joel' },
  { index: 29, testament: 'OT', tamil: 'ஆமோஸ்', english: 'Amos' },
  { index: 30, testament: 'OT', tamil: 'ஒபதியா', english: 'Obadiah' },
  { index: 31, testament: 'OT', tamil: 'யோனா', english: 'Jonah' },
  { index: 32, testament: 'OT', tamil: 'மீகா', english: 'Micah' },
  { index: 33, testament: 'OT', tamil: 'நாகூம்', english: 'Nahum' },
  { index: 34, testament: 'OT', tamil: 'ஆபகூக்', english: 'Habakkuk' },
  { index: 35, testament: 'OT', tamil: 'செப்பனியா', english: 'Zephaniah' },
  { index: 36, testament: 'OT', tamil: 'ஆகாய்', english: 'Haggai' },
  { index: 37, testament: 'OT', tamil: 'சகரியா', english: 'Zechariah' },
  { index: 38, testament: 'OT', tamil: 'மல்கியா', english: 'Malachi' },
  // New Testament (27)
  { index: 39, testament: 'NT', tamil: 'மத்தேயு', english: 'Matthew' },
  { index: 40, testament: 'NT', tamil: 'மாற்கு', english: 'Mark' },
  { index: 41, testament: 'NT', tamil: 'லூக்கா', english: 'Luke' },
  { index: 42, testament: 'NT', tamil: 'யோவான்', english: 'John' },
  { index: 43, testament: 'NT', tamil: 'அப்போஸ்தலர்', english: 'Acts' },
  { index: 44, testament: 'NT', tamil: 'ரோமர்', english: 'Romans' },
  { index: 45, testament: 'NT', tamil: '1 கொரிந்தியர்', english: '1 Corinthians' },
  { index: 46, testament: 'NT', tamil: '2 கொரிந்தியர்', english: '2 Corinthians' },
  { index: 47, testament: 'NT', tamil: 'கலாத்தியர்', english: 'Galatians' },
  { index: 48, testament: 'NT', tamil: 'எபேசியர்', english: 'Ephesians' },
  { index: 49, testament: 'NT', tamil: 'பிலிப்பியர்', english: 'Philippians' },
  { index: 50, testament: 'NT', tamil: 'கொலோசெயர்', english: 'Colossians' },
  { index: 51, testament: 'NT', tamil: '1 தெசலோனிக்கேயர்', english: '1 Thessalonians' },
  { index: 52, testament: 'NT', tamil: '2 தெசலோனிக்கேயர்', english: '2 Thessalonians' },
  { index: 53, testament: 'NT', tamil: '1 தீமோத்தேயு', english: '1 Timothy' },
  { index: 54, testament: 'NT', tamil: '2 தீமோத்தேயு', english: '2 Timothy' },
  { index: 55, testament: 'NT', tamil: 'தீத்து', english: 'Titus' },
  { index: 56, testament: 'NT', tamil: 'பிலேமோன்', english: 'Philemon' },
  { index: 57, testament: 'NT', tamil: 'எபிரெயர்', english: 'Hebrews' },
  { index: 58, testament: 'NT', tamil: 'யாக்கோபு', english: 'James' },
  { index: 59, testament: 'NT', tamil: '1 பேதுரு', english: '1 Peter' },
  { index: 60, testament: 'NT', tamil: '2 பேதுரு', english: '2 Peter' },
  { index: 61, testament: 'NT', tamil: '1 யோவான்', english: '1 John' },
  { index: 62, testament: 'NT', tamil: '2 யோவான்', english: '2 John' },
  { index: 63, testament: 'NT', tamil: '3 யோவான்', english: '3 John' },
  { index: 64, testament: 'NT', tamil: 'யூதா', english: 'Jude' },
  { index: 65, testament: 'NT', tamil: 'வெளிப்படுத்தின விசேஷம்', english: 'Revelation' },
];

interface SearchResult {
  bookIndex: number;
  chapterIndex: number;
  verseIndex: number;
  text: string;
}

export default function TamilBiblePage() {
  const [bible, setBible] = useState<BibleDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [testament, setTestament] = useState<'OT' | 'NT'>(() => {
    if (typeof window === 'undefined') return 'OT';
    try {
      const savedPos = localStorage.getItem('bible_last_read');
      if (savedPos) {
        const parsed = JSON.parse(savedPos);
        if (typeof parsed.bookIndex === 'number' && parsed.bookIndex >= 0 && parsed.bookIndex < 66) {
          return parsed.bookIndex < 39 ? 'OT' : 'NT';
        }
      }
    } catch {}
    return 'OT';
  });
  const [bookIndex, setBookIndex] = useState(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const savedPos = localStorage.getItem('bible_last_read');
      if (savedPos) {
        const parsed = JSON.parse(savedPos);
        if (typeof parsed.bookIndex === 'number' && parsed.bookIndex >= 0 && parsed.bookIndex < 66) {
          return parsed.bookIndex;
        }
      }
    } catch {}
    return 0;
  });
  const [chapterIndex, setChapterIndex] = useState(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const savedPos = localStorage.getItem('bible_last_read');
      if (savedPos) {
        const parsed = JSON.parse(savedPos);
        if (typeof parsed.bookIndex === 'number' && parsed.bookIndex >= 0 && parsed.bookIndex < 66) {
          return typeof parsed.chapterIndex === 'number' ? parsed.chapterIndex : 0;
        }
      }
    } catch {}
    return 0;
  });
  const [highlightVerse, setHighlightVerse] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showSearch, setShowSearch] = useState(false);

  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg' | 'xl'>(() => {
    if (typeof window === 'undefined') return 'md';
    try {
      const savedFont = localStorage.getItem('bible_font_size');
      if (savedFont === 'sm' || savedFont === 'md' || savedFont === 'lg' || savedFont === 'xl') {
        return savedFont;
      }
    } catch {}
    return 'md';
  });
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const savedBookmarks = localStorage.getItem('bible_bookmarks');
      return savedBookmarks ? JSON.parse(savedBookmarks) : [];
    } catch {
      return [];
    }
  });
  const [favourites, setFavourites] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const savedFavs = localStorage.getItem('bible_favourites');
      return savedFavs ? JSON.parse(savedFavs) : [];
    } catch {
      return [];
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    fetch('/data/bible/tamil-old.json')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Tamil Bible dataset');
        return res.json();
      })
      .then((data: BibleDataset) => {
        setBible(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load Bible');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('bible_last_read', JSON.stringify({ bookIndex, chapterIndex }));
    } catch {
      // ignore
    }
  }, [bookIndex, chapterIndex]);

  const filteredBooks = useMemo(
    () => BIBLE_BOOKS.filter((b) => b.testament === testament),
    [testament]
  );

  const currentBookMeta = BIBLE_BOOKS[bookIndex];
  const currentBookData = bible?.Book[bookIndex];
  const totalChapters = currentBookData?.Chapter.length ?? 0;
  const currentChapter = currentBookData?.Chapter[chapterIndex];
  const verses = currentChapter?.Verse ?? [];

  const handleSelectBook = (idx: number) => {
    setBookIndex(idx);
    setChapterIndex(0);
    setHighlightVerse(null);
    setTestament(idx < 39 ? 'OT' : 'NT');
  };

  const handlePrevChapter = () => {
    setHighlightVerse(null);
    if (chapterIndex > 0) {
      setChapterIndex(chapterIndex - 1);
    } else if (bookIndex > 0) {
      const prevBookIdx = bookIndex - 1;
      const prevChapters = bible?.Book[prevBookIdx]?.Chapter.length ?? 1;
      setBookIndex(prevBookIdx);
      setTestament(prevBookIdx < 39 ? 'OT' : 'NT');
      setChapterIndex(prevChapters - 1);
    }
  };

  const handleNextChapter = () => {
    setHighlightVerse(null);
    if (chapterIndex + 1 < totalChapters) {
      setChapterIndex(chapterIndex + 1);
    } else if (bookIndex + 1 < 66) {
      const nextBookIdx = bookIndex + 1;
      setBookIndex(nextBookIdx);
      setTestament(nextBookIdx < 39 ? 'OT' : 'NT');
      setChapterIndex(0);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q || !bible) {
      setSearchResults([]);
      return;
    }
    const results: SearchResult[] = [];
    for (let b = 0; b < bible.Book.length; b++) {
      const chs = bible.Book[b].Chapter;
      for (let c = 0; c < chs.length; c++) {
        const vs = chs[c].Verse;
        for (let v = 0; v < vs.length; v++) {
          if (vs[v].Verse.toLowerCase().includes(q)) {
            results.push({ bookIndex: b, chapterIndex: c, verseIndex: v, text: vs[v].Verse });
            if (results.length >= 100) break;
          }
        }
        if (results.length >= 100) break;
      }
      if (results.length >= 100) break;
    }
    setSearchResults(results);
    setShowSearch(true);
  };

  const jumpToVerse = (b: number, c: number, v: number) => {
    setBookIndex(b);
    setTestament(b < 39 ? 'OT' : 'NT');
    setChapterIndex(c);
    setHighlightVerse(v);
    setShowSearch(false);
    setShowSaved(false);
  };

  const verseKey = (b: number, c: number, v: number) => `${b}:${c}:${v}`;

  const toggleBookmark = (key: string) => {
    const next = bookmarks.includes(key) ? bookmarks.filter((k) => k !== key) : [key, ...bookmarks];
    setBookmarks(next);
    try {
      localStorage.setItem('bible_bookmarks', JSON.stringify(next));
    } catch {}
  };

  const toggleFavourite = (key: string) => {
    const next = favourites.includes(key) ? favourites.filter((k) => k !== key) : [key, ...favourites];
    setFavourites(next);
    try {
      localStorage.setItem('bible_favourites', JSON.stringify(next));
    } catch {}
  };

  const copyVerse = async (text: string, vNum: number, key: string) => {
    const formatted = `${currentBookMeta.tamil} ${chapterIndex + 1}:${vNum} — ${text}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  const shareVerse = async (text: string, vNum: number) => {
    const formatted = `${currentBookMeta.tamil} ${chapterIndex + 1}:${vNum} — ${text}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${currentBookMeta.tamil} ${chapterIndex + 1}:${vNum}`, text: formatted });
        return;
      } catch {}
    }
    copyVerse(text, vNum, `${bookIndex}:${chapterIndex}:${vNum - 1}`);
  };

  const cycleFontSize = () => {
    const order: Array<'sm' | 'md' | 'lg' | 'xl'> = ['sm', 'md', 'lg', 'xl'];
    const next = order[(order.indexOf(fontSize) + 1) % order.length];
    setFontSize(next);
    try {
      localStorage.setItem('bible_font_size', next);
    } catch {}
  };

  const textSizeClass = {
    sm: 'text-sm leading-relaxed',
    md: 'text-base leading-relaxed',
    lg: 'text-lg leading-loose',
    xl: 'text-xl leading-loose',
  }[fontSize];

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0F2A44] to-[#1D4E89] text-white py-8 px-4">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/10 rounded-xl">
                <BookOpen className="w-7 h-7 text-amber-300" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold">பரிசுத்த வேதாகமம்</h1>
                <p className="text-blue-100 text-sm">Tamil Holy Bible — C.S.I. Mudalur Church</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={cycleFontSize}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-medium transition"
                title="Change font size"
              >
                <Type className="w-4 h-4" />
                <span>{fontSize.toUpperCase()}</span>
              </button>
              <button
                onClick={() => setShowSaved(!showSaved)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-medium transition"
              >
                <Bookmark className="w-4 h-4 text-amber-300" />
                <span>Saved ({bookmarks.length + favourites.length})</span>
              </button>
            </div>
          </div>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="mt-5 flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Tamil Bible verses (e.g., தேவன், அன்பு, கர்த்தர்)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 mt-6">
        {loading && (
          <div className="bg-white rounded-2xl p-10 text-center shadow-sm border border-slate-200">
            <div className="animate-spin w-8 h-8 border-4 border-[#1D4E89] border-t-transparent rounded-full mx-auto mb-3" />
            <p className="text-slate-600 font-medium">Loading Tamil Holy Bible (66 Books)...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-red-700">
            <p className="font-semibold">{error}</p>
          </div>
        )}

        {!loading && !error && bible && (
          <>
            {/* Search Results Drawer */}
            {showSearch && (
              <div className="mb-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-bold text-slate-800">
                    Search Results for &ldquo;{searchQuery}&rdquo; ({searchResults.length}
                    {searchResults.length === 100 ? '+' : ''})
                  </h2>
                  <button
                    onClick={() => setShowSearch(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {searchResults.length === 0 ? (
                  <p className="text-sm text-slate-500">No matching verses found.</p>
                ) : (
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {searchResults.map((res, i) => {
                      const bm = BIBLE_BOOKS[res.bookIndex];
                      return (
                        <button
                          key={i}
                          onClick={() => jumpToVerse(res.bookIndex, res.chapterIndex, res.verseIndex)}
                          className="w-full text-left py-2.5 px-2 hover:bg-blue-50 rounded-lg transition"
                        >
                          <div className="text-xs font-bold text-[#1D4E89]">
                            {bm.tamil} ({bm.english}) {res.chapterIndex + 1}:{res.verseIndex + 1}
                          </div>
                          <div className="text-sm text-slate-700 mt-0.5">{res.text}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Saved Bookmarks & Favourites */}
            {showSaved && (
              <div className="mb-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-bold text-slate-800 flex items-center gap-2">
                    <List className="w-4 h-4 text-[#1D4E89]" />
                    Saved Bookmarks &amp; Favourites
                  </h2>
                  <button
                    onClick={() => setShowSaved(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {bookmarks.length === 0 && favourites.length === 0 ? (
                  <p className="text-sm text-slate-500">No saved verses yet. Tap the bookmark or heart icon on any verse.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                        Bookmarks ({bookmarks.length})
                      </h3>
                      <div className="space-y-1.5 max-h-56 overflow-y-auto">
                        {bookmarks.map((key) => {
                          const [b, c, v] = key.split(':').map(Number);
                          const bm = BIBLE_BOOKS[b];
                          const txt = bible.Book[b]?.Chapter[c]?.Verse[v]?.Verse ?? '';
                          return (
                            <button
                              key={key}
                              onClick={() => jumpToVerse(b, c, v)}
                              className="w-full text-left p-2 rounded-lg bg-slate-50 hover:bg-blue-50 text-xs"
                            >
                              <span className="font-bold text-[#1D4E89]">
                                {bm?.tamil} {c + 1}:{v + 1}
                              </span>
                              <p className="text-slate-600 line-clamp-2 mt-0.5">{txt}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                        Favourites ({favourites.length})
                      </h3>
                      <div className="space-y-1.5 max-h-56 overflow-y-auto">
                        {favourites.map((key) => {
                          const [b, c, v] = key.split(':').map(Number);
                          const bm = BIBLE_BOOKS[b];
                          const txt = bible.Book[b]?.Chapter[c]?.Verse[v]?.Verse ?? '';
                          return (
                            <button
                              key={key}
                              onClick={() => jumpToVerse(b, c, v)}
                              className="w-full text-left p-2 rounded-lg bg-slate-50 hover:bg-rose-50 text-xs"
                            >
                              <span className="font-bold text-rose-600">
                                {bm?.tamil} {c + 1}:{v + 1}
                              </span>
                              <p className="text-slate-600 line-clamp-2 mt-0.5">{txt}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Navigation Controls */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 mb-6">
              <div className="flex flex-wrap items-center gap-3 justify-between">
                {/* Testament Tabs */}
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  <button
                    onClick={() => {
                      setTestament('OT');
                      if (bookIndex >= 39) handleSelectBook(0);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                      testament === 'OT'
                        ? 'bg-[#1D4E89] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    பழைய ஏற்பாடு (OT - 39)
                  </button>
                  <button
                    onClick={() => {
                      setTestament('NT');
                      if (bookIndex < 39) handleSelectBook(39);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                      testament === 'NT'
                        ? 'bg-[#1D4E89] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    புதிய ஏற்பாடு (NT - 27)
                  </button>
                </div>

                {/* Book & Chapter Selectors */}
                <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
                  <select
                    value={bookIndex}
                    onChange={(e) => handleSelectBook(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4E89]"
                  >
                    {filteredBooks.map((b) => (
                      <option key={b.index} value={b.index}>
                        {b.tamil} ({b.english})
                      </option>
                    ))}
                  </select>

                  <select
                    value={chapterIndex}
                    onChange={(e) => {
                      setChapterIndex(Number(e.target.value));
                      setHighlightVerse(null);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4E89]"
                  >
                    {Array.from({ length: totalChapters }, (_, i) => (
                      <option key={i} value={i}>
                        அதிகாரம் {i + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Chapter Reading Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#0F2A44]">
                    {currentBookMeta.tamil} — அதிகாரம் {chapterIndex + 1}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {currentBookMeta.english} Chapter {chapterIndex + 1} • {verses.length} Verses
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePrevChapter}
                    disabled={bookIndex === 0 && chapterIndex === 0}
                    className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 transition"
                    title="Previous Chapter"
                  >
                    <ChevronLeft className="w-5 h-5 text-slate-700" />
                  </button>
                  <button
                    onClick={handleNextChapter}
                    disabled={bookIndex === 65 && chapterIndex + 1 === totalChapters}
                    className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 transition"
                    title="Next Chapter"
                  >
                    <ChevronRight className="w-5 h-5 text-slate-700" />
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {verses.map((v, idx) => {
                  const key = verseKey(bookIndex, chapterIndex, idx);
                  const isBookmarked = bookmarks.includes(key);
                  const isFav = favourites.includes(key);
                  const isHighlighted = highlightVerse === idx;

                  return (
                    <div
                      key={v.Verseid || idx}
                      className={`px-5 py-3.5 transition ${
                        isHighlighted ? 'bg-amber-50 border-l-4 border-amber-400' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-lg bg-[#1D4E89]/10 text-[#1D4E89] font-bold text-xs mt-0.5">
                          {idx + 1}
                        </span>
                        <p className={`flex-1 text-slate-800 ${textSizeClass}`}>{v.Verse}</p>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => toggleBookmark(key)}
                            className={`p-1.5 rounded-lg transition ${
                              isBookmarked ? 'text-amber-500 bg-amber-50' : 'text-slate-400 hover:text-slate-600'
                            }`}
                            title="Bookmark verse"
                          >
                            <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            onClick={() => toggleFavourite(key)}
                            className={`p-1.5 rounded-lg transition ${
                              isFav ? 'text-rose-500 bg-rose-50' : 'text-slate-400 hover:text-slate-600'
                            }`}
                            title="Favourite verse"
                          >
                            <Heart className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            onClick={() => copyVerse(v.Verse, idx + 1, key)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition"
                            title="Copy verse"
                          >
                            {copiedId === key ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                          <button
                            onClick={() => shareVerse(v.Verse, idx + 1)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition"
                            title="Share verse"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Chapter Navigation */}
              <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                <button
                  onClick={handlePrevChapter}
                  disabled={bookIndex === 0 && chapterIndex === 0}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-sm font-medium text-slate-700 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous Chapter</span>
                </button>
                <button
                  onClick={handleNextChapter}
                  disabled={bookIndex === 65 && chapterIndex + 1 === totalChapters}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4E89] hover:bg-[#163C6B] disabled:opacity-40 text-sm font-medium text-white transition"
                >
                  <span>Next Chapter</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Attribution */}
            <p className="text-center text-xs text-slate-400 mt-6">
              Tamil Bible text sourced from godlytalias/Bible-Database (GPL-3.0).
            </p>
          </>
        )}
      </div>
    </div>
  );
}
