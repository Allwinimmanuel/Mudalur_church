import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

interface Announcement {
  id: number;
  title: string;
  content?: string;
  category?: string;
  createdAt?: string;
}

const CATEGORIES = [
  { key: 'ALL', label: 'All' },
  { key: 'MARRIAGE', label: 'திருமணம்' },
  { key: 'DEATH', label: 'நித்திரை' },
  { key: 'SPECIAL', label: 'Special' },
];

export default function AnnouncementsScreen() {
  const { activeChurch } = useChurch();
  const [items, setItems] = useState<Announcement[]>([]);
  const [catFilter, setCatFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnnouncements = useCallback(async (isCancelled?: () => boolean) => {
    const churchId = activeChurch?.id;
    if (!churchId) {
      if (!isCancelled?.()) {
        setItems([]);
        setError('');
        setLoading(false);
      }
      return;
    }

    try {
      const res = await apiFetch<{ announcements?: Announcement[] } | Announcement[]>(
        `/api/tenant/announcements?churchId=${churchId}`
      );
      const list = Array.isArray(res) ? res : res.announcements || [];
      if (!isCancelled?.()) {
        setItems(list);
        setError('');
      }
    } catch (e: unknown) {
      if (!isCancelled?.()) {
        setItems([]);
        setError(e instanceof Error ? e.message : 'Failed to load announcements.');
      }
    } finally {
      if (!isCancelled?.()) {
        setLoading(false);
      }
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    let cancelled = false;
    setItems([]);
    setError('');
    setLoading(true);
    loadAnnouncements(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadAnnouncements]);

  if (loading) {
    return (
      <View style={styles.list}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 16 }]}>
        <Text style={styles.body}>{error}</Text>
        <TouchableOpacity
          style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: COLORS.navy, borderRadius: 10 }}
          onPress={() => {
            setLoading(true);
            setError('');
            loadAnnouncements();
          }}
        >
          <Text style={{ color: COLORS.white, fontWeight: '600' }}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const filtered = catFilter === 'ALL'
    ? items
    : items.filter((i) => (i.category || 'GENERAL').toUpperCase() === catFilter);

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.list}
      data={filtered}
      keyExtractor={(i) => String(i.id)}
      ListHeaderComponent={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c.key}
              onPress={() => setCatFilter(c.key)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: catFilter === c.key ? COLORS.gold : COLORS.border,
                backgroundColor: catFilter === c.key ? '#FDF8E7' : COLORS.white,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.navy }}>{c.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      }
      ListEmptyComponent={<EmptyState icon="megaphone-outline" title="No Announcements" subtitle="Published church notices will appear here." />}
      renderItem={({ item }) => {
        const cat = (item.category || '').toUpperCase();
        const heading =
          cat === 'MARRIAGE'
            ? '💍 கர்த்தரால் திருமணத்தில் இணைக்கப்பட்டவர்கள்'
            : cat === 'DEATH'
            ? '🕊️ கர்த்தருக்குள் நித்திரையடைந்தவர்கள்'
            : null;
        return (
          <AppCard style={{ marginBottom: 12 }}>
            {heading ? <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.gold, marginBottom: 4 }}>{heading}</Text> : null}
            <Text style={styles.title}>{item.title}</Text>
            {item.createdAt && (
              <Text style={styles.date}>{new Date(item.createdAt).toLocaleDateString('en-IN')}</Text>
            )}
            {item.content ? (() => {
              const photoMatch = /Photo:\s*(https?:\/\/\S+|\/uploads\/\S+)/i.exec(item.content);
              const photoUrl = photoMatch?.[1]
                ? (photoMatch[1].startsWith('http') ? photoMatch[1] : `https://mudalur-church.onrender.com${photoMatch[1]}`)
                : null;
              const cleanBody = item.content.replace(/\n?Photo:\s*\S+/gi, '').trim();
              return (
                <>
                  {cleanBody ? <Text style={styles.body}>{cleanBody}</Text> : null}
                  {photoUrl ? (
                    <Image
                      source={{ uri: photoUrl }}
                      style={{ width: '100%', height: 220, borderRadius: 10, marginTop: 10, backgroundColor: '#F1F5F9' }}
                      resizeMode="contain"
                    />
                  ) : null}
                </>
              );
            })() : null}
          </AppCard>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  list: { padding: 16 },
  card: { backgroundColor: COLORS.white, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  date: { fontSize: 12, color: COLORS.gold, fontWeight: '600', marginTop: 4 },
  body: { fontSize: 14, color: COLORS.text, marginTop: 8, lineHeight: 20 },
  empty: { textAlign: 'center', color: COLORS.textMuted, marginTop: 40 },
});
