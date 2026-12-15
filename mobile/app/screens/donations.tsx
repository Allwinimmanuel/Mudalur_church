import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TextInput, StyleSheet, TouchableOpacity, Alert, Linking, Image } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppButton, AppCard } from '../../src/components/UI';

const CATEGORIES = [
  'General Offering',
  'Church Building Fund',
  'Mission Fund',
  'Special Offering',
  'Other',
];

interface DonationRecord {
  id: number;
  amount: number | string;
  category?: string;
  status?: string;
  createdAt?: string;
}

export default function DonationsScreen() {
  const { activeChurch } = useChurch();
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [upiId, setUpiId] = useState('');
  const [upiQrUrl, setUpiQrUrl] = useState('');
  const [history, setHistory] = useState<DonationRecord[]>([]);

  const loadConfigAndHistory = useCallback(async () => {
    try {
      const [settingsRes, histRes] = await Promise.allSettled([
        apiFetch<{ upiId?: string; upiQrUrl?: string }>('/api/settings'),
        apiFetch<{ donations?: DonationRecord[] } | DonationRecord[]>('/api/donations'),
      ]);
      if (settingsRes.status === 'fulfilled') {
        setUpiId(settingsRes.value?.upiId || '');
        setUpiQrUrl(settingsRes.value?.upiQrUrl || '');
      }
      if (histRes.status === 'fulfilled') {
        const list = Array.isArray(histRes.value) ? histRes.value : histRes.value.donations || [];
        setHistory(list.slice(0, 15));
      }
    } catch {
      // ignore
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    void loadConfigAndHistory();
  }, [loadConfigAndHistory]);

  const handleDonate = async () => {
    const num = Number(amount);
    if (!num || num <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid donation amount.');
      return;
    }
    setSubmitting(true);
    try {
      const intentUrl = upiId
        ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(activeChurch?.name || 'Church')}&am=${num}&cu=INR&tn=${encodeURIComponent(category)}`
        : '';

      if (intentUrl) {
        await Linking.openURL(intentUrl);
      }

      try {
        await apiFetch<{ upiUrl?: string; status?: string }>('/api/donations', {
          method: 'POST',
          body: JSON.stringify({
            category,
            purpose: category,
            amount: num,
            churchId: activeChurch?.id,
            paymentMethod: 'UPI',
          }),
        });
      } catch {
        // Do not block UPI payment launch if background record fails
      }
      Alert.alert(
        'Donation Recorded (Pending Verification)',
        'Your offering is recorded as PENDING until verified by the Church Finance Admin.'
      );
      setAmount('');
      await loadConfigAndHistory();
    } catch (e: unknown) {
      Alert.alert('Donation Error', e instanceof Error ? e.message : 'Unable to initiate donation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <AppCard style={styles.card}>
        <Text style={styles.title}>Offerings &amp; Donations (காணிக்கை)</Text>
        <Text style={styles.subtitle}>
          {activeChurch?.name || 'Church'} — Payment status remains PENDING until verified by Finance Admin.
        </Text>

        {upiId ? (
          <View style={styles.upiBox}>
            <Text style={styles.upiLabel}>Church UPI ID: <Text style={styles.upiVal}>{upiId}</Text></Text>
            {upiQrUrl ? <Image source={{ uri: upiQrUrl }} style={styles.qr} resizeMode="contain" /> : null}
          </View>
        ) : (
          <Text style={styles.subtitle}>Church UPI ID is not configured yet by the Admin.</Text>
        )}

        <View style={styles.catGrid}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.catChip, category === c && styles.catChipActive]}
              onPress={() => setCategory(c)}
            >
              <Text style={[styles.catText, category === c && styles.catTextActive]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          style={styles.input}
          placeholder="Amount (INR)"
          placeholderTextColor="#64748B"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />

        <AppButton
          title={submitting ? 'Processing...' : 'Pay via Google Pay / UPI'}
          onPress={handleDonate}
          disabled={submitting}
        />
      </AppCard>

      {history.length > 0 && (
        <AppCard style={styles.card}>
          <Text style={styles.title}>My Donation History</Text>
          {history.map((d) => (
            <View key={d.id} style={styles.histRow}>
              <View>
                <Text style={styles.histCat}>{d.category || 'Offering'}</Text>
                <Text style={styles.histDate}>{d.createdAt ? new Date(d.createdAt).toLocaleDateString('en-IN') : ''}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.histAmt}>₹{d.amount}</Text>
                <Text style={styles.histStatus}>{d.status || 'PENDING'}</Text>
              </View>
            </View>
          ))}
        </AppCard>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14 },
  card: { gap: 12 },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.navy },
  subtitle: { fontSize: 13, color: '#64748B', lineHeight: 19 },
  upiBox: { backgroundColor: '#F8FAFC', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', gap: 8 },
  upiLabel: { fontSize: 13, color: COLORS.navy },
  upiVal: { fontWeight: '700' },
  qr: { width: 160, height: 160 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  catChipActive: { borderColor: COLORS.gold, backgroundColor: '#FDF8E7' },
  catText: { fontSize: 12, fontWeight: '600', color: COLORS.navy },
  catTextActive: { color: COLORS.navy, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.white,
  },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  histCat: { fontSize: 14, fontWeight: '600', color: COLORS.navy },
  histDate: { fontSize: 11, color: '#64748B' },
  histAmt: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  histStatus: { fontSize: 11, fontWeight: '700', color: COLORS.gold },
});
