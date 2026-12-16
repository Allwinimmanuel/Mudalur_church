import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

interface NotifItem {
  id: number;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}

interface VisitItem {
  id: number;
  visitDate: string;
  assignedTo?: string | null;
  purpose?: string | null;
  status: string;
}

export default function NotificationsScreen() {
  const { activeChurch } = useChurch();
  const [items, setItems] = useState<NotifItem[]>([]);
  const [visits, setVisits] = useState<VisitItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [eventPref, setEventPref] = useState(true);

  const loadNotifications = useCallback(async (isCancelled?: () => boolean) => {
    const churchId = activeChurch?.id;
    if (!churchId) {
      if (!isCancelled?.()) {
        setItems([]);
        setUnreadCount(0);
        setLoading(false);
        setRefreshing(false);
      }
      return;
    }
    try {
      const [nRes, pRes, vRes] = await Promise.all([
        apiFetch<{ notifications?: NotifItem[]; unreadCount?: number }>('/api/notifications?limit=30'),
        apiFetch<{ preferences?: Array<{ category: string; enabled: boolean }> }>('/api/notifications/preferences'),
        apiFetch<VisitItem[]>('/api/pastoral/my-visits').catch(() => [] as VisitItem[]),
      ]);
      if (!isCancelled?.()) {
        setItems(nRes.notifications || []);
        setVisits(Array.isArray(vRes) ? vRes : []);
        setUnreadCount(nRes.unreadCount || 0);
        const ev = (pRes.preferences || []).find((p) => p.category === 'EVENT');
        if (ev) setEventPref(ev.enabled);
        setError('');
      }
    } catch (e: unknown) {
      if (!isCancelled?.()) {
        setItems([]);
        setError(e instanceof Error ? e.message : 'Failed to load notifications.');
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
    setItems([]);
    setError('');
    setLoading(true);
    loadNotifications(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadNotifications]);

  const markRead = async (id: number) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {}
  };

  const toggleEventPref = async (val: boolean) => {
    setEventPref(val);
    try {
      await apiFetch('/api/notifications/preferences', {
        method: 'PUT',
        body: JSON.stringify({ category: 'EVENT', enabled: val }),
      });
    } catch {}
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Notifications ({unreadCount} unread)</Text>
        <View style={styles.prefRow}>
          <Text style={styles.prefLabel}>Event Alerts</Text>
          <Switch value={eventPref} onValueChange={toggleEventPref} />
        </View>
      </View>

      {visits.length > 0 ? (
        <View style={{ paddingHorizontal: 14, paddingTop: 10, gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.navy }}>Pastoral Home Visits</Text>
          {visits.slice(0, 3).map((v) => (
            <AppCard key={v.id} style={{ gap: 6, padding: 12 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.navy }}>
                {v.purpose || 'Pastoral Home Visit'}
              </Text>
              <Text style={{ fontSize: 12, color: '#475569' }}>
                Date: {String(v.visitDate).slice(0, 10)}{v.visitTime ? ` • Time: ${v.visitTime}` : ''}
              </Text>
              <Text style={{ fontSize: 12, color: '#475569' }}>
                Pastor/Elder: {v.assignedTo || 'Parish Pastor'} · Status: {v.status}
              </Text>
              {v.notes ? <Text style={{ fontSize: 12, color: '#334155' }}>Notes: {v.notes}</Text> : null}
              {v.status === 'SCHEDULED' ? (
                <TouchableOpacity
                  style={{ backgroundColor: '#15803D', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, alignSelf: 'flex-start' }}
                  onPress={async () => {
                    try {
                      await apiFetch(`/api/pastoral/visits/${v.id}/member-confirm`, { method: 'POST' });
                      setVisits((prev) => prev.map((x) => (x.id === v.id ? { ...x, status: 'COMPLETED' } : x)));
                    } catch {}
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>✓ Visited &amp; Prayed</Text>
                </TouchableOpacity>
              ) : null}
            </AppCard>
          ))}
        </View>
      ) : null}

      {loading ? (
        <View style={styles.list}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.desc}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => { setLoading(true); loadNotifications(); }}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={items}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadNotifications(); }} />}
          ListEmptyComponent={<EmptyState title="No Notifications" subtitle="You are all caught up." />}
          renderItem={({ item }) => (
            <AppCard style={!item.isRead ? { ...styles.card, ...styles.unreadCard } : styles.card}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.meta}>{item.category} • {new Date(item.createdAt).toLocaleDateString()}</Text>
              <Text style={styles.desc}>{item.message}</Text>
              {!item.isRead && (
                <TouchableOpacity style={styles.readBtn} onPress={() => markRead(item.id)}>
                  <Text style={styles.readText}>Mark as Read</Text>
                </TouchableOpacity>
              )}
            </AppCard>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { padding: 14, backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  prefRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prefLabel: { fontSize: 12, color: COLORS.textMuted },
  list: { padding: 16, gap: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { padding: 14, gap: 4 },
  unreadCard: { borderLeftWidth: 4, borderLeftColor: COLORS.navy },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  meta: { fontSize: 11, color: COLORS.textMuted },
  desc: { fontSize: 13, color: COLORS.text },
  retryBtn: { marginTop: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: COLORS.navy, borderRadius: 10 },
  retryText: { color: COLORS.white, fontWeight: '600' },
  readBtn: { marginTop: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, backgroundColor: COLORS.navy, borderRadius: 6 },
  readText: { color: COLORS.white, fontSize: 11, fontWeight: '600' },
});
