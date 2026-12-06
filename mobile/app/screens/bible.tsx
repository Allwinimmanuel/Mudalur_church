import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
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

export default function BibleScreen() {
  const [books, setBooks] = useState<RawBook[]>([]);
  const [bookIdx, setBookIdx] = useState(0);
  const [chapIdx, setChapIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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

  const currentBook = books[bookIdx];
  const chapters = currentBook?.Chapter || [];
  const verses = chapters[chapIdx]?.Verse || [];
  const bookTitle = TAMIL_BOOK_NAMES[bookIdx] || `Book ${bookIdx + 1}`;

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bookBar}>
        {books.map((_, i) => (
          <TouchableOpacity
            key={i}
            style={[styles.chip, i === bookIdx && styles.chipActive]}
            onPress={() => {
              setBookIdx(i);
              setChapIdx(0);
            }}
          >
            <Text style={[styles.chipText, i === bookIdx && styles.chipTextActive]}>
              {TAMIL_BOOK_NAMES[i] || `Book ${i + 1}`}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chapBar}>
        {chapters.map((_, i) => (
          <TouchableOpacity
            key={i}
            style={[styles.chapChip, i === chapIdx && styles.chipActive]}
            onPress={() => setChapIdx(i)}
          >
            <Text style={[styles.chipText, i === chapIdx && styles.chipTextActive]}>{i + 1}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView style={styles.versesWrap} contentContainerStyle={{ padding: 16 }}>
        <Text style={styles.heading}>
          {bookTitle} — அதிகாரம் {chapIdx + 1}
        </Text>
        {verses.map((v, idx) => (
          <Text key={idx} style={styles.verse}>
            <Text style={styles.verseNum}>{idx + 1}. </Text>
            {v.Verse || ''}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  bookBar: { maxHeight: 50, backgroundColor: COLORS.white, paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderColor: COLORS.border },
  chapBar: { maxHeight: 46, backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#E2E8F0', marginRight: 8 },
  chapChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, backgroundColor: COLORS.white, marginRight: 6 },
  chipActive: { backgroundColor: COLORS.navy },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.navy },
  chipTextActive: { color: COLORS.gold },
  versesWrap: { flex: 1 },
  heading: { fontSize: 17, fontWeight: '700', color: COLORS.navy, marginBottom: 12 },
  verse: { fontSize: 15, color: COLORS.text, lineHeight: 24, marginBottom: 10 },
  verseNum: { fontWeight: '700', color: COLORS.navy },
});
