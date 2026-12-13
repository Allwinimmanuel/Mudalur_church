import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

interface EventItem {
  id: number;
  title?: string;
  name?: string;
  description?: string;
  eventDate?: string;
  startDate?: string;
  location?: string;
}

export default function EventsScreen() {
  const { activeChurch } = useChurch();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadEvents = useCallback(async (isCancelled?: () => boolean) => {
    const churchId = activeChurch?.id;
    if (!churchId) {
      if (!isCancelled?.()) {
        setEvents([]);
        setError('');
        setLoading(false);
        setRefreshing(false);
      }
      return;
    }

    try {
      const [evRes, festRes] = await Promise.allSettled([
        apiFetch<{ events?: EventItem[] } | EventItem[]>(`/api/tenant/events?churchId=${churchId}`),
        apiFetch<{ festivals?: EventItem[] } | EventItem[]>(`/api/festivals?churchId=${churchId}`),
      ]);
      const evList =
        evRes.status === 'fulfilled'
          ? Array.isArray(evRes.value)
            ? evRes.value
            : evRes.value.events || []
          : [];
      const festList =
        festRes.status === 'fulfilled'
          ? Array.isArray(festRes.value)
            ? festRes.value
            : festRes.value.festivals || []
          : [];
      const list = [...evList, ...festList];
      if (!isCancelled?.()) {
        setEvents(list);
        setError('');
      }
    } catch (e: unknown) {
      if (!isCancelled?.()) {
        setEvents([]);
        setError(e instanceof Error ? e.message : 'Failed to load events.');
      }
    } finally {
      if (!isCancelled?.()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    let cancelled = false;
    setEvents([]);
    setError('');
    setLoading(true);
    loadEvents(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadEvents]);

  if (loading) {
    return (
      <View style={styles.list}>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.desc}>{error}</Text>
        <TouchableOpacity
          style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: COLORS.navy, borderRadius: 10 }}
          onPress={() => {
            setLoading(true);
            setError('');
            loadEvents();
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
      data={events}
      keyExtractor={(item) => String(item.id)}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadEvents();
          }}
        />
      }
      ListEmptyComponent={
        <EmptyState icon="calendar-outline" title="No Upcoming Events" subtitle="Church events and festivals will appear here." />
      }
      renderItem={({ item }) => (
        <AppCard style={{ marginBottom: 12 }}>
          <Text style={styles.title}>{item.title || item.name}</Text>
          {(item.eventDate || item.startDate) && (
            <Text style={styles.meta}>
              {new Date((item.eventDate || item.startDate)!).toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
              {item.location ? ` • ${item.location}` : ''}
            </Text>
          )}
          {item.description ? <Text style={styles.desc}>{item.description}</Text> : null}
        </AppCard>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  list: { padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  meta: { fontSize: 12, color: COLORS.gold, fontWeight: '600', marginTop: 4 },
  desc: { fontSize: 14, color: COLORS.text, marginTop: 8, lineHeight: 20 },
  emptyText: { textAlign: 'center', color: COLORS.textMuted, marginTop: 40, fontSize: 14 },
});
