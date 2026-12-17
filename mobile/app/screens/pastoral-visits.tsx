import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

interface VisitItem {
  id: number;
  purpose: string;
  visitDate: string;
  visitTime?: string | null;
  assignedTo: string;
  notes?: string | null;
  status: string;
}

export default function PastoralVisitsScreen() {
  const { activeChurch } = useChurch();
  const [visits, setVisits] = useState<VisitItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadVisits = useCallback(async () => {
    if (!activeChurch?.id) {
      setVisits([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiFetch<VisitItem[]>('/api/pastoral/my-visits');
      setVisits(Array.isArray(res) ? res : []);
    } catch {
      setVisits([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  if (loading) {
    return (
      <View style={styles.content}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadVisits(); }} />}
    >
      <Text style={styles.heading}>Pastoral Home Visits ({visits.length})</Text>
      {visits.length === 0 ? (
        <EmptyState icon="home-outline" title="No Pastoral Visits" subtitle="Scheduled pastoral visits for you or your family will appear here." />
      ) : (
        visits.map((v) => (
          <AppCard key={v.id} style={styles.card}>
            <Text style={styles.title}>{v.purpose || 'Pastoral Home Visit'}</Text>
            <Text style={styles.meta}>
              Date: {new Date(v.visitDate).toLocaleDateString('en-GB')}{v.visitTime ? ` • Time: ${(() => {
                const m = /^(\d{1,2}):(\d{2})$/.exec(v.visitTime.trim());
                if (!m) return v.visitTime;
                let h = Number(m[1]);
                const ap = h >= 12 ? 'PM' : 'AM';
                h = h % 12 || 12;
                return `${h}:${m[2]} ${ap}`;
              })()}` : ''}
            </Text>
            <Text style={styles.meta}>Pastor/Elder: {v.assignedTo || 'Parish Pastor'}</Text>
            <Text style={styles.status}>Status: {v.status}</Text>
            {v.notes ? <Text style={styles.notes}>Notes: {v.notes}</Text> : null}
            {v.status === 'SCHEDULED' ? (
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={async () => {
                  try {
                    await apiFetch(`/api/pastoral/visits/${v.id}/member-confirm`, { method: 'POST' });
                    setVisits((prev) => prev.map((x) => (x.id === v.id ? { ...x, status: 'COMPLETED' } : x)));
                  } catch {}
                }}
              >
                <Text style={styles.confirmText}>✓ Visited &amp; Prayed</Text>
              </TouchableOpacity>
            ) : null}
          </AppCard>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12 },
  heading: { fontSize: 18, fontWeight: '700', color: COLORS.navy },
  card: { padding: 14, gap: 6 },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  meta: { fontSize: 13, color: '#475569' },
  status: { fontSize: 12, fontWeight: '700', color: COLORS.gold },
  notes: { fontSize: 13, color: '#334155', marginTop: 2 },
  confirmBtn: { backgroundColor: '#15803D', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, alignSelf: 'flex-start', marginTop: 6 },
  confirmText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
