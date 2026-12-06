import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch, type ChurchSummary } from '../../src/context/ChurchContext';
import { AppCard } from '../../src/components/UI';

export default function JoinChurchScreen() {
  const { refreshMemberships } = useChurch();
  const [churchCode, setChurchCode] = useState('');
  const [membershipType, setMembershipType] = useState<'PRIMARY' | 'SECONDARY'>('SECONDARY');
  const [foundChurch, setFoundChurch] = useState<ChurchSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleLookup = async () => {
    setError('');
    setSuccess('');
    setFoundChurch(null);
    const code = churchCode.trim().toUpperCase();
    if (!code) {
      setError('Please enter a Church ID (e.g., CH001).');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ church: ChurchSummary }>(`/api/churches/lookup/${code}`);
      setFoundChurch(res.church);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Church not found.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!foundChurch) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await apiFetch('/api/churches/join', {
        method: 'POST',
        body: JSON.stringify({
          churchCode: foundChurch.churchCode,
          membershipType,
        }),
      });
      await refreshMemberships();
      setSuccess(
        `Request sent to ${foundChurch.name} (${membershipType}). Status: PENDING admin approval.`
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to submit join request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <AppCard>
        <Text style={styles.title}>Join a Church</Text>
        <Text style={styles.sub}>
          Enter the Unique Church ID (e.g., CH001) provided by your church administrator.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {success ? <Text style={styles.success}>{success}</Text> : null}

        <TextInput
          style={styles.input}
          placeholder="Enter Church ID (e.g. CH001)"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="characters"
          value={churchCode}
          onChangeText={setChurchCode}
        />

        <TouchableOpacity style={styles.lookupBtn} onPress={handleLookup} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.lookupBtnText}>Verify Church ID</Text>
          )}
        </TouchableOpacity>

        {foundChurch && (
          <View style={styles.previewBox}>
            <Text style={styles.badge}>{foundChurch.churchCode}</Text>
            <Text style={styles.churchName}>{foundChurch.name}</Text>
            <Text style={styles.churchLoc}>
              {foundChurch.city}, {foundChurch.state}
            </Text>

            <View style={styles.typeRow}>
              {(['PRIMARY', 'SECONDARY'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.typeChip, membershipType === t && styles.typeChipActive]}
                  onPress={() => setMembershipType(t)}
                >
                  <Text style={[styles.typeText, membershipType === t && styles.typeTextActive]}>
                    {t}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.joinBtn} onPress={handleJoin} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color={COLORS.navy} />
              ) : (
                <Text style={styles.joinBtnText}>Request to Join Church</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </AppCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16 },
  card: { backgroundColor: COLORS.white, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.navy },
  sub: { fontSize: 13, color: COLORS.textMuted, marginTop: 4, marginBottom: 16 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 12, fontSize: 15, marginBottom: 12, color: COLORS.text },
  lookupBtn: { backgroundColor: COLORS.navy, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  lookupBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 14 },
  previewBox: { marginTop: 18, padding: 14, borderRadius: 14, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: COLORS.border },
  badge: { alignSelf: 'flex-start', backgroundColor: COLORS.navy, color: COLORS.gold, fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  churchName: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginTop: 6 },
  churchLoc: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  typeRow: { flexDirection: 'row', gap: 10, marginTop: 12, marginBottom: 14 },
  typeChip: { flex: 1, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', backgroundColor: COLORS.white },
  typeChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  typeText: { fontSize: 12, fontWeight: '700', color: COLORS.navy },
  typeTextActive: { color: COLORS.gold },
  joinBtn: { backgroundColor: COLORS.gold, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  joinBtnText: { color: COLORS.navy, fontWeight: '700', fontSize: 14 },
  error: { backgroundColor: '#FEE2E2', color: COLORS.danger, padding: 10, borderRadius: 10, fontSize: 13, marginBottom: 12 },
  success: { backgroundColor: '#DCFCE7', color: COLORS.success, padding: 10, borderRadius: 10, fontSize: 13, marginBottom: 12 },
});
