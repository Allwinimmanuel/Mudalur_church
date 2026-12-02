import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';

interface Announcement {
  id: number;
  title: string;
  content?: string;
  createdAt?: string;
}

export default function AnnouncementsScreen() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ announcements?: Announcement[] } | Announcement[]>('/api/announcements')
      .then((res) => setItems(Array.isArray(res) ? res : res.announcements || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <ActivityIndicator style={{ flex: 1 }} size="large" color={COLORS.navy} />;

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(i) => String(i.id)}
      ListEmptyComponent={<Text style={styles.empty}>No announcements published yet.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.title}>{item.title}</Text>
          {item.createdAt && (
            <Text style={styles.date}>{new Date(item.createdAt).toLocaleDateString('en-IN')}</Text>
          )}
          {item.content ? <Text style={styles.body}>{item.content}</Text> : null}
        </View>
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
