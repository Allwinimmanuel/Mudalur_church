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
import { useChurch } from '../../src/context/ChurchContext';
import { AppCard, EmptyState } from '../../src/components/UI';

interface PrayerPoint {
  id: number | string;
  title: string;
  description?: string;
}

interface PrayerRequestItem {
  id: number;
  requestText: string;
  status?: string;
  createdAt?: string;
}

export default function PrayerScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { activeChurch } = useChurch();
  const [points, setPoints] = useState<PrayerPoint[]>([]);
  const [requests, setRequests] = useState<PrayerRequestItem[]>([]);
  const [loadingPoints, setLoadingPoints] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [pointsError, setPointsError] = useState('');
  const [requestsError, setRequestsError] = useState('');
  const [requestText, setRequestText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (isCancelled?: () => boolean) => {
    const churchId = activeChurch?.id;
    setLoadingPoints(true);
    setPointsError('');
    if (user && churchId) {
      setLoadingRequests(true);
      setRequestsError('');
    } else {
      setRequests([]);
      setRequestsError('');
    }

    try {
      const pointsPath = churchId ? `/api/prayer-points?churchId=${churchId}` : '/api/prayer-points';
      const res = await apiFetch<{ prayerPoints?: PrayerPoint[] } | PrayerPoint[]>(pointsPath);
      if (!isCancelled?.()) {
        setPoints(Array.isArray(res) ? res : res.prayerPoints || []);
      }
    } catch (e: unknown) {
      if (!isCancelled?.()) {
        setPoints([]);
        setPointsError(e instanceof Error ? e.message : 'Failed to load prayer points.');
      }
    } finally {
      if (!isCancelled?.()) {
        setLoadingPoints(false);
      }
    }

    if (user && churchId) {
      try {
        const reqRes = await apiFetch<{ requests?: PrayerRequestItem[]; prayerRequests?: PrayerRequestItem[] } | PrayerRequestItem[]>(
          `/api/tenant/prayer-requests?churchId=${churchId}`
        );
        if (!isCancelled?.()) {
          setRequests(Array.isArray(reqRes) ? reqRes : reqRes.requests || reqRes.prayerRequests || []);
        }
      } catch (e: unknown) {
        if (!isCancelled?.()) {
          setRequests([]);
          setRequestsError(e instanceof Error ? e.message : 'Failed to load prayer requests.');
        }
      } finally {
        if (!isCancelled?.()) {
          setLoadingRequests(false);
        }
      }
    }

    if (!isCancelled?.()) {
      setRefreshing(false);
    }
  }, [activeChurch?.id, user]);

  useEffect(() => {
    let cancelled = false;
    setPoints([]);
    setRequests([]);
    loadData(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  const handleSubmit = async () => {
    if (!requestText.trim()) return;
    if (!activeChurch?.id) {
      setMessage('Please select an approved church before submitting a prayer request.');
      return;
    }
    setSubmitting(true);
    setMessage('');
    try {
      await apiFetch('/api/prayer-requests', {
        method: 'POST',
        body: JSON.stringify({
          requester: user?.fullName,
          requestText: requestText.trim(),
          isPrivate: true,
          churchId: activeChurch.id,
        }),
      });
      setRequestText('');
      setMessage('Your private prayer request has been submitted.');
      loadData();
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
            loadData();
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

      {user && activeChurch ? (
        <>
          <Text style={[styles.sectionTitle, { marginTop: 18, marginBottom: 10 }]}>
            My Prayer Requests ({activeChurch.name})
          </Text>
          {loadingRequests ? (
            <ActivityIndicator color={COLORS.navy} style={{ marginVertical: 12 }} />
          ) : requestsError ? (
            <Text style={styles.infoText}>{requestsError}</Text>
          ) : requests.length === 0 ? (
            <EmptyState icon="chatbubble-outline" title="No Prayer Requests" subtitle="Your submitted prayer requests for this church will appear here." />
          ) : (
            requests.map((reqItem) => (
              <AppCard key={reqItem.id} style={{ marginBottom: 10 }}>
                <Text style={styles.pointDesc}>{reqItem.requestText}</Text>
                {reqItem.status ? <Text style={styles.infoText}>Status: {reqItem.status}</Text> : null}
              </AppCard>
            ))
          )}
        </>
      ) : null}

      <Text style={[styles.sectionTitle, { marginTop: 18, marginBottom: 10 }]}>
        Church Prayer Points
      </Text>
      {loadingPoints ? (
        <ActivityIndicator color={COLORS.navy} style={{ marginVertical: 12 }} />
      ) : pointsError ? (
        <Text style={styles.infoText}>{pointsError}</Text>
      ) : points.length === 0 ? (
        <EmptyState icon="heart-outline" title="No Prayer Points" subtitle="Published church prayer points will appear here." />
      ) : (
        points.map((pt) => (
          <AppCard key={pt.id} style={{ marginBottom: 12 }}>
            <Text style={styles.pointTitle}>{pt.title}</Text>
            {(pt.startDate || pt.createdAt) ? (
              <Text style={{ fontSize: 12, color: COLORS.gold, fontWeight: '600', marginTop: 2 }}>
                {new Date((pt.startDate || pt.createdAt)!).toLocaleDateString('en-IN')}
                {pt.createdAt ? ` • ${new Date(pt.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}
              </Text>
            ) : null}
            {pt.description ? <Text style={styles.pointDesc}>{pt.description}</Text> : null}
          </AppCard>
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
