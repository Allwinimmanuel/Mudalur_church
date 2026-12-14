import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, StyleSheet, TouchableOpacity, Alert, Linking } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppButton, AppCard } from '../../src/components/UI';

const CATEGORIES = [
  'General Offering',
  'Church Building Fund',
  'Mission Fund',
  'Special Offering',
];

export default function DonationsScreen() {
  const { activeChurch } = useChurch();
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleDonate = async () => {
    const num = Number(amount);
    if (!num || num <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid donation amount.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ upiUrl?: string; status?: string }>('/api/donations', {
        method: 'POST',
        body: JSON.stringify({
          category,
          amount: num,
          churchId: activeChurch?.id,
          paymentMethod: 'UPI',
        }),
      });
      if (res.upiUrl) {
        await Linking.openURL(res.upiUrl);
      }
      Alert.alert(
        'Donation Recorded (Pending Verification)',
        'Your offering has been recorded as PENDING until verified by the Church Finance Admin.'
      );
      setAmount('');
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
          Select a category and amount. Payment status remains Pending until verified by Finance Admin.
        </Text>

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
          title={submitting ? 'Processing...' : 'Proceed to UPI Offering'}
          onPress={handleDonate}
          disabled={submitting}
        />
      </AppCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16 },
  card: { gap: 12 },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.navy },
  subtitle: { fontSize: 13, color: '#64748B', lineHeight: 19 },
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
});
