import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, TextInput, Alert, Image, Modal } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { apiFetch, getStoredToken } from '../../src/api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://mudalur-church.onrender.com';

async function uploadCelebrationPhoto(localUri: string): Promise<string> {
  const token = await getStoredToken();
  const form = new FormData();
  form.append('photo', { uri: localUri, name: `photo-${Date.now()}.jpg`, type: 'image/jpeg' } as any);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/api/members/me/celebrations/photo`);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}') as { url?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          resolve(data.url);
        } else {
          reject(new Error(data.error || `Photo upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error('Invalid server response during upload'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during photo upload'));
    xhr.send(form);
  });
}
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { useAuth } from '../../src/context/AuthContext';
import { useChurch } from '../../src/context/ChurchContext';
import { AppButton } from '../../src/components/UI';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, refreshMe, logout } = useAuth();
  const { allMemberships, activeChurch, switchChurch, refreshMemberships } = useChurch();
  const [dobInput, setDobInput] = useState('');
  const [isMarried, setIsMarried] = useState(false);
  const [spouseInput, setSpouseInput] = useState('');
  const [annivInput, setAnnivInput] = useState('');
  const [profilePhotoUri, setProfilePhotoUri] = useState('');
  const [couplePhotoUri, setCouplePhotoUri] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState<'dob' | 'anniv' | null>(null);
  const [pickerYear, setPickerYear] = useState(1995);
  const [pickerMonth, setPickerMonth] = useState(1);
  const [pickerDay, setPickerDay] = useState(1);

  const openDatePicker = (target: 'dob' | 'anniv', currentVal: string) => {
    const match = currentVal.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      setPickerYear(Number(match[1]));
      setPickerMonth(Number(match[2]));
      setPickerDay(Number(match[3]));
    } else {
      setPickerYear(target === 'dob' ? 1995 : 2020);
      setPickerMonth(1);
      setPickerDay(1);
    }
    setDatePickerTarget(target);
  };
  const [submissionStatus, setSubmissionStatus] = useState<{ status?: string; reason?: string | null } | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      if (!user) return;
      refreshMe().catch(() => {});
      apiFetch<{ submission?: { action: string; details?: string } | null }>('/api/members/me/celebrations')
        .then((res) => {
          if (!res.submission) return;
          const parsed = JSON.parse(res.submission.details || '{}') as { status?: string; reason?: string | null };
          setSubmissionStatus({ status: parsed.status || 'PENDING_APPROVAL', reason: parsed.reason || null });
          if (parsed.status === 'CORRECTION_REQUESTED') {
            Alert.alert(
              'Correction Requested (திருத்தம் தேவை)',
              parsed.reason
                ? `Admin Feedback: ${parsed.reason}\n\nதயவுசெய்து சரிசெய்து மீண்டும் Submit செய்யவும்.`
                : 'Admin has requested a correction. Please update and re-submit.'
            );
          }
        })
        .catch(() => {});
    }, [user])
  );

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
  const weddingVal = (m as { anniversary?: { anniversaryDate?: string | null } } | undefined)?.anniversary?.anniversaryDate || m?.weddingAnniversary || m?.weddingDate;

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
        {(submissionStatus?.status || m?.dateOfBirth || weddingVal) ? (
          <View style={{ backgroundColor: '#FEF9E7', padding: 8, borderRadius: 8, gap: 4 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.navy }}>
              Birthday Status: {m?.dateOfBirth ? 'APPROVED' : (submissionStatus?.status === 'APPROVED' ? 'NOT_SUBMITTED' : (submissionStatus?.status || 'NOT_SUBMITTED'))}
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.navy }}>
              Anniversary Status: {weddingVal ? 'APPROVED' : (submissionStatus?.status === 'APPROVED' ? 'NOT_SUBMITTED' : (submissionStatus?.status || 'NOT_SUBMITTED'))}
            </Text>
            {submissionStatus?.reason ? (
              <Text style={{ fontSize: 12, color: '#B91C1C', marginTop: 2 }}>
                Feedback: {submissionStatus.reason}
              </Text>
            ) : null}
          </View>
        ) : null}
        <TouchableOpacity
          style={{
            backgroundColor: '#EEF2FF',
            borderWidth: 1,
            borderColor: COLORS.navy,
            borderRadius: 10,
            paddingVertical: 10,
            paddingHorizontal: 14,
            alignItems: 'center',
          }}
          onPress={async () => {
            const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.7 });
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
          <Text style={{ color: COLORS.navy, fontWeight: '700', fontSize: 14 }}>
            {profilePhotoUri ? '✅ Profile Photo Uploaded ✓ (Tap to Change)' : '📷 Upload Profile Photo'}
          </Text>
        </TouchableOpacity>
        {profilePhotoUri ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Image source={{ uri: profilePhotoUri }} style={{ width: 64, height: 64, borderRadius: 32 }} />
            <TouchableOpacity
              onPress={() => setProfilePhotoUri('')}
              style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#dc2626' }}
            >
              <Text style={{ color: '#dc2626', fontSize: 12, fontWeight: '600' }}>Remove</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        <TouchableOpacity
          style={[styles.selfInput, { justifyContent: 'center' }]}
          onPress={() => openDatePicker('dob', dobInput)}
        >
          <Text style={{ color: dobInput ? COLORS.text : COLORS.textMuted, fontSize: 14 }}>
            📅 {dobInput ? `Date of Birth: ${dobInput}` : 'Select Date of Birth (Calendar)'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.selfToggle}
          onPress={() => setIsMarried((v) => !v)}
        >
          <Text style={styles.selfToggleText}>
            {isMarried ? '☑ Married (திருமணமானவர்)' : '☐ Married? (திருமணமானவரா?)'}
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
            <TouchableOpacity
              style={[styles.selfInput, { justifyContent: 'center' }]}
              onPress={() => openDatePicker('anniv', annivInput)}
            >
              <Text style={{ color: annivInput ? COLORS.text : COLORS.textMuted, fontSize: 14 }}>
                📅 {annivInput ? `Wedding Date: ${annivInput}` : 'Select Wedding Date (Calendar)'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                backgroundColor: '#EEF2FF',
                borderWidth: 1,
                borderColor: COLORS.navy,
                borderRadius: 10,
                paddingVertical: 10,
                paddingHorizontal: 14,
                alignItems: 'center',
              }}
              onPress={async () => {
                const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.7 });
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
              <Text style={{ color: COLORS.navy, fontWeight: '700', fontSize: 14 }}>
                {couplePhotoUri ? '✅ Couple Photo Uploaded ✓ (Tap to Change)' : '📷 Upload Couple Photo'}
              </Text>
            </TouchableOpacity>
            {couplePhotoUri ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Image source={{ uri: couplePhotoUri }} style={{ width: 80, height: 60, borderRadius: 8 }} />
                <TouchableOpacity
                  onPress={() => setCouplePhotoUri('')}
                  style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#dc2626' }}
                >
                  <Text style={{ color: '#dc2626', fontSize: 12, fontWeight: '600' }}>Remove</Text>
                </TouchableOpacity>
              </View>
            ) : null}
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
        {submissionStatus?.status === 'CORRECTION_REQUESTED' ? (
          <View style={{ gap: 8, marginTop: 8 }}>
            <AppButton
              title={submitting ? 'Submitting...' : 'Resubmit Birthday Only'}
              disabled={submitting}
              onPress={async () => {
                setSubmitting(true);
                try {
                  await apiFetch('/api/members/me/celebrations', {
                    method: 'PUT',
                    body: JSON.stringify({
                      category: 'BIRTHDAY',
                      profilePhoto: profilePhotoUri || undefined,
                      dob: dobInput.trim() || undefined,
                      isMarried,
                    }),
                  });
                  Alert.alert('Submitted', 'Your Birthday details have been resubmitted for Admin approval.');
                } catch (e: unknown) {
                  Alert.alert('Error', e instanceof Error ? e.message : 'Failed to resubmit Birthday.');
                } finally {
                  setSubmitting(false);
                }
              }}
            />
            {isMarried ? (
              <AppButton
                title={submitting ? 'Submitting...' : 'Resubmit Anniversary Only'}
                disabled={submitting}
                onPress={async () => {
                  setSubmitting(true);
                  try {
                    await apiFetch('/api/members/me/celebrations', {
                      method: 'PUT',
                      body: JSON.stringify({
                        category: 'ANNIVERSARY',
                        isMarried: true,
                        spouseName: spouseInput.trim() || undefined,
                        weddingAnniversary: annivInput.trim() || undefined,
                        couplePhoto: couplePhotoUri || undefined,
                      }),
                    });
                    Alert.alert('Submitted', 'Your Anniversary details have been resubmitted for Admin approval.');
                  } catch (e: unknown) {
                    Alert.alert('Error', e instanceof Error ? e.message : 'Failed to resubmit Anniversary.');
                  } finally {
                    setSubmitting(false);
                  }
                }}
              />
            ) : null}
          </View>
        ) : null}
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
      <Modal visible={datePickerTarget !== null} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 20, gap: 14 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.navy }}>
              {datePickerTarget === 'dob' ? 'Select Date of Birth' : 'Select Wedding Date'}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.textMuted }}>Year</Text>
                <TouchableOpacity onPress={() => setPickerYear((y) => Math.min(2026, y + 1))}><Text style={{ fontSize: 18 }}>▲</Text></TouchableOpacity>
                <Text style={{ fontSize: 16, fontWeight: '700' }}>{pickerYear}</Text>
                <TouchableOpacity onPress={() => setPickerYear((y) => Math.max(1920, y - 1))}><Text style={{ fontSize: 18 }}>▼</Text></TouchableOpacity>
              </View>
              <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.textMuted }}>Month</Text>
                <TouchableOpacity onPress={() => setPickerMonth((m) => (m === 12 ? 1 : m + 1))}><Text style={{ fontSize: 18 }}>▲</Text></TouchableOpacity>
                <Text style={{ fontSize: 16, fontWeight: '700' }}>{String(pickerMonth).padStart(2, '0')}</Text>
                <TouchableOpacity onPress={() => setPickerMonth((m) => (m === 1 ? 12 : m - 1))}><Text style={{ fontSize: 18 }}>▼</Text></TouchableOpacity>
              </View>
              <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.textMuted }}>Day</Text>
                <TouchableOpacity onPress={() => setPickerDay((d) => (d === 31 ? 1 : d + 1))}><Text style={{ fontSize: 18 }}>▲</Text></TouchableOpacity>
                <Text style={{ fontSize: 16, fontWeight: '700' }}>{String(pickerDay).padStart(2, '0')}</Text>
                <TouchableOpacity onPress={() => setPickerDay((d) => (d === 1 ? 31 : d - 1))}><Text style={{ fontSize: 18 }}>▼</Text></TouchableOpacity>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{ flex: 1, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center' }}
                onPress={() => setDatePickerTarget(null)}
              >
                <Text style={{ fontWeight: '600', color: COLORS.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, padding: 12, borderRadius: 10, backgroundColor: COLORS.navy, alignItems: 'center' }}
                onPress={() => {
                  const formatted = `${pickerYear}-${String(pickerMonth).padStart(2, '0')}-${String(pickerDay).padStart(2, '0')}`;
                  if (datePickerTarget === 'dob') setDobInput(formatted);
                  else setAnnivInput(formatted);
                  setDatePickerTarget(null);
                }}
              >
                <Text style={{ fontWeight: '700', color: '#fff' }}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
