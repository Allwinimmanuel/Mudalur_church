import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { WEB_BASE_URL } from '../../src/api/client';

interface SongItem {
  number?: number | string;
  title: string;
  lyrics?: string;
  tamilTitle?: string;
}

export default function SongsScreen() {
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [query, setQuery] = useState('');
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${WEB_BASE_URL}/data/songs/aaradhanai-geethangal-861.json`)
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : data.songs || [];
        setSongs(list);
      })
      .catch(() => setSongs([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return songs.slice(0, 60);
    return songs
      .filter(
        (s) =>
          String(s.number || '').includes(q) ||
          (s.title || '').toLowerCase().includes(q) ||
          (s.tamilTitle || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [songs, query]);

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search song number or title..."
          placeholderTextColor={COLORS.textMuted}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.navy} />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={filtered}
          keyExtractor={(_, idx) => String(idx)}
          renderItem={({ item, index }) => {
            const isOpen = expandedIdx === index;
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => setExpandedIdx(isOpen ? null : index)}
                activeOpacity={0.8}
              >
                <View style={styles.row}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.number ?? index + 1}</Text>
                  </View>
                  <Text style={styles.title} numberOfLines={isOpen ? undefined : 2}>
                    {item.tamilTitle || item.title}
                  </Text>
                </View>
                {isOpen && item.lyrics ? (
                  <Text style={styles.lyrics}>{item.lyrics}</Text>
                ) : null}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  searchWrap: { padding: 14, backgroundColor: COLORS.white, borderBottomWidth: 1, borderColor: COLORS.border },
  searchInput: {
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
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
  lyrics: { marginTop: 12, fontSize: 14, color: COLORS.text, lineHeight: 22 },
});
