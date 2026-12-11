import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../../src/theme/colors';
import { WEB_BASE_URL } from '../../src/api/client';
import { AppButton, EmptyState, SkeletonCard } from '../../src/components/UI';

const TAMIL_BOOK_NAMES = [
  'ஆதியாகமம்', 'யாத்திராகமம்', 'லேவியராகமம்', 'எண்ணாகமம்', 'உபாகமம்',
  'யோசுவா', 'நியாயாதிபதிகள்', 'ரூத்', '1 சாமுவேல்', '2 சாமுவேல்',
  '1 இராஜாக்கள்', '2 இராஜாக்கள்', '1 நாளாகமம்', '2 நாளாகமம்', 'எஸ்றா',
  'நெகேமியா', 'எஸ்தர்', 'யோபு', 'சங்கீதம்', 'நீதிமொழிகள்',
  'பிரசங்கி', 'உன்னதப்பாட்டு', 'ஏசாயா', 'எரேமியா', 'புலம்பல்',
  'எசேக்கியேல்', 'தானியேல்', 'ஓசியா', 'யோவேல்', 'ஆமோஸ்',
  'ஒபதியா', 'யோனா', 'மீகா', 'நாகூம்', 'ஆபகூக்',
  'செப்பனியா', 'ஆகாய்', 'சகரியா', 'மல்கியா',
  'மத்தேயு', 'மாற்கு', 'லுக்கா', 'யோவான்', 'அப்போஸ்தலர்',
  'ரோமர்', '1 கொரிந்தியர்', '2 கொரிந்தியர்', 'கலாத்தியர்', 'எபேசியர்',
  'பிலிப்பியர்', 'கொலோசெயர்', '1 தெசலோனிக்கேயர்', '2 தெசலோனிக்கேயர்',
  '1 தீமோத்தேயு', '2 தீமோத்தேயு', 'தீத்து', 'பிலேமோன்', 'எபிரெயர்',
  'யாக்கோபு', '1 பேதுரு', '2 பேதுரு', '1 யோவான்', '2 யோவான்', '3 யோவான்',
  'யூதா', 'வெளிப்படுத்தல்',
];

interface RawVerse {
  Verse?: string;
}

interface RawChapter {
  Verse?: RawVerse[];
}

interface RawBook {
  Chapter?: RawChapter[];
}

type Testament = 'OT' | 'NT';
type ViewMode = 'books' | 'chapters' | 'verses';

export default function BibleScreen() {
  const [books, setBooks] = useState<RawBook[]>([]);
  const [testament, setTestament] = useState<Testament>('OT');
  const [viewMode, setViewMode] = useState<ViewMode>('books');
  const [bookIdx, setBookIdx] = useState(0);
  const [chapIdx, setChapIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedBooks, setSelectedBooks] = useState<number[]>([]);
  const [selectedChapters, setSelectedChapters] = useState<number[]>([]);

  const [fontSize, setFontSize] = useState(15);
  const [searchQuery, setSearchQuery] = useState('');
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [showBookmarks, setShowBookmarks] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('csim_bible_bookmarks')
      .then((raw) => {
        if (raw) setBookmarks(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  const toggleBookmark = useCallback((key: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [key, ...prev];
      AsyncStorage.setItem('csim_bible_bookmarks', JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return [];
    const results: Array<{ bIdx: number; cIdx: number; vIdx: number; text: string }> = [];
    for (let bIdx = 0; bIdx < books.length; bIdx++) {
      const chaps = books[bIdx]?.Chapter || [];
      for (let cIdx = 0; cIdx < chaps.length; cIdx++) {
        const vs = chaps[cIdx]?.Verse || [];
        for (let vIdx = 0; vIdx < vs.length; vIdx++) {
          const text = vs[vIdx]?.Verse || '';
          if (text.includes(q)) {
            results.push({ bIdx, cIdx, vIdx, text });
            if (results.length >= 40) return results;
          }
        }
      }
    }
    return results;
  }, [books, searchQuery]);

  const loadBible = useCallback(() => {
    setLoading(true);
    setError(false);
    fetch(`${WEB_BASE_URL}/data/bible/tamil-old.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        const list = Array.isArray(data) ? data : data.Book || data.books || [];
        setBooks(list);
      })
      .catch(() => {
        setBooks([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadBible();
  }, [loadBible]);

  if (loading) {
    return (
      <View style={{ padding: 16 }}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  if (error || books.length === 0) {
    return (
      <View style={styles.center}>
        <EmptyState
          icon="book-outline"
          title="Unable to Load Tamil Bible"
          subtitle="Please check your internet connection and try again."
        />
        <View style={{ marginTop: 14, width: 160 }}>
          <AppButton title="Retry" onPress={loadBible} />
        </View>
      </View>
    );
  }

  const startIdx = testament === 'OT' ? 0 : 39;
  const endIdx = testament === 'OT' ? Math.min(39, books.length) : Math.min(66, books.length);
  const testamentBooks = books.slice(startIdx, endIdx);

  const currentBook = books[bookIdx];
  const chapters = currentBook?.Chapter || [];
  const currentChapter = chapters[chapIdx];
  const verses = currentChapter?.Verse || [];

  const toggleBookSelection = (globalIdx: number) => {
    setSelectedBooks((prev) =>
      prev.includes(globalIdx) ? prev.filter((i) => i !== globalIdx) : [...prev, globalIdx]
    );
  };

  const toggleChapterSelection = (cIdx: number) => {
    setSelectedChapters((prev) =>
      prev.includes(cIdx) ? prev.filter((i) => i !== cIdx) : [...prev, cIdx]
    );
  };

  if (viewMode === 'books') {
    return (
      <View style={styles.screen}>
        <View style={styles.searchBarRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="வசனம் தேடுங்கள் (Search verses)..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          <TouchableOpacity
            style={[styles.bookmarkFilterBtn, showBookmarks && styles.bookmarkFilterBtnActive]}
            onPress={() => setShowBookmarks((p) => !p)}
          >
            <Text style={[styles.bookmarkFilterText, showBookmarks && { color: '#FFFFFF' }]}>
              ★ ({bookmarks.length})
            </Text>
          </TouchableOpacity>
        </View>

        {searchQuery.trim().length >= 2 ? (
          <ScrollView style={styles.whiteList}>
            {searchResults.length === 0 ? (
              <Text style={styles.emptySearchText}>No matching verses found.</Text>
            ) : (
              searchResults.map((r, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.searchResultRow}
                  onPress={() => {
                    setBookIdx(r.bIdx);
                    setChapIdx(r.cIdx);
                    setSearchQuery('');
                    setViewMode('verses');
                  }}
                >
                  <Text style={styles.searchResultRef}>
                    {TAMIL_BOOK_NAMES[r.bIdx]} {r.cIdx + 1}:{r.vIdx + 1}
                  </Text>
                  <Text style={styles.searchResultText} numberOfLines={2}>
                    {r.text}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        ) : showBookmarks ? (
          <ScrollView style={styles.whiteList}>
            {bookmarks.length === 0 ? (
              <Text style={styles.emptySearchText}>No bookmarked verses yet. Tap any verse while reading to bookmark it.</Text>
            ) : (
              bookmarks.map((key) => {
                const [bStr, cStr, vStr] = key.split(':');
                const bIdx = Number(bStr);
                const cIdx = Number(cStr);
                const vIdx = Number(vStr);
                const vText = books[bIdx]?.Chapter?.[cIdx]?.Verse?.[vIdx]?.Verse || '';
                return (
                  <TouchableOpacity
                    key={key}
                    style={styles.searchResultRow}
                    onPress={() => {
                      setBookIdx(bIdx);
                      setChapIdx(cIdx);
                      setShowBookmarks(false);
                      setViewMode('verses');
                    }}
                  >
                    <Text style={styles.searchResultRef}>
                      ★ {TAMIL_BOOK_NAMES[bIdx]} {cIdx + 1}:{vIdx + 1}
                    </Text>
                    <Text style={styles.searchResultText} numberOfLines={2}>
                      {vText}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        ) : (
          <>
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, testament === 'OT' && styles.tabBtnActive]}
            onPress={() => {
              setTestament('OT');
              setSelectedBooks([]);
            }}
          >
            <Text style={[styles.tabText, testament === 'OT' && styles.tabTextActive]}>
              பழைய ஏற்பாடு (39)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, testament === 'NT' && styles.tabBtnActive]}
            onPress={() => {
              setTestament('NT');
              setSelectedBooks([]);
            }}
          >
            <Text style={[styles.tabText, testament === 'NT' && styles.tabTextActive]}>
              புதிய ஏற்பாடு (27)
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.toolbar}>
          <Text style={styles.toolbarTitle}>
            {testament === 'OT' ? 'Old Testament Books' : 'New Testament Books'}
            {selectionMode && selectedBooks.length > 0 ? ` · ${selectedBooks.length} selected` : ''}
          </Text>
          <View style={styles.toolbarActions}>
            {selectionMode && (
              <>
                <TouchableOpacity
                  onPress={() =>
                    setSelectedBooks(testamentBooks.map((_, i) => startIdx + i))
                  }
                >
                  <Text style={styles.toolbarLink}>Select All</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSelectedBooks([])}>
                  <Text style={styles.toolbarLink}>Clear</Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity
              onPress={() => {
                setSelectionMode((prev) => !prev);
                setSelectedBooks([]);
              }}
            >
              <Text style={styles.toolbarLink}>{selectionMode ? 'Done' : 'Select'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView style={styles.whiteList}>
          {testamentBooks.map((b, localIdx) => {
            const globalIdx = startIdx + localIdx;
            const chapCount = b.Chapter?.length || 0;
            const isChecked = selectedBooks.includes(globalIdx);
            return (
              <TouchableOpacity
                key={globalIdx}
                style={styles.bookRow}
                onPress={() => {
                  if (selectionMode) {
                    toggleBookSelection(globalIdx);
                  } else {
                    setBookIdx(globalIdx);
                    setChapIdx(0);
                    setSelectedChapters([]);
                    setViewMode('chapters');
                  }
                }}
              >
                <View style={styles.bookRowLeft}>
                  {selectionMode && (
                    <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
                      {isChecked && <Text style={styles.checkmark}>✓</Text>}
                    </View>
                  )}
                  <Text style={styles.bookSerial}>{localIdx + 1}.</Text>
                  <Text style={styles.bookName}>{TAMIL_BOOK_NAMES[globalIdx] || `Book ${globalIdx + 1}`}</Text>
                </View>
                <View style={styles.bookRowRight}>
                  <Text style={styles.chapterCount}>{chapCount} Chapters</Text>
                  <Text style={styles.arrow}>›</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
          </>
        )}
      </View>
    );
  }

  if (viewMode === 'chapters') {
    return (
      <View style={styles.screen}>
        <View style={styles.subHeader}>
          <TouchableOpacity onPress={() => setViewMode('books')}>
            <Text style={styles.backLink}>‹ Books</Text>
          </TouchableOpacity>
          <Text style={styles.subHeaderTitle}>
            {TAMIL_BOOK_NAMES[bookIdx]} — {chapters.length} Chapters
          </Text>
          <TouchableOpacity
            onPress={() => {
              setSelectionMode((prev) => !prev);
              setSelectedChapters([]);
            }}
          >
            <Text style={styles.toolbarLink}>{selectionMode ? 'Done' : 'Select'}</Text>
          </TouchableOpacity>
        </View>

        {selectionMode && (
          <View style={styles.toolbar}>
            <Text style={styles.toolbarTitle}>{selectedChapters.length} chapters selected</Text>
            <View style={styles.toolbarActions}>
              <TouchableOpacity onPress={() => setSelectedChapters(chapters.map((_, i) => i))}>
                <Text style={styles.toolbarLink}>Select All</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setSelectedChapters([])}>
                <Text style={styles.toolbarLink}>Clear</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <ScrollView contentContainerStyle={styles.gridWrap}>
          {chapters.map((_, i) => {
            const isSelected = selectionMode ? selectedChapters.includes(i) : chapIdx === i;
            return (
              <TouchableOpacity
                key={i}
                style={[styles.chapterCell, isSelected && styles.chapterCellSelected]}
                onPress={() => {
                  if (selectionMode) {
                    toggleChapterSelection(i);
                  } else {
                    setChapIdx(i);
                    setViewMode('verses');
                  }
                }}
              >
                <Text style={[styles.chapterCellText, isSelected && styles.chapterCellTextSelected]}>
                  {i + 1}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.subHeader}>
        <TouchableOpacity onPress={() => setViewMode('chapters')}>
          <Text style={styles.backLink}>‹ Chapters</Text>
        </TouchableOpacity>
        <Text style={styles.subHeaderTitle}>
          {TAMIL_BOOK_NAMES[bookIdx]} — அதிகாரம் {chapIdx + 1}
        </Text>
        <View style={styles.fontControls}>
          <TouchableOpacity onPress={() => setFontSize((f) => Math.max(12, f - 2))} style={styles.fontBtn}>
            <Text style={styles.fontBtnText}>A-</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setFontSize((f) => Math.min(24, f + 2))} style={styles.fontBtn}>
            <Text style={styles.fontBtnText}>A+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.versesCard}>
        {verses.map((v, idx) => {
          const bKey = `${bookIdx}:${chapIdx}:${idx}`;
          const isBookmarked = bookmarks.includes(bKey);
          return (
            <TouchableOpacity key={idx} style={styles.verseRow} onPress={() => toggleBookmark(bKey)}>
              <Text style={styles.verseNum}>{isBookmarked ? '★' : idx + 1}</Text>
              <Text style={[styles.verseText, { fontSize, lineHeight: Math.round(fontSize * 1.6) }]}>{v.Verse || ''}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.navRow}>
        <TouchableOpacity
          disabled={chapIdx === 0}
          style={[styles.navBtn, chapIdx === 0 && styles.navBtnDisabled]}
          onPress={() => setChapIdx((c) => Math.max(0, c - 1))}
        >
          <Text style={styles.navBtnText}>‹ Previous</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={chapIdx >= chapters.length - 1}
          style={[styles.navBtn, chapIdx >= chapters.length - 1 && styles.navBtnDisabled]}
          onPress={() => setChapIdx((c) => Math.min(chapters.length - 1, c + 1))}
        >
          <Text style={styles.navBtnText}>Next ›</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    padding: 4,
    margin: 12,
    borderRadius: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.navy,
  },
  tabText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  toolbarTitle: { fontSize: 12, fontWeight: '600', color: '#475569' },
  toolbarActions: { flexDirection: 'row', gap: 14 },
  toolbarLink: { fontSize: 12, fontWeight: '700', color: COLORS.navy },
  whiteList: { flex: 1, backgroundColor: '#FFFFFF' },
  bookRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  bookRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  bookSerial: { fontSize: 13, fontWeight: '700', color: '#64748B', width: 26 },
  bookName: { fontSize: 15, fontWeight: '600', color: COLORS.navy },
  bookRowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chapterCount: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  arrow: { fontSize: 18, color: '#94A3B8', fontWeight: '600' },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  checkmark: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  subHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  backLink: { fontSize: 13, fontWeight: '700', color: COLORS.navy },
  subHeaderTitle: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 8,
  },
  chapterCell: {
    width: '12.5%',
    aspectRatio: 1,
    borderRadius: 8,
    backgroundColor: '#EBF4FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterCellSelected: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  chapterCellText: { fontSize: 14, fontWeight: '700', color: '#1E3A8A' },
  chapterCellTextSelected: { color: '#FFFFFF' },
  versesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 12,
    gap: 10,
  },
  verseRow: { flexDirection: 'row', gap: 10 },
  verseNum: { fontSize: 12, fontWeight: '800', color: COLORS.gold, width: 24 },
  verseText: { flex: 1, fontSize: 15, lineHeight: 24, color: COLORS.navy },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, gap: 12 },
  navBtn: {
    flex: 1,
    backgroundColor: COLORS.navy,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  navBtnDisabled: { opacity: 0.4 },
  navBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  searchBarRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 10, alignItems: 'center' },
  searchInput: { flex: 1, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, color: '#0F172A', backgroundColor: '#FFFFFF' },
  bookmarkFilterBtn: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC' },
  bookmarkFilterBtnActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  bookmarkFilterText: { fontSize: 12, fontWeight: '700', color: COLORS.navy },
  searchResultRow: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', backgroundColor: '#FFFFFF' },
  searchResultRef: { fontSize: 12, fontWeight: '700', color: COLORS.navy, marginBottom: 3 },
  searchResultText: { fontSize: 13, color: '#334155', lineHeight: 19 },
  emptySearchText: { padding: 24, textAlign: 'center', color: '#64748B', fontSize: 13 },
  fontControls: { flexDirection: 'row', gap: 6 },
  fontBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' },
  fontBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.navy },
});
