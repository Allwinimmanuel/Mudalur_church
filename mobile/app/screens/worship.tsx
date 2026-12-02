import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity, Linking } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';

interface Schedule {
  id: number;
  title?: string;
  day?: string;
  time?: string;
  description?: string;
}

export default function WorshipScreen() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      apiFetch<{ schedules?: Schedule[] } | Schedule[]>('/api/worship-schedules'),
      apiFetch<{ youtubeUrl?: string; channelUrl?: string }>('/api/live-config'),
    ])
      .then(([sRes, lRes]) => {
        if (sRes.status === 'fulfilled') {
          setSchedules(Array.isArray(sRes.value) ? sRes.value : sRes.value.schedules || []);
        }
        if (lRes.status === 'fulfilled') {
          setLiveUrl(lRes.value.youtubeUrl || lRes.value.channelUrl || null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <ActivityIndicator style={{ flex: 1 }} size="large" color={COLORS.navy} />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {liveUrl ? (
        <TouchableOpacity style={styles.liveCard} onPress={() => Linking.openURL(liveUrl)}>
          <Text style={styles.liveBadge}>YOUTUBE LIVE</Text>
          <Text style={styles.liveTitle}>Watch Church Worship Live</Text>
          <Text style={styles.liveSub}>Tap to open YouTube stream</Text>
        </TouchableOpacity>
      ) : null}

      {schedules.length === 0 ? (
        <Text style={styles.empty}>Worship schedules will appear here.</Text>
      ) : (
        schedules.map((s) => (
          <View key={s.id} style={styles.card}>
            <Text style={styles.title}>{s.title || s.day || 'Worship Service'}</Text>
            {s.time ? <Text style={styles.time}>{s.time}</Text> : null}
            {s.description ? <Text style={styles.desc}>{s.description}</Text> : null}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16 },
  liveCard: { backgroundColor: COLORS.navy, borderRadius: 16, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: COLORS.gold },
  liveBadge: { color: COLORS.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  liveTitle: { color: COLORS.white, fontSize: 18, fontWeight: '700', marginTop: 4 },
  liveSub: { color: '#CBD5E1', fontSize: 13, marginTop: 2 },
  card: { backgroundColor: COLORS.white, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  time: { fontSize: 13, color: COLORS.gold, fontWeight: '600', marginTop: 4 },
  desc: { fontSize: 14, color: COLORS.text, marginTop: 6 },
  empty: { textAlign: 'center', color: COLORS.textMuted, marginTop: 30 },
});
