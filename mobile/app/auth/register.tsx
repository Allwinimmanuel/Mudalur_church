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
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';

export default function MemberRegisterScreen() {
  const router = useRouter();
  const { signInWithToken } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSendOtp = async () => {
    setError('');
    if (!email.trim().includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      await apiFetch('/api/auth/email/send-registration-otp', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setOtpSent(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send registration OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    setError('');
    if (!fullName.trim() || !phone.trim() || !dateOfBirth.trim() || !otp.trim()) {
      setError('Full name, phone number, date of birth (YYYY-MM-DD), and OTP are required.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ token?: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          dateOfBirth: dateOfBirth.trim(),
          otp: otp.trim(),
        }),
      });
      if (res.token) {
        await signInWithToken(res.token);
        router.replace('/(tabs)');
      } else {
        setSuccess('Registration submitted! You can now log in.');
        setTimeout(() => router.replace('/auth/login'), 1500);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <Text style={styles.title}>Member Registration</Text>
      <Text style={styles.subtitle}>Register with your church-verified details</Text>

      <View style={styles.card}>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {success ? <Text style={styles.successText}>{success}</Text> : null}

        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          placeholder="Your Full Name"
          value={fullName}
          onChangeText={setFullName}
        />

        <Text style={styles.label}>Phone Number</Text>
        <TextInput
          style={styles.input}
          placeholder="+91 9876543210"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />

        <Text style={styles.label}>Date of Birth (YYYY-MM-DD)</Text>
        <TextInput
          style={styles.input}
          placeholder="1995-05-20"
          value={dateOfBirth}
          onChangeText={setDateOfBirth}
        />

        <Text style={styles.label}>Email Address</Text>
        <TextInput
          style={styles.input}
          placeholder="member@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        {!otpSent ? (
          <TouchableOpacity style={styles.primaryBtn} onPress={handleSendOtp} disabled={loading}>
            {loading ? <ActivityIndicator color={COLORS.navy} /> : <Text style={styles.primaryBtnText}>Send OTP</Text>}
          </TouchableOpacity>
        ) : (
          <>
            <Text style={styles.label}>Verification OTP</Text>
            <TextInput
              style={styles.input}
              placeholder="6-digit OTP"
              keyboardType="number-pad"
              value={otp}
              onChangeText={setOtp}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleRegister} disabled={loading}>
              {loading ? <ActivityIndicator color={COLORS.navy} /> : <Text style={styles.primaryBtnText}>Complete Registration</Text>}
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity style={styles.linkBtn} onPress={() => (router.canGoBack() ? router.back() : router.replace('/auth/login'))}>
          <Text style={styles.linkText}>Back to Login</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.navy },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.white, textAlign: 'center' },
  subtitle: { fontSize: 13, color: COLORS.goldLight, textAlign: 'center', marginBottom: 20, marginTop: 4 },
  card: { backgroundColor: COLORS.white, borderRadius: 20, padding: 20 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.navy, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 12, fontSize: 15, marginBottom: 14 },
  primaryBtn: { backgroundColor: COLORS.gold, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  primaryBtnText: { color: COLORS.navy, fontWeight: '700', fontSize: 15 },
  linkBtn: { marginTop: 14, alignItems: 'center' },
  linkText: { color: COLORS.navyLight, fontWeight: '600', fontSize: 14 },
  errorText: { backgroundColor: '#FEE2E2', color: COLORS.danger, padding: 10, borderRadius: 10, marginBottom: 12, fontSize: 13 },
  successText: { backgroundColor: '#DCFCE7', color: COLORS.success, padding: 10, borderRadius: 10, marginBottom: 12, fontSize: 13 },
});
