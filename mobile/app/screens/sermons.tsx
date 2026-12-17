import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, Linking, RefreshControl } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppButton, AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

interface LiveConfig {
  isLive?: boolean;
  liveUrl?: string;
  channelUrl?: string;
  title?: string;
}

interface MediaItem {
  id: number;
  title: string;
  speaker?: string;
  mediaType?: string;
  mediaUrl?: string;
  createdAt?: string;
}

export default function SermonsScreen() {
  const { activeChurch } = useChurch();
  const [live, setLive] = useState<LiveConfig | null>(null);
  const [sermons, setSermons] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [liveRes, mediaRes, liveCfgRes] = await Promise.allSettled([
        apiFetch<LiveConfig>('/api/youtube/config'),
        apiFetch<{ media?: MediaItem[] } | MediaItem[]>('/api/media'),
        apiFetch<{ recordings?: Array<{ id: string; title: string; date: string; youtubeUrl: string; isPublished?: boolean }> }>('/api/live-config'),
      ]);
      if (liveRes.status === 'fulfilled') setLive(liveRes.value);
      const mediaList: MediaItem[] =
        mediaRes.status === 'fulfilled'
          ? Array.isArray(mediaRes.value)
            ? mediaRes.value
            : mediaRes.value.media || []
          : [];
      const recList: MediaItem[] =
        liveCfgRes.status === 'fulfilled' && Array.isArray(liveCfgRes.value.recordings)
          ? liveCfgRes.value.recordings
              .filter((r) => r.isPublished !== false && r.youtubeUrl)
              .map((r) => ({
                id: r.id,
                title: r.title,
                mediaType: 'video',
                mediaUrl: r.youtubeUrl,
                createdAt: r.date,
              }))
          : [];
      setSermons([...recList, ...mediaList]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return (
      <View style={styles.container}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  const isActuallyLive = Boolean(live?.isLive && live?.liveUrl);

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={sermons}
      keyExtractor={(item) => String(item.id)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadData(); }} />}
      ListHeaderComponent={
        <AppCard style={styles.liveCard}>
          <Text style={styles.sectionTitle}>
            {isActuallyLive ? '🔴 Live Worship Stream' : '📺 Church YouTube & Sermons'}
          </Text>
          {isActuallyLive ? (
            <>
              <Text style={styles.liveTitle}>{live?.title || 'Live Service'}</Text>
              <AppButton title="Watch Live Stream" onPress={() => Linking.openURL(live!.liveUrl!)} />
            </>
          ) : live?.channelUrl ? (
            <AppButton title="Open Church YouTube Channel" onPress={() => Linking.openURL(live!.channelUrl!)} />
          ) : (
            <Text style={styles.muted}>No live stream is currently active for this church.</Text>
          )}
        </AppCard>
      }
      ListEmptyComponent={
        <EmptyState
          icon="videocam-outline"
          title="No Sermons Yet"
          subtitle="Published sermon audio and videos will appear here."
        />
      }
      renderItem={({ item }) => (
        <AppCard style={styles.card}>
          <Text style={styles.title}>{item.title}</Text>
          {item.speaker ? <Text style={styles.muted}>{item.speaker}</Text> : null}
          {item.mediaUrl ? (
            <AppButton title="Open Sermon" onPress={() => Linking.openURL(item.mediaUrl!)} />
          ) : null}
        </AppCard>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12 },
  liveCard: { gap: 10, marginBottom: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  liveTitle: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  card: { gap: 8 },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  muted: { fontSize: 13, color: '#64748B' },
});
