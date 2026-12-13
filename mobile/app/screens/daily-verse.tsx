import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/theme/colors';
import { API_BASE_URL } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppButton, EmptyState, SkeletonCard } from '../../src/components/UI';

interface DailyVerseItem {
  id: number;
  verseDate: string;
  bookIndex: number;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  verseText: string;
}

export default function DailyVerseScreen() {
  const router = useRouter();
  const { activeChurch } = useChurch();
  const [today, setToday] = useState<DailyVerseItem | null>(null);
  const [history, setHistory] = useState<DailyVerseItem[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadDailyVerse = useCallback(() => {
    setLoading(true);
    setError(false);
    fetch(`${API_BASE_URL}/api/daily-verse/today`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        setToday(data.today || null);
        setHistory(Array.isArray(data.history) ? data.history : []);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadDailyVerse();
    AsyncStorage.getItem('csim_bible_bookmarks')
      .then((raw) => {
        if (raw) setBookmarks(JSON.parse(raw));
      })
      .catch(() => {});
  }, [loadDailyVerse]);

  const toggleBookmark = (item: DailyVerseItem) => {
    const key = `${item.bookIndex}:${item.chapter - 1}:${item.verse - 1}`;
    setBookmarks((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [key, ...prev];
      AsyncStorage.setItem('csim_bible_bookmarks', JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  if (loading) {
    return (
      <View style={{ padding: 16 }}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  if (error || !today) {
    return (
      <View style={styles.center}>
        <EmptyState
          icon="book-outline"
          title="Unable to Load Daily Verse"
          subtitle="Please check your internet connection and try again."
        />
        <View style={{ marginTop: 14, width: 160 }}>
          <AppButton title="Retry" onPress={loadDailyVerse} />
        </View>
      </View>
    );
  }

  const todayKey = `${today.bookIndex}:${today.chapter - 1}:${today.verse - 1}`;
  const isBookmarked = bookmarks.includes(todayKey);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <Text style={styles.churchLabel}>{activeChurch?.name || 'Church Connect'}</Text>
        <Text style={styles.title}>இன்றைய வேதாகம வசனம் 📖</Text>
        <Text style={styles.dateText}>{today.verseDate} · 5:00 AM IST</Text>
        <Text style={styles.verseText}>&ldquo;{today.verseText}&rdquo;</Text>
        <Text style={styles.refText}>— {today.reference}</Text>

        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => toggleBookmark(today)}>
            <Text style={styles.actionBtnText}>{isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnGold]}
            onPress={() => router.push('/screens/bible')}
          >
            <Text style={[styles.actionBtnText, { color: COLORS.navy }]}>Open Tamil Bible</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Previous Daily Verses</Text>
      {history
        .filter((h) => h.verseDate !== today.verseDate)
        .map((item) => (
          <View key={item.id} style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <Text style={styles.historyRef}>{item.reference}</Text>
              <Text style={styles.historyDate}>{item.verseDate}</Text>
            </View>
            <Text style={styles.historyText}>{item.verseText}</Text>
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  heroCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  churchLabel: { color: COLORS.gold, fontSize: 12, fontWeight: '700', marginBottom: 4 },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  dateText: { color: '#CBD5E1', fontSize: 12, marginTop: 2, marginBottom: 14 },
  verseText: { color: '#FFFFFF', fontSize: 16, lineHeight: 26, fontWeight: '500' },
  refText: { color: COLORS.gold, fontSize: 14, fontWeight: '700', marginTop: 10 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
  },
  actionBtnGold: { backgroundColor: COLORS.gold, borderColor: COLORS.gold },
  actionBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.navy, marginBottom: 10 },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  historyRef: { fontSize: 13, fontWeight: '700', color: COLORS.navy },
  historyDate: { fontSize: 11, color: '#64748B' },
  historyText: { fontSize: 13, color: '#334155', lineHeight: 20 },
});
