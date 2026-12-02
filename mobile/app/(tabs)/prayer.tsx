import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';

interface PrayerPoint {
  id: number;
  title: string;
  description?: string;
}

export default function PrayerScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [points, setPoints] = useState<PrayerPoint[]>([]);
  const [requestText, setRequestText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadPrayerPoints = useCallback(async () => {
    try {
      const res = await apiFetch<{ prayerPoints?: PrayerPoint[] } | PrayerPoint[]>('/api/prayer-points');
      setPoints(Array.isArray(res) ? res : res.prayerPoints || []);
    } catch {
      setPoints([]);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPrayerPoints();
  }, [loadPrayerPoints]);

  const handleSubmit = async () => {
    if (!requestText.trim()) return;
    setSubmitting(true);
    setMessage('');
    try {
      await apiFetch('/api/prayer-requests', {
        method: 'POST',
        body: JSON.stringify({ request: requestText.trim(), isPublic: false }),
      });
      setRequestText('');
      setMessage('Your private prayer request has been submitted.');
    } catch (e: unknown) {
      setMessage(e instanceof Error ? e.message : 'Failed to submit prayer request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadPrayerPoints();
          }}
        />
      }
    >
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Submit a Prayer Request</Text>
        {user ? (
          <>
            <TextInput
              style={styles.textarea}
              placeholder="Write your prayer request..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={4}
              value={requestText}
              onChangeText={setRequestText}
            />
            {message ? <Text style={styles.infoText}>{message}</Text> : null}
            <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmit} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color={COLORS.navy} />
              ) : (
                <Text style={styles.primaryBtnText}>Submit Privately</Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.push('/auth/login')}>
            <Text style={styles.primaryBtnText}>Login to Submit Prayer Request</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 18, marginBottom: 10 }]}>
        Church Prayer Points
      </Text>
      {points.length === 0 ? (
        <Text style={styles.emptyText}>No prayer points published yet.</Text>
      ) : (
        points.map((pt) => (
          <View key={pt.id} style={styles.card}>
            <Text style={styles.pointTitle}>{pt.title}</Text>
            {pt.description ? <Text style={styles.pointDesc}>{pt.description}</Text> : null}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 10 },
  textarea: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    minHeight: 90,
    textAlignVertical: 'top',
    fontSize: 14,
    marginBottom: 12,
    color: COLORS.text,
  },
  primaryBtn: { backgroundColor: COLORS.gold, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  primaryBtnText: { color: COLORS.navy, fontWeight: '700', fontSize: 14 },
  infoText: { color: COLORS.success, fontSize: 13, marginBottom: 10, fontWeight: '600' },
  pointTitle: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  pointDesc: { fontSize: 14, color: COLORS.text, marginTop: 6, lineHeight: 20 },
  emptyText: { color: COLORS.textMuted, textAlign: 'center', marginTop: 20 },
});
