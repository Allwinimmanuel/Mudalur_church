import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { WEB_BASE_URL } from '../../src/api/client';

interface BibleBook {
  name: string;
  chapters: string[][];
}

export default function BibleScreen() {
  const [books, setBooks] = useState<BibleBook[]>([]);
  const [bookIdx, setBookIdx] = useState(0);
  const [chapIdx, setChapIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${WEB_BASE_URL}/data/bible/tamil-old.json`)
      .then((r) => r.json())
      .then((data) => setBooks(Array.isArray(data) ? data : data.books || []))
      .catch(() => setBooks([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <ActivityIndicator style={{ flex: 1 }} size="large" color={COLORS.navy} />;
  if (books.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>Unable to load Tamil Bible. Check your internet connection.</Text>
      </View>
    );
  }

  const currentBook = books[bookIdx];
  const verses = currentBook?.chapters?.[chapIdx] || [];

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bookBar}>
        {books.map((b, i) => (
          <TouchableOpacity
            key={b.name}
            style={[styles.chip, i === bookIdx && styles.chipActive]}
            onPress={() => {
              setBookIdx(i);
              setChapIdx(0);
            }}
          >
            <Text style={[styles.chipText, i === bookIdx && styles.chipTextActive]}>{b.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chapBar}>
        {(currentBook?.chapters || []).map((_, i) => (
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
          {currentBook?.name} — அதிகாரம் {chapIdx + 1}
        </Text>
        {verses.map((v, idx) => (
          <Text key={idx} style={styles.verse}>
            <Text style={styles.verseNum}>{idx + 1}. </Text>
            {v}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  empty: { color: COLORS.textMuted, textAlign: 'center' },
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
