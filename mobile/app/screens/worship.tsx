import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity, Linking } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

interface Schedule {
  id: number;
  title?: string;
  day?: string;
  time?: string;
  description?: string;
}

export default function WorshipScreen() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [upcomingStreams, setUpcomingStreams] = useState<Array<{ id: string; title: string; date: string; time?: string; youtubeUrl: string; isPublished?: boolean }>>([]);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [channelName, setChannelName] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      apiFetch<{ schedules?: Schedule[] } | Schedule[]>('/api/worship-schedules'),
      apiFetch<{ channelName?: string; youtubeUrl?: string; channelUrl?: string; upcomingStreams?: Array<{ id: string; title: string; date: string; time?: string; youtubeUrl: string; isPublished?: boolean }> }>('/api/live-config'),
    ])
      .then(([sRes, lRes]) => {
        if (sRes.status === 'fulfilled') {
          setSchedules(Array.isArray(sRes.value) ? sRes.value : sRes.value.schedules || []);
        }
        if (lRes.status === 'fulfilled') {
          setLiveUrl(lRes.value.youtubeUrl || lRes.value.channelUrl || null);
          setChannelName(lRes.value.channelName || '');
          setUpcomingStreams((lRes.value.upcomingStreams || []).filter((st) => st.isPublished !== false));
        }
      })
      .finally(() => setLoading(false));
  }, []);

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
      {liveUrl ? (
        <TouchableOpacity style={styles.liveCard} onPress={() => Linking.openURL(liveUrl)}>
          <Text style={styles.liveBadge}>YOUR OFFICIAL YOUTUBE CHANNEL LINK</Text>
          <Text style={styles.liveTitle}>{channelName || 'Church YouTube Channel'}</Text>
          <Text style={styles.liveSub}>{liveUrl}</Text>
        </TouchableOpacity>
      ) : null}

      {upcomingStreams.map((st) => (
        <TouchableOpacity key={st.id} activeOpacity={0.85} onPress={() => st.youtubeUrl && Linking.openURL(st.youtubeUrl)}>
          <AppCard style={{ marginBottom: 10 }}>
            <Text style={styles.title}>{st.title}</Text>
            <Text style={styles.meta}>
              {st.date}{st.time ? ` • ${st.time}` : ''} • Tap to watch on YouTube
            </Text>
          </AppCard>
        </TouchableOpacity>
      ))}
      {schedules.length === 0 && upcomingStreams.length === 0 ? (
        <EmptyState icon="time-outline" title="No Worship Schedules" subtitle="Weekly worship timings will appear here." />
      ) : (
        schedules.map((s) => (
          <AppCard key={s.id} style={{ marginBottom: 12 }}>
            <Text style={styles.title}>{s.title || s.day || 'Worship Service'}</Text>
            {s.time ? <Text style={styles.time}>{s.time}</Text> : null}
            {s.description ? <Text style={styles.desc}>{s.description}</Text> : null}
          </AppCard>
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
