import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

interface Announcement {
  id: number;
  title: string;
  content?: string;
  createdAt?: string;
}

export default function AnnouncementsScreen() {
  const { activeChurch } = useChurch();
  const [items, setItems] = useState<Announcement[]>([]);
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

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(i) => String(i.id)}
      ListEmptyComponent={<EmptyState icon="megaphone-outline" title="No Announcements" subtitle="Published church notices will appear here." />}
      renderItem={({ item }) => (
        <AppCard style={{ marginBottom: 12 }}>
          <Text style={styles.title}>{item.title}</Text>
          {item.createdAt && (
            <Text style={styles.date}>{new Date(item.createdAt).toLocaleDateString('en-IN')}</Text>
          )}
          {item.content ? <Text style={styles.body}>{item.content}</Text> : null}
        </AppCard>
      )}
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
