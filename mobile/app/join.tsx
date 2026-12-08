import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, getStoredToken } from '../src/api/client';
import { useAuth } from '../src/context/AuthContext';
import { useChurch } from '../src/context/ChurchContext';
import { COLORS } from '../src/theme/colors';
import { AppCard, AppButton } from '../src/components/UI';

interface InvitationLookup {
  error?: string;
  invitedName?: string | null;
  church?: { churchCode: string; name: string; city?: string; state?: string };
}

async function readInvitationResponse(response: Response): Promise<InvitationLookup> {
  try {
    return (await response.json()) as InvitationLookup;
  } catch {
    return {};
  }
}

export default function DeepLinkJoinScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const { refreshMe, logout } = useAuth();
  const { refreshMemberships } = useChurch();
  const cleanCode = String(code || '').trim().toUpperCase();
  const [loading, setLoading] = useState(true);
  const [church, setChurch] = useState<{ churchCode: string; name: string; city?: string; state?: string } | null>(null);
  const [invitedName, setInvitedName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadInvitation = async () => {
      if (!cleanCode) {
        setError('No invitation code provided.');
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/invitations/lookup/${encodeURIComponent(cleanCode)}`
        );
        const data = await readInvitationResponse(response);
        if (!response.ok) {
          await AsyncStorage.removeItem('cc_pending_invite_code').catch(() => {});
          if (!cancelled) {
            setError(
              data.error ||
                'This invitation link is invalid, revoked, already used, or expired. If you already accepted it, please sign in to check your membership.'
            );
          }
          return;
        }
        if (!cancelled) {
          setChurch(data.church || null);
          setInvitedName(data.invitedName || null);
        }
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load invitation.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadInvitation();
    return () => {
      cancelled = true;
    };
  }, [cleanCode]);

  const handleAccept = async () => {
    const token = await getStoredToken();
    if (!token) {
      await AsyncStorage.setItem('cc_pending_invite_code', cleanCode);
      router.replace({ pathname: '/auth/login', params: { invitationCode: cleanCode } });
      return;
    }
    setError('');
    const res = await fetch(`${API_BASE_URL}/api/invitations/accept/${encodeURIComponent(cleanCode)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(d.error || 'Failed to accept invitation.');
      return;
    }
    await refreshMe();
    await refreshMemberships();
    setStatusMsg('Invitation accepted! Membership is PENDING Church Admin approval.');
  };

  let invitationContent: React.ReactNode = null;
  if (loading) {
    invitationContent = <ActivityIndicator color={COLORS.navy} style={{ marginVertical: 20 }} />;
  } else if (error) {
    invitationContent = (
      <>
        <Text style={styles.error}>{error}</Text>
        <View style={{ marginBottom: 12 }}>
          <AppButton
            title="Switch Account"
            onPress={async () => {
              await logout();
              if (cleanCode) {
                await AsyncStorage.setItem('cc_pending_invite_code', cleanCode);
                router.replace({ pathname: '/auth/login', params: { invitationCode: cleanCode } });
              } else {
                router.replace('/auth/login');
              }
            }}
          />
        </View>
        <AppButton title="Go to Home" onPress={() => router.replace('/(tabs)')} />
      </>
    );
  } else if (church) {
    invitationContent = (
      <>
        <Text style={styles.title}>{church.name}</Text>
        <Text style={styles.sub}>Church ID: {church.churchCode}</Text>
        {invitedName ? <Text style={styles.sub}>Invited Member: {invitedName}</Text> : null}
        {statusMsg ? (
          <Text style={styles.success}>{statusMsg}</Text>
        ) : (
          <AppButton title="Accept Invitation" onPress={handleAccept} />
        )}
      </>
    );
  }

  return (
    <View style={styles.container}>
      <AppCard>
        <Text style={styles.badge}>CHURCH CONNECT INVITATION</Text>
        {invitationContent}
      </AppCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, padding: 16, justifyContent: 'center' },
  badge: { color: COLORS.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.navy, marginTop: 8 },
  sub: { fontSize: 13, color: COLORS.text, marginTop: 4, marginBottom: 16 },
  error: { color: '#b91c1c', fontSize: 13, marginVertical: 12 },
  success: { color: '#047857', fontSize: 13, fontWeight: '600', marginTop: 12 },
});
