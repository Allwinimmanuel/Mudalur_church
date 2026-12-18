import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  Modal,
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
  eventTime?: string;
  time?: string;
  location?: string;
  venue?: string;
  coordinator?: string;
  category?: string;
}

function formatTime12h(t?: string): string {
  if (!t) return '';
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return t;
  let h = Number(m[1]);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m[2]} ${ampm}`;
}

export default function EventsScreen() {
  const { activeChurch } = useChurch();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [filterTab, setFilterTab] = useState<'ALL' | 'EVENTS' | 'FESTIVALS'>('ALL');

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
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const list = [...evList, ...festList].filter((item) => {
        const dStr = item.eventDate || item.startDate;
        if (!dStr) return true;
        const d = new Date(dStr);
        return Number.isNaN(d.getTime()) || d >= startOfToday;
      });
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
    <>
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.list}
      data={events.filter((item) => {
        if (filterTab === 'FESTIVALS') return Boolean(item.name && !item.title);
        if (filterTab === 'EVENTS') return Boolean(item.title);
        return true;
      })}
      keyExtractor={(item, idx) => `${item.id}-${idx}`}
      ListHeaderComponent={
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          {(['ALL', 'EVENTS', 'FESTIVALS'] as const).map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setFilterTab(tab)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 20,
                backgroundColor: filterTab === tab ? COLORS.navy : '#E2E8F0',
              }}
            >
              <Text style={{ color: filterTab === tab ? '#FFFFFF' : COLORS.navy, fontWeight: '700', fontSize: 12 }}>
                {tab === 'ALL' ? 'All' : tab === 'EVENTS' ? 'Events' : 'Festivals'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      }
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
        <TouchableOpacity activeOpacity={0.85} onPress={() => setSelectedEvent(item)}>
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
                {(item.eventTime || item.time) ? ` • ${formatTime12h(item.eventTime || item.time)}` : ''}
                {(item.location || item.venue) ? ` • ${item.location || item.venue}` : ''}
              </Text>
            )}
            {item.coordinator ? (
              <Text style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 4 }}>
                Coordinator: {item.coordinator}
              </Text>
            ) : null}
            {item.description ? <Text style={styles.desc} numberOfLines={2}>{item.description}</Text> : null}
          </AppCard>
        </TouchableOpacity>
      )}
    />
    <Modal visible={Boolean(selectedEvent)} animationType="slide" transparent onRequestClose={() => setSelectedEvent(null)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 16 }}>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 18, gap: 8 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: COLORS.navy }}>
            {selectedEvent?.title || selectedEvent?.name}
          </Text>
          {selectedEvent?.category ? (
            <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.gold }}>{selectedEvent.category}</Text>
          ) : null}
          {(selectedEvent?.eventDate || selectedEvent?.startDate) ? (
            <Text style={{ fontSize: 13, color: COLORS.navy }}>
              Date: {new Date((selectedEvent.eventDate || selectedEvent.startDate)!).toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </Text>
          ) : null}
          {(selectedEvent?.eventTime || selectedEvent?.time) ? (
            <Text style={{ fontSize: 13, color: COLORS.navy }}>Time: {formatTime12h(selectedEvent.eventTime || selectedEvent.time)}</Text>
          ) : null}
          {(selectedEvent?.location || selectedEvent?.venue) ? (
            <Text style={{ fontSize: 13, color: COLORS.navy }}>Location: {selectedEvent.location || selectedEvent.venue}</Text>
          ) : null}
          {selectedEvent?.coordinator ? (
            <Text style={{ fontSize: 13, color: COLORS.navy }}>Coordinator: {selectedEvent.coordinator}</Text>
          ) : null}
          {selectedEvent?.description ? (
            <Text style={{ fontSize: 14, color: COLORS.text, marginTop: 4, lineHeight: 20 }}>
              {selectedEvent.description}
            </Text>
          ) : null}
          <TouchableOpacity
            style={{ backgroundColor: COLORS.navy, paddingVertical: 10, borderRadius: 8, alignItems: 'center', marginTop: 8 }}
            onPress={() => setSelectedEvent(null)}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
    </>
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
