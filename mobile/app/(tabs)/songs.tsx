import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { EmptyState } from '../../src/components/UI';

interface SongItem {
  songNumber?: number | string;
  titleTamil?: string;
  titleRomanized?: string;
  lyrics?: string;
}

interface SongBookCategory {
  id: string;
  title: string;
  subtitle: string;
  songs: SongItem[];
  sourceNote?: string;
}

const aaradhanaiData = require('../../assets/data/aaradhanai-geethangal-861.json');
const perinbaData = require('../../assets/data/perinba-geetham.json');
const suviseshaData = require('../../assets/data/suvisesha-geethangal.json');
const aalayaData = require('../../assets/data/aalaya-pradhishtai-paadalgal.json');
const jebathottaData = require('../../assets/data/jebathotta-jeyageethangal.json');

const extractList = (data: any): SongItem[] =>
  Array.isArray(data) ? data : Array.isArray(data?.songs) ? data.songs : [];

const SONG_BOOKS: SongBookCategory[] = [
  {
    id: 'aaradhanai',
    title: 'ஆராதனை கீதங்கள்',
    subtitle: 'Aaradhanai Geethangal',
    songs: extractList(aaradhanaiData),
  },
  {
    id: 'jebathotta',
    title: 'ஜெபத்தோட்டா ஜெயகீதங்கள்',
    subtitle: 'Jebathotta Jeyageethangal',
    songs: extractList(jebathottaData),
  },
  {
    id: 'suvisesha',
    title: 'சுவிசேஷ கீதங்கள்',
    subtitle: 'Suvisesha Geethangal',
    songs: extractList(suviseshaData),
  },
  {
    id: 'perinba',
    title: 'பேரின்ப கீதம்',
    subtitle: 'Perinba Geetham',
    songs: extractList(perinbaData),
  },
  {
    id: 'aalaya-pradhishtai',
    title: 'ஆலய பிரதிஷ்டை பண்டிகை ஆராதனை பாடல்கள்',
    subtitle: 'Church Dedication Festival Songs',
    songs: extractList(aalayaData),
  },
];

export default function SongsScreen() {
  const [selectedBook, setSelectedBook] = useState<SongBookCategory | null>(null);
  const [selectedSongIdx, setSelectedSongIdx] = useState<number | null>(null);
  const [query, setQuery] = useState('');

  const filteredSongs = useMemo(() => {
    if (!selectedBook) return [];
    const q = query.trim().toLowerCase();
    if (!q) return selectedBook.songs;
    return selectedBook.songs.filter(
      (s) =>
        String(s.songNumber || '').toLowerCase().includes(q) ||
        (s.titleTamil || '').toLowerCase().includes(q) ||
        (s.titleRomanized || '').toLowerCase().includes(q)
    );
  }, [selectedBook, query]);

  // 3. Full Song Lyrics Screen
  if (selectedBook && selectedSongIdx !== null) {
    const song = selectedBook.songs[selectedSongIdx];
    const hasPrev = selectedSongIdx > 0;
    const hasNext = selectedSongIdx < selectedBook.songs.length - 1;

    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => setSelectedSongIdx(null)}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.gold} />
            <Text style={styles.backText}>{selectedBook.title}</Text>
          </TouchableOpacity>
          <View style={styles.headerTitleRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{song?.songNumber ?? selectedSongIdx + 1}</Text>
            </View>
            <Text style={styles.headerTitle} numberOfLines={2}>
              {song?.titleTamil || song?.titleRomanized || `பாடல் ${selectedSongIdx + 1}`}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.lyricsContainer}>
          <View style={styles.lyricsCard}>
            <Text style={styles.lyricsText}>
              {song?.lyrics || 'Lyrics not available.'}
            </Text>
          </View>
        </ScrollView>

        <View style={styles.navBar}>
          <TouchableOpacity
            style={[styles.navBtn, !hasPrev && styles.navBtnDisabled]}
            disabled={!hasPrev}
            onPress={() => hasPrev && setSelectedSongIdx(selectedSongIdx - 1)}
          >
            <Ionicons name="chevron-back" size={18} color={hasPrev ? COLORS.gold : COLORS.textMuted} />
            <Text style={[styles.navBtnText, !hasPrev && styles.navBtnTextDisabled]}>Previous</Text>
          </TouchableOpacity>

          <Text style={styles.navCounter}>
            {selectedSongIdx + 1} / {selectedBook.songs.length}
          </Text>

          <TouchableOpacity
            style={[styles.navBtn, !hasNext && styles.navBtnDisabled]}
            disabled={!hasNext}
            onPress={() => hasNext && setSelectedSongIdx(selectedSongIdx + 1)}
          >
            <Text style={[styles.navBtnText, !hasNext && styles.navBtnTextDisabled]}>Next</Text>
            <Ionicons name="chevron-forward" size={18} color={hasNext ? COLORS.gold : COLORS.textMuted} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // 2. Category Song List Screen
  if (selectedBook) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              setSelectedBook(null);
              setQuery('');
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.gold} />
            <Text style={styles.backText}>Song Books</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{selectedBook.title}</Text>
          <Text style={styles.headerSubtitle}>{selectedBook.songs.length} Songs</Text>
        </View>

        <View style={styles.searchWrap}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search song number or Tamil title..."
            placeholderTextColor={COLORS.textMuted}
            value={query}
            onChangeText={setQuery}
          />
        </View>

        <FlatList
          contentContainerStyle={styles.list}
          data={filteredSongs}
          keyExtractor={(item, idx) => `${selectedBook.id}-${item.songNumber ?? idx}-${idx}`}
          ListEmptyComponent={
            <EmptyState
              icon="musical-notes-outline"
              title="No Songs Found"
              subtitle={selectedBook.sourceNote || 'Try searching by song number or title.'}
            />
          }
          renderItem={({ item, index }) => {
            const actualIndex = selectedBook.songs.indexOf(item);
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => setSelectedSongIdx(actualIndex >= 0 ? actualIndex : index)}
                activeOpacity={0.8}
              >
                <View style={styles.row}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.songNumber ?? index + 1}</Text>
                  </View>
                  <Text style={styles.title} numberOfLines={2}>
                    {item.titleTamil || item.titleRomanized || `Song ${index + 1}`}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    );
  }

  // 1. Song Books Category Screen
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Song Books</Text>
        <Text style={styles.headerSubtitle}>Select a Tamil Song Book</Text>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {SONG_BOOKS.map((book, idx) => (
          <TouchableOpacity
            key={book.id}
            style={styles.card}
            onPress={() => {
              setSelectedBook(book);
              setSelectedSongIdx(null);
              setQuery('');
            }}
            activeOpacity={0.8}
          >
            <View style={styles.row}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{idx + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{book.title}</Text>
                <Text style={styles.bookSubtitle}>
                  {book.subtitle} • {book.songs.length} Songs
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  backText: {
    color: COLORS.gold,
    fontSize: 13,
    fontWeight: '600',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '700',
    flexShrink: 1,
  },
  headerSubtitle: {
    color: COLORS.gold,
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  searchWrap: {
    padding: 14,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: {
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
  },
  list: { padding: 14 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    backgroundColor: COLORS.navy,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    minWidth: 42,
    alignItems: 'center',
  },
  badgeText: { color: COLORS.gold, fontWeight: '700', fontSize: 13 },
  title: { flex: 1, fontSize: 15, fontWeight: '600', color: COLORS.navy },
  bookSubtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  lyricsContainer: { padding: 16, paddingBottom: 24 },
  lyricsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  lyricsText: {
    fontSize: 16,
    color: COLORS.text,
    lineHeight: 26,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.navy,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  navBtnDisabled: { opacity: 0.45 },
  navBtnText: { color: COLORS.gold, fontSize: 14, fontWeight: '600' },
  navBtnTextDisabled: { color: COLORS.textMuted },
  navCounter: { color: COLORS.white, fontSize: 13, fontWeight: '600' },
});
