import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  Alert,
} from 'react-native';
import { COLORS } from '../../src/theme/colors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch, API_BASE_URL } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

const CATEGORIES = [
  'ALL',
  'Official Letters',
  'Church Circulars',
  'Meeting Minutes',
  'Church Policies',
  'Membership Documents',
  'Certificates',
  'Financial Reports',
  'Other',
];

interface ChurchDocItem {
  id: number;
  title: string;
  description?: string | null;
  category: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  expiryDate?: string | null;
  createdAt: string;
}

function formatSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ChurchDocumentsScreen() {
  const { activeChurch } = useChurch();
  const [docs, setDocs] = useState<ChurchDocItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const loadDocs = useCallback(async (isCancelled?: () => boolean) => {
    const churchId = activeChurch?.id;
    if (!churchId) {
      if (!isCancelled?.()) {
        setDocs([]);
        setError('');
        setLoading(false);
        setRefreshing(false);
      }
      return;
    }

    try {
      const params = new URLSearchParams({ limit: '50' });
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'ALL') params.set('category', category);

      const res = await apiFetch<{ documents?: ChurchDocItem[] }>(`/api/documents?${params.toString()}`);
      if (!isCancelled?.()) {
        setDocs(res.documents || []);
        setError('');
      }
    } catch (e: unknown) {
      if (!isCancelled?.()) {
        setDocs([]);
        setError(e instanceof Error ? e.message : 'Failed to load church documents.');
      }
    } finally {
      if (!isCancelled?.()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [activeChurch?.id, search, category]);

  useEffect(() => {
    let cancelled = false;
    setDocs([]);
    setError('');
    setLoading(true);
    loadDocs(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadDocs]);

  const handleDownload = async (item: ChurchDocItem) => {
    if (!activeChurch?.id) return;
    setDownloadingId(item.id);
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        throw new Error('Session expired. Please sign in again.');
      }
      const res = await fetch(`${API_BASE_URL}/api/documents/${item.id}/download`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Church-Id': String(activeChurch.id),
        },
      });
      if (res.status === 401) {
        throw new Error('Session expired. Please sign in again.');
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || 'Download not permitted.');
      }
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = item.originalFileName;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        Alert.alert('Download Ready', `${item.originalFileName} verified for download.`);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to download document.';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        setError(msg);
      } else {
        Alert.alert('Download Error', msg);
      }
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.filterBox}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search title or filename..."
          placeholderTextColor={COLORS.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.chip, category === c && styles.chipActive]}
              onPress={() => setCategory(c)}
            >
              <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.list}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.desc}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => {
              setLoading(true);
              setError('');
              loadDocs();
            }}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={docs}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadDocs();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="No Documents Available"
              subtitle="Shared church documents for your active church will appear here."
            />
          }
          renderItem={({ item }) => (
            <AppCard style={styles.card}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.meta}>
                {item.category} • {formatSize(item.fileSize)} • {new Date(item.createdAt).toLocaleDateString()}
              </Text>
              <Text style={styles.meta}>{item.originalFileName} ({item.mimeType})</Text>
              {item.expiryDate ? (
                <Text style={styles.expiry}>Expires: {new Date(item.expiryDate).toLocaleDateString()}</Text>
              ) : null}
              {item.description ? <Text style={styles.desc}>{item.description}</Text> : null}
              <TouchableOpacity
                style={[styles.dlBtn, downloadingId === item.id && { opacity: 0.6 }]}
                disabled={downloadingId === item.id}
                onPress={() => handleDownload(item)}
              >
                <Text style={styles.dlText}>
                  {downloadingId === item.id ? 'Downloading...' : 'Download'}
                </Text>
              </TouchableOpacity>
            </AppCard>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  filterBox: { padding: 12, gap: 8, backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  searchInput: { backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14, color: COLORS.text },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#F1F5F9' },
  chipActive: { backgroundColor: COLORS.navy },
  chipText: { fontSize: 12, color: COLORS.text },
  chipTextActive: { color: COLORS.white, fontWeight: '600' },
  list: { padding: 16, gap: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { padding: 14, gap: 5 },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  meta: { fontSize: 12, color: COLORS.textMuted },
  expiry: { fontSize: 12, color: '#B45309', fontWeight: '600' },
  desc: { fontSize: 13, color: COLORS.text },
  retryBtn: { marginTop: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: COLORS.navy, borderRadius: 10 },
  retryText: { color: COLORS.white, fontWeight: '600' },
  dlBtn: { marginTop: 6, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: COLORS.navy, borderRadius: 8 },
  dlText: { color: COLORS.white, fontSize: 12, fontWeight: '600' },
});
