import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Image, Share, Alert } from 'react-native';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useChurch } from '../../src/context/ChurchContext';
import { AppButton, AppCard } from '../../src/components/UI';

export default function DonationsScreen() {
  const { activeChurch } = useChurch();
  const [upiId, setUpiId] = useState('');
  const [upiQrUrl, setUpiQrUrl] = useState('');

  const loadConfig = useCallback(async () => {
    try {
      const settingsRes = await apiFetch<{ upiId?: string; upiQrUrl?: string }>('/api/settings');
      setUpiId(settingsRes?.upiId || '');
      setUpiQrUrl(settingsRes?.upiQrUrl || '');
    } catch {
      // ignore
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleCopyOrShareUpi = async () => {
    if (!upiId) return;
    try {
      await Share.share({ message: upiId });
    } catch {
      Alert.alert('UPI ID', upiId);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <AppCard style={styles.card}>
        <Text style={styles.title}>Offerings &amp; Donations (காணிக்கை)</Text>
        <Text style={styles.subtitle}>
          {activeChurch?.name || 'Church'} — கீழே உள்ள UPI ID-ஐ Copy செய்து அல்லது QR Code-ஐ Scan செய்து GPay / PhonePe / Paytm மூலம் காணிக்கை செலுத்தலாம்.
        </Text>

        {upiId || upiQrUrl ? (
          <View style={styles.upiBox}>
            {upiId ? (
              <>
                <Text style={styles.upiLabel}>Church UPI ID</Text>
                <Text selectable style={styles.upiVal}>{upiId}</Text>
                <AppButton title="Copy / Share UPI ID" onPress={handleCopyOrShareUpi} />
              </>
            ) : null}
            {upiQrUrl ? <Image source={{ uri: upiQrUrl }} style={styles.qr} resizeMode="contain" /> : null}
          </View>
        ) : (
          <Text style={styles.subtitle}>Church UPI ID is not configured yet by the Admin.</Text>
        )}
      </AppCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14 },
  card: { gap: 12 },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.navy },
  subtitle: { fontSize: 13, color: '#64748B', lineHeight: 19 },
  upiBox: { backgroundColor: '#F8FAFC', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', gap: 12 },
  upiLabel: { fontSize: 13, color: '#64748B', fontWeight: '600' },
  upiVal: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  qr: { width: 220, height: 220, marginTop: 4 },
});
