import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { useAuth } from '../../src/context/AuthContext';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();

  if (!user) {
    return (
      <View style={styles.center}>
        <Ionicons name="person-circle-outline" size={72} color={COLORS.navy} />
        <Text style={styles.guestTitle}>Member Portal</Text>
        <Text style={styles.guestSub}>
          Sign in with your registered church email to view your profile and digital membership card.
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.push('/auth/login')}>
          <Text style={styles.primaryBtnText}>Member Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const m = user.member;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.memberCard}>
        <Text style={styles.cardLabel}>DIGITAL MEMBERSHIP CARD</Text>
        <Text style={styles.cardChurch}>C.S.I. St. Michael &amp; All Angels Church, Mudalur</Text>
        <Text style={styles.memberName}>{m?.fullName || user.email}</Text>
        <Text style={styles.memberId}>Member ID: {m?.memberCode || `CSIM-${user.id}`}</Text>
      </View>

      <View style={styles.infoBox}>
        <InfoRow label="Email" value={m?.email || user.email || '—'} />
        <InfoRow label="Phone" value={m?.phone || user.phone || '—'} />
        <InfoRow
          label="Date of Birth"
          value={m?.dateOfBirth ? new Date(m.dateOfBirth).toLocaleDateString('en-IN') : '—'}
        />
        <InfoRow
          label="Wedding Anniversary"
          value={m?.weddingDate ? new Date(m.weddingDate).toLocaleDateString('en-IN') : '—'}
        />
      </View>

      <TouchableOpacity style={styles.menuBtn} onPress={() => router.push('/screens/about')}>
        <Text style={styles.menuBtnText}>About Church &amp; History</Text>
        <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.menuBtn} onPress={() => router.push('/screens/contact')}>
        <Text style={styles.menuBtnText}>Contact &amp; Location</Text>
        <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: COLORS.bg },
  guestTitle: { fontSize: 22, fontWeight: '700', color: COLORS.navy, marginTop: 12 },
  guestSub: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', marginTop: 8, marginBottom: 20 },
  primaryBtn: { backgroundColor: COLORS.gold, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12 },
  primaryBtnText: { color: COLORS.navy, fontWeight: '700', fontSize: 15 },
  memberCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  cardLabel: { color: COLORS.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  cardChurch: { color: '#CBD5E1', fontSize: 12, marginTop: 4 },
  memberName: { color: COLORS.white, fontSize: 22, fontWeight: '700', marginTop: 16 },
  memberId: { color: COLORS.goldLight, fontSize: 13, marginTop: 4, fontWeight: '600' },
  infoBox: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderColor: '#F1F5F9' },
  infoLabel: { fontSize: 13, color: COLORS.textMuted, fontWeight: '600' },
  infoValue: { fontSize: 13, color: COLORS.text, fontWeight: '600' },
  menuBtn: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  menuBtnText: { fontSize: 15, fontWeight: '600', color: COLORS.navy },
  logoutBtn: {
    marginTop: 10,
    backgroundColor: '#FEE2E2',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: { color: COLORS.danger, fontWeight: '700', fontSize: 15 },
});
