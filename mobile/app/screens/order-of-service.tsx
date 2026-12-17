import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { EmptyState, SkeletonCard } from '../../src/components/UI';

interface OrderItem {
  id: number;
  sortOrder: number;
  itemType: string;
  title: string;
  assignedPerson?: string;
  bibleReference?: string;
  songInfo?: string;
}

interface OrderOfService {
  id: number;
  title: string;
  serviceDate: string;
  serviceTime?: string;
  worshipType?: string;
  items: OrderItem[];
}

export default function OrderOfServiceScreen() {
  const { activeChurch } = useChurch();
  const [orders, setOrders] = useState<OrderOfService[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setOrders([]);
    if (!activeChurch?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<{ orders: OrderOfService[] }>(`/api/order-of-service?churchId=${activeChurch.id}`)
      .then((res) => {
        if (!cancelled) setOrders(res.orders || []);
      })
      .catch(() => {
        if (!cancelled) setOrders([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeChurch?.id]);

  if (loading) {
    return (
      <View style={styles.content}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {orders.length === 0 ? (
        <EmptyState
          icon="list-outline"
          title="No Published Order of Service"
          subtitle="When your church administrator publishes the weekly Order of Service, it will appear here."
        />
      ) : (
        orders.map((order) => (
          <View key={order.id} style={styles.orderCard}>
            <Text style={styles.orderTitle}>{order.title}</Text>
            <Text style={styles.orderMeta}>
              {new Date(order.serviceDate).toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
              {order.serviceTime ? ` • ${order.serviceTime}` : ''}
            </Text>
            <View style={styles.timeline}>
              {order.items.map((item) => (
                <View key={item.id} style={styles.timelineRow}>
                  <View style={styles.dot} />
                  <View style={styles.itemBody}>
                    <Text style={styles.itemType}>{item.itemType}</Text>
                    <Text style={styles.itemTitle}>{item.title}</Text>
                    {item.assignedPerson ? (
                      <Text style={styles.itemMeta}>Led by: {item.assignedPerson}</Text>
                    ) : null}
                    {item.bibleReference ? (
                      <Text style={styles.itemMeta}>Scripture: {item.bibleReference}</Text>
                    ) : null}
                    {item.songInfo ? (
                      <View style={{ marginTop: 6, gap: 8, backgroundColor: '#F8FAFC', padding: 10, borderRadius: 8 }}>
                        {item.songInfo.split(/\n\s*\n/).map((stanza, sIdx) => (
                          <Text key={sIdx} style={{ fontSize: 13, color: COLORS.navy, lineHeight: 21 }}>
                            {stanza.trim()}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16 },
  emptyCard: { backgroundColor: COLORS.white, borderRadius: 18, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  emptySub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 6 },
  orderCard: { backgroundColor: COLORS.white, borderRadius: 20, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border },
  orderTitle: { fontSize: 18, fontWeight: '700', color: COLORS.navy },
  orderMeta: { fontSize: 12, color: COLORS.gold, fontWeight: '600', marginTop: 4, marginBottom: 14 },
  timeline: { borderLeftWidth: 2, borderColor: COLORS.gold, paddingLeft: 14, gap: 14 },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.navy, marginLeft: -20, marginTop: 5, marginRight: 10 },
  itemBody: { flex: 1 },
  itemType: { fontSize: 10, fontWeight: '700', color: COLORS.gold, letterSpacing: 0.8 },
  itemTitle: { fontSize: 15, fontWeight: '600', color: COLORS.navy, marginTop: 2 },
  itemMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
});
