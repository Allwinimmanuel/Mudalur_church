import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Image,
  RefreshControl,
} from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

interface WishReply {
  id: number;
  authorName: string;
  message: string;
  createdAt: string;
}

interface WishItem {
  id: number;
  type: 'BIRTHDAY' | 'ANNIVERSARY';
  title: string;
  photoUrl?: string | null;
  messageTa: string;
  messageEn: string;
  verseTa: string;
  verseEn: string;
  reactionCount: number;
  hasReacted: boolean;
  replies: WishReply[];
}

export default function WishesScreen() {
  const { activeChurch } = useChurch();
  const [items, setItems] = useState<WishItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const loadWishes = useCallback(async () => {
    try {
      const res = await apiFetch<{ items?: WishItem[] }>('/api/wishes/feed');
      setItems(res.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    void loadWishes();
  }, [loadWishes]);

  const toggleReaction = async (item: WishItem) => {
    try {
      await apiFetch(`/api/wishes/${item.type}/${item.id}/react`, { method: 'POST' });
      await loadWishes();
    } catch {
      // ignore
    }
  };

  const sendReply = async (item: WishItem) => {
    const key = `${item.type}:${item.id}`;
    const msg = (replyText[key] || '').trim();
    if (!msg) return;
    try {
      await apiFetch(`/api/wishes/${item.type}/${item.id}/replies`, {
        method: 'POST',
        body: JSON.stringify({ message: msg }),
      });
      setReplyText((prev) => ({ ...prev, [key]: '' }));
      await loadWishes();
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={items}
      keyExtractor={(item) => `${item.type}-${item.id}`}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadWishes(); }} />}
      ListEmptyComponent={
        <EmptyState
          icon="gift-outline"
          title="No Wishes Today / இன்று வாழ்த்துக்கள் இல்லை"
          subtitle="Birthday and wedding anniversary wishes will appear here."
        />
      }
      renderItem={({ item }) => {
        const key = `${item.type}:${item.id}`;
        return (
          <AppCard style={styles.card}>
            <View style={styles.headerRow}>
              {item.photoUrl ? (
                <Image source={{ uri: item.photoUrl }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitial}>{item.title.charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <View style={styles.headerText}>
                <Text style={styles.badge}>
                  {item.type === 'BIRTHDAY' ? '🎂 Birthday / பிறந்தநாள்' : '💍 Anniversary / திருமண நாள்'}
                </Text>
                <Text style={styles.title}>{item.title}</Text>
              </View>
            </View>

            <Text style={styles.msgTa}>{item.messageTa}</Text>
            <Text style={styles.msgEn}>{item.messageEn}</Text>
            <Text style={styles.verse}>{item.verseTa}</Text>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.reactBtn, item.hasReacted && styles.reactBtnActive]}
                onPress={() => void toggleReaction(item)}
              >
                <Text style={styles.reactText}>🙏 {item.reactionCount}</Text>
              </TouchableOpacity>
            </View>

            {item.replies.length > 0 && (
              <View style={styles.repliesBox}>
                {item.replies.map((r) => (
                  <Text key={r.id} style={styles.replyLine}>
                    <Text style={styles.replyAuthor}>{r.authorName}: </Text>
                    {r.message}
                  </Text>
                ))}
              </View>
            )}

            <View style={styles.replyInputRow}>
              <TextInput
                style={styles.input}
                placeholder="Write a wish / வாழ்த்து எழுதவும்..."
                placeholderTextColor="#64748B"
                value={replyText[key] || ''}
                onChangeText={(t) => setReplyText((prev) => ({ ...prev, [key]: t }))}
              />
              <TouchableOpacity style={styles.sendBtn} onPress={() => void sendReply(item)}>
                <Text style={styles.sendBtnText}>Send</Text>
              </TouchableOpacity>
            </View>
          </AppCard>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12 },
  card: { gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.border },
  avatarFallback: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: COLORS.gold, fontSize: 20, fontWeight: '700' },
  headerText: { flex: 1 },
  badge: { fontSize: 11, fontWeight: '700', color: COLORS.gold, marginBottom: 2 },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.navy },
  msgTa: { fontSize: 14, fontWeight: '600', color: COLORS.navy },
  msgEn: { fontSize: 13, color: '#64748B' },
  verse: { fontSize: 12, fontStyle: 'italic', color: COLORS.text, backgroundColor: COLORS.bg, padding: 8, borderRadius: 8 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  reactBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  reactBtnActive: { borderColor: COLORS.gold, backgroundColor: '#FDF8E7' },
  reactText: { fontSize: 13, fontWeight: '700', color: COLORS.navy },
  repliesBox: { backgroundColor: COLORS.bg, padding: 8, borderRadius: 8, gap: 4 },
  replyLine: { fontSize: 12, color: COLORS.text },
  replyAuthor: { fontWeight: '700', color: COLORS.navy },
  replyInputRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: COLORS.white,
  },
  sendBtn: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: 'center',
  },
  sendBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
});
