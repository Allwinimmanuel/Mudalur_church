import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, TextInput, Alert, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { apiFetch } from '../../src/api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://mudalur-church.onrender.com';

async function uploadCelebrationPhoto(localUri: string): Promise<string> {
  const token = await AsyncStorage.getItem('csim_token');
  const form = new FormData();
  form.append('photo', { uri: localUri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  const res = await fetch(`${API_URL}/api/members/me/celebrations/photo`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || 'Photo upload failed');
  return data.url;
}
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { useAuth } from '../../src/context/AuthContext';
import { useChurch } from '../../src/context/ChurchContext';
import { AppButton } from '../../src/components/UI';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { allMemberships, activeChurch, switchChurch, refreshMemberships } = useChurch();
  const [dobInput, setDobInput] = useState('');
  const [isMarried, setIsMarried] = useState(false);
  const [spouseInput, setSpouseInput] = useState('');
  const [annivInput, setAnnivInput] = useState('');
  const [profilePhotoUri, setProfilePhotoUri] = useState('');
  const [couplePhotoUri, setCouplePhotoUri] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<{ status?: string; reason?: string | null } | null>(null);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ submission?: { action: string; details?: string } | null }>('/api/members/me/celebrations')
      .then((res) => {
        if (!res.submission) return;
        const parsed = JSON.parse(res.submission.details || '{}') as { status?: string; reason?: string | null };
        setSubmissionStatus({ status: parsed.status || 'PENDING_APPROVAL', reason: parsed.reason || null });
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const hasPending = allMemberships.some((m) => m.approvalStatus === 'PENDING');
    if (!hasPending) return;
    const timer = setInterval(() => {
      void refreshMemberships();
    }, 8000);
    return () => clearInterval(timer);
  }, [user, allMemberships, refreshMemberships]);

  if (!user) {
    return (
      <View style={styles.center}>
        <Ionicons name="person-circle-outline" size={72} color={COLORS.navy} />
        <Text style={styles.guestTitle}>Member Portal</Text>
        <Text style={styles.guestSub}>
          Sign in with your registered church email to view your profile and digital membership card.
        </Text>
        <AppButton title="Member Login" onPress={() => router.push('/auth/login')} />
      </View>
    );
  }

  const m = user.member;
  const weddingVal = m?.weddingAnniversary || m?.weddingDate;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.memberCard}>
        <Text style={styles.cardLabel}>DIGITAL MEMBERSHIP CARD</Text>
        <Text style={styles.cardChurch}>
          {activeChurch
            ? `${activeChurch.name} (${activeChurch.churchCode})`
            : 'No Active Church Selected'}
        </Text>
        <Text style={styles.memberName}>{m?.fullName || user.fullName || user.email}</Text>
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
          value={weddingVal ? new Date(weddingVal).toLocaleDateString('en-IN') : '—'}
        />
      </View>

      <Text style={styles.sectionTitle}>My Church Memberships ({allMemberships.length})</Text>
      {allMemberships.length === 0 ? (
        <View style={styles.infoBox}>
          <Text style={styles.emptyText}>No church memberships yet. Tap &ldquo;Join a Church&rdquo; below.</Text>
        </View>
      ) : (
        allMemberships.map((item) => {
          const isApproved = item.approvalStatus === 'APPROVED';
          const isActive = activeChurch?.id === item.church.id;
          return (
            <TouchableOpacity
              key={item.id}
              disabled={!isApproved}
              onPress={() => isApproved && switchChurch(item.church.id)}
              style={[styles.churchRow, isActive && styles.churchRowActive]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.churchName}>{item.church.name}</Text>
                <Text style={styles.churchMeta}>
                  {item.church.churchCode} • {item.membershipType}
                  {item.membershipNo ? ` • #${item.membershipNo}` : ''}
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  item.approvalStatus === 'APPROVED'
                    ? styles.badgeApproved
                    : item.approvalStatus === 'REJECTED'
                      ? styles.badgeRejected
                      : styles.badgePending,
                ]}
              >
                <Text style={styles.statusText}>{item.approvalStatus}</Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}

      <TouchableOpacity style={styles.menuBtn} onPress={() => router.push('/screens/join-church' as never)}>
        <Text style={styles.menuBtnText}>Join a Church (by Church ID)</Text>
        <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.menuBtn} onPress={() => router.push('/screens/about')}>
        <Text style={styles.menuBtnText}>About Church &amp; History</Text>
        <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.menuBtn} onPress={() => router.push('/screens/contact')}>
        <Text style={styles.menuBtnText}>Contact &amp; Location</Text>
        <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
      </TouchableOpacity>

      <View style={styles.selfCard}>
        <Text style={styles.selfTitle}>Birthday &amp; Anniversary Self-Service</Text>
        {submissionStatus?.status ? (
          <View style={{ backgroundColor: '#FEF9E7', padding: 8, borderRadius: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.navy }}>
              Status: {submissionStatus.status}
            </Text>
            {submissionStatus.reason ? (
              <Text style={{ fontSize: 12, color: '#B91C1C', marginTop: 2 }}>
                Feedback: {submissionStatus.reason}
              </Text>
            ) : null}
          </View>
        ) : null}
        <TouchableOpacity
          style={styles.selfToggle}
          onPress={async () => {
            const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.7 });
            if (!res.canceled && res.assets[0]?.uri) {
              try {
                const uploadedUrl = await uploadCelebrationPhoto(res.assets[0].uri);
                setProfilePhotoUri(uploadedUrl);
              } catch (err: unknown) {
                Alert.alert('Upload Failed', err instanceof Error ? err.message : 'Unable to upload photo.');
              }
            }
          }}
        >
          <Text style={styles.selfToggleText}>📷 {profilePhotoUri ? 'Change Profile Photo' : 'Upload Profile Photo'}</Text>
        </TouchableOpacity>
        {profilePhotoUri ? <Image source={{ uri: profilePhotoUri }} style={{ width: 64, height: 64, borderRadius: 32 }} /> : null}
        <TextInput
          style={styles.selfInput}
          placeholder="Date of Birth (YYYY-MM-DD)"
          placeholderTextColor={COLORS.textMuted}
          value={dobInput}
          onChangeText={setDobInput}
        />
        <TouchableOpacity
          style={styles.selfToggle}
          onPress={() => setIsMarried((v) => !v)}
        >
          <Text style={styles.selfToggleText}>
            {isMarried ? '☑ Married (திருமணமானவர்)' : '☐ Not Married'}
          </Text>
        </TouchableOpacity>
        {isMarried && (
          <>
            <TextInput
              style={styles.selfInput}
              placeholder="Spouse Name"
              placeholderTextColor={COLORS.textMuted}
              value={spouseInput}
              onChangeText={setSpouseInput}
            />
            <TextInput
              style={styles.selfInput}
              placeholder="Wedding Date (YYYY-MM-DD)"
              placeholderTextColor={COLORS.textMuted}
              value={annivInput}
              onChangeText={setAnnivInput}
            />
            <TouchableOpacity
              style={styles.selfToggle}
              onPress={async () => {
                const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.7 });
                if (!res.canceled && res.assets[0]?.uri) {
                  try {
                    const uploadedUrl = await uploadCelebrationPhoto(res.assets[0].uri);
                    setCouplePhotoUri(uploadedUrl);
                  } catch (err: unknown) {
                    Alert.alert('Upload Failed', err instanceof Error ? err.message : 'Unable to upload photo.');
                  }
                }
              }}
            >
              <Text style={styles.selfToggleText}>📷 {couplePhotoUri ? 'Change Couple Photo' : 'Upload Couple Photo'}</Text>
            </TouchableOpacity>
            {couplePhotoUri ? <Image source={{ uri: couplePhotoUri }} style={{ width: 80, height: 60, borderRadius: 8 }} /> : null}
          </>
        )}
        <AppButton
          title={submitting ? 'Submitting...' : 'Submit for Admin Approval'}
          disabled={submitting}
          onPress={async () => {
            setSubmitting(true);
            try {
              await apiFetch('/api/members/me/celebrations', {
                method: 'PUT',
                body: JSON.stringify({
                  profilePhoto: profilePhotoUri || undefined,
                  dob: dobInput.trim() || undefined,
                  isMarried,
                  spouseName: isMarried ? spouseInput.trim() || undefined : undefined,
                  weddingAnniversary: isMarried ? annivInput.trim() || undefined : undefined,
                  couplePhoto: isMarried ? couplePhotoUri || undefined : undefined,
                }),
              });
              Alert.alert('Submitted', 'Your celebration details have been submitted for Admin approval.');
            } catch (e: unknown) {
              Alert.alert('Error', e instanceof Error ? e.message : 'Failed to submit details.');
            } finally {
              setSubmitting(false);
            }
          }}
        />
      </View>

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
  selfCard: { backgroundColor: COLORS.white, borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border, gap: 10 },
  selfTitle: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  selfInput: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14, color: COLORS.text, backgroundColor: COLORS.bg },
  selfToggle: { paddingVertical: 4 },
  selfToggleText: { fontSize: 14, fontWeight: '600', color: COLORS.navy },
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
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.navy, marginBottom: 8 },
  emptyText: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center' },
  churchRow: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  churchRowActive: { borderColor: COLORS.gold, backgroundColor: '#FEFCE8' },
  churchName: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  churchMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeApproved: { backgroundColor: '#DCFCE7' },
  badgePending: { backgroundColor: '#FEF3C7' },
  badgeRejected: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 10, fontWeight: '700', color: COLORS.navy },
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
