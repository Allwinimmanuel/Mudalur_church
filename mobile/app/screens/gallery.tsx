import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { EmptyState, SkeletonCard } from '../../src/components/UI';
import { useChurch } from '../../src/context/ChurchContext';

interface GalleryItem {
  id: number;
  title?: string;
  imageUrl: string;
}

export default function GalleryScreen() {
  const { activeChurch } = useChurch();
  const [photos, setPhotos] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setPhotos([]);
    if (!activeChurch?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<{ items?: GalleryItem[]; gallery?: GalleryItem[] } | GalleryItem[]>(`/api/gallery?churchId=${activeChurch.id}`)
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res) ? res : res.items || res.gallery || [];
        setPhotos(list);
      })
      .catch(() => {
        if (!cancelled) setPhotos([]);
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
      <View style={styles.list}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.list}
      data={photos}
      keyExtractor={(p) => String(p.id)}
      ListEmptyComponent={<EmptyState icon="images-outline" title="No Gallery Photos" subtitle="Church event and festival photos will appear here." />}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Image source={{ uri: item.imageUrl }} style={styles.image} resizeMode="cover" />
          {item.title ? <Text style={styles.caption}>{item.title}</Text> : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  list: { padding: 16 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, overflow: 'hidden', marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  image: { width: '100%', height: 210 },
  caption: { padding: 12, fontSize: 14, fontWeight: '600', color: COLORS.navy },
  empty: { textAlign: 'center', color: COLORS.textMuted, marginTop: 40 },
});
