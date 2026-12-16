import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, TextInput, StyleSheet, RefreshControl } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppCard, EmptyState, SkeletonCard } from '../../src/components/UI';

interface DirectoryMember {
  id: number;
  fullName: string;
  memberCode?: string;
  phone?: string;
  status?: string;
}

export default function DirectoryScreen() {
  const { activeChurch } = useChurch();
  const [members, setMembers] = useState<DirectoryMember[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMembers = useCallback(async () => {
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await apiFetch<{ members?: DirectoryMember[] } | DirectoryMember[]>(`/api/members${q}`);
      const list = Array.isArray(res) ? res : res.members || [];
      setMembers(list.filter((m) => !m.status || m.status === 'ACTIVE'));
    } catch {
      setMembers([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeChurch?.id, search]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search church members..."
          placeholderTextColor="#64748B"
          value={search}
          onChangeText={setSearch}
        />
      </View>
      {loading ? (
        <View style={styles.content}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.content}
          data={members}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadMembers(); }} />}
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="No Members Found"
              subtitle="Approved members of this church will appear here."
            />
          }
          renderItem={({ item }) => (
            <AppCard style={styles.card}>
              <Text style={styles.name}>{item.fullName}</Text>
              <Text style={styles.code}>
                {[item.memberCode, item.phone].filter(Boolean).join(' • ') || `ID: ${item.id}`}
              </Text>
            </AppCard>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  searchWrap: { padding: 16, paddingBottom: 8 },
  searchInput: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  content: { padding: 16, paddingTop: 8, gap: 10 },
  card: { gap: 4 },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  code: { fontSize: 12, color: '#64748B' },
});
