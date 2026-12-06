import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { COLORS } from '../../src/theme/colors';
import { apiFetch } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';

async function completeInvitationJoin(
  invitationCode: string,
  email: string,
  emailOtp: string,
  phone: string,
  phoneOtp: string,
  fullName: string
) {
  return apiFetch<{ token: string }>(
    `/api/invitations/complete-join/${encodeURIComponent(invitationCode)}`,
    {
      method: 'POST',
      body: JSON.stringify({ email, emailOtp, phone, phoneOtp, fullName }),
    }
  );
}

async function requestEmailOtp(invitationCode: string, email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail?.includes('@')) {
    throw new Error('Please enter your registered email address.');
  }
  const endpoint = invitationCode
    ? `/api/invitations/${encodeURIComponent(invitationCode)}/send-email-otp`
    : '/api/auth/email/send-otp';
  await apiFetch(endpoint, {
    method: 'POST',
    body: JSON.stringify({ email: normalizedEmail }),
  });
}

async function verifyLoginOtp(values: {
  invitationCode: string;
  email: string;
  emailOtp: string;
  phone: string;
  phoneOtp: string;
  fullName: string;
}): Promise<string> {
  const emailOtp = values.emailOtp.trim();
  if (emailOtp.length < 6) throw new Error('Please enter the 6-digit OTP.');
  if (values.invitationCode && (!values.phone.trim() || values.phoneOtp.trim().length < 6)) {
    throw new Error('Enter your mobile number and the 6-digit SMS OTP.');
  }

  const normalizedEmail = values.email.trim().toLowerCase();
  const result = values.invitationCode
    ? await completeInvitationJoin(
        values.invitationCode,
        normalizedEmail,
        emailOtp,
        values.phone.trim(),
        values.phoneOtp.trim(),
        values.fullName.trim()
      )
    : await apiFetch<{ token: string }>('/api/auth/email/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail, otp: emailOtp }),
      });
  if (!result.token) throw new Error('No session token returned.');
  return result.token;
}

async function requestPhoneOtp(phone: string): Promise<void> {
  if (!phone.trim()) throw new Error('Please enter your mobile number.');
  await apiFetch('/api/auth/phone/send-otp', {
    method: 'POST',
    body: JSON.stringify({ phone: phone.trim() }),
  });
}

function EmailStep({
  invitationCode,
  email,
  setEmail,
  loading,
  onSendOtp,
}: Readonly<{
  invitationCode: string;
  email: string;
  setEmail: React.Dispatch<React.SetStateAction<string>>;
  loading: boolean;
  onSendOtp: () => void;
}>) {
  return (
    <>
      <Text style={styles.label}>{invitationCode ? 'Invitation Email Address' : 'Registered Email Address'}</Text>
      <TextInput
        style={styles.input}
        placeholder="member@example.com"
        placeholderTextColor={COLORS.textMuted}
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <TouchableOpacity style={styles.primaryBtn} onPress={onSendOtp} disabled={loading}>
        {loading ? (
          <ActivityIndicator color={COLORS.navy} />
        ) : (
          <Text style={styles.primaryBtnText}>Send Verification Code</Text>
        )}
      </TouchableOpacity>
    </>
  );
}

function OtpStep({
  invitationCode,
  otp,
  setOtp,
  fullName,
  setFullName,
  phone,
  onPhoneChange,
  phoneOtp,
  setPhoneOtp,
  phoneOtpSent,
  loading,
  onSendPhoneOtp,
  onVerifyOtp,
  onChangeEmail,
}: Readonly<{
  invitationCode: string;
  otp: string;
  setOtp: React.Dispatch<React.SetStateAction<string>>;
  fullName: string;
  setFullName: React.Dispatch<React.SetStateAction<string>>;
  phone: string;
  onPhoneChange: (value: string) => void;
  phoneOtp: string;
  setPhoneOtp: React.Dispatch<React.SetStateAction<string>>;
  phoneOtpSent: boolean;
  loading: boolean;
  onSendPhoneOtp: () => void;
  onVerifyOtp: () => void;
  onChangeEmail: () => void;
}>) {
  return (
    <>
      <Text style={styles.label}>{invitationCode ? 'Email Verification OTP' : 'Enter 6-Digit OTP'}</Text>
      <TextInput
        style={[styles.input, styles.otpInput]}
        placeholder="123456"
        placeholderTextColor={COLORS.textMuted}
        keyboardType="number-pad"
        maxLength={6}
        value={otp}
        onChangeText={setOtp}
      />
      {invitationCode ? (
        <>
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Your Full Name"
            placeholderTextColor={COLORS.textMuted}
            value={fullName}
            onChangeText={setFullName}
          />
          <Text style={styles.label}>Mobile Number</Text>
          <TextInput
            style={styles.input}
            placeholder="+91 9876543210"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={onPhoneChange}
          />
          <TouchableOpacity
            style={[styles.primaryBtn, styles.secondaryBtn]}
            onPress={onSendPhoneOtp}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.navy} />
            ) : (
              <Text style={styles.primaryBtnText}>Send SMS Verification Code</Text>
            )}
          </TouchableOpacity>
          {phoneOtpSent ? (
            <>
              <Text style={[styles.label, styles.phoneOtpLabel]}>SMS Verification OTP</Text>
              <TextInput
                style={[styles.input, styles.otpInput]}
                placeholder="123456"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                value={phoneOtp}
                onChangeText={setPhoneOtp}
              />
            </>
          ) : null}
        </>
      ) : null}
      <TouchableOpacity style={styles.primaryBtn} onPress={onVerifyOtp} disabled={loading}>
        {loading ? (
          <ActivityIndicator color={COLORS.navy} />
        ) : (
          <Text style={styles.primaryBtnText}>{invitationCode ? 'Verify & Join Church' : 'Verify & Login'}</Text>
        )}
      </TouchableOpacity>
      <TouchableOpacity style={styles.linkBtn} onPress={onChangeEmail}>
        <Text style={styles.linkText}>Change Email</Text>
      </TouchableOpacity>
    </>
  );
}

export default function MemberLoginScreen() {
  const router = useRouter();
  const { invitationCode: rawInvitationCode } = useLocalSearchParams<{ invitationCode?: string }>();
  const invitationCode = String(rawInvitationCode || '').trim().toUpperCase();
  const { signInWithToken } = useAuth();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSendOtp = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await requestEmailOtp(invitationCode, email);
      setStep('otp');
      setInfo('A 6-digit verification code has been sent to your email.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const token = await verifyLoginOtp({
        invitationCode,
        email,
        emailOtp: otp,
        phone,
        phoneOtp,
        fullName,
      });
      await signInWithToken(token);
      router.replace('/(tabs)');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneOtp = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await requestPhoneOtp(phone);
      setPhoneOtpSent(true);
      setPhoneOtp('');
      setInfo('A 6-digit SMS verification code has been sent to your mobile number.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send SMS OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Image source={require('../../assets/images/icon.png')} style={styles.logo} />
          <Text style={styles.title}>Member Login</Text>
          <Text style={styles.subtitle}>Church Connect</Text>
        </View>

        <View style={styles.card}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          {info ? <Text style={styles.infoText}>{info}</Text> : null}

          {step === 'email' ? (
            <EmailStep
              invitationCode={invitationCode}
              email={email}
              setEmail={setEmail}
              loading={loading}
              onSendOtp={handleSendOtp}
            />
          ) : (
            <OtpStep
              invitationCode={invitationCode}
              otp={otp}
              setOtp={setOtp}
              fullName={fullName}
              setFullName={setFullName}
              phone={phone}
              onPhoneChange={(value) => {
                setPhone(value);
                setPhoneOtp('');
                setPhoneOtpSent(false);
              }}
              phoneOtp={phoneOtp}
              setPhoneOtp={setPhoneOtp}
              phoneOtpSent={phoneOtpSent}
              loading={loading}
              onSendPhoneOtp={handleSendPhoneOtp}
              onVerifyOtp={handleVerifyOtp}
              onChangeEmail={() => {
                setStep('email');
                setOtp('');
                setError('');
              }}
            />
          )}

          {!invitationCode ? (
            <>
              <View style={styles.divider} />
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => router.push('/auth/register')}
              >
                <Text style={styles.linkText}>New Church Member? Register Here</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.navy },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  header: { alignItems: 'center', marginBottom: 24 },
  logo: { width: 76, height: 76, borderRadius: 20, marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.white },
  subtitle: { fontSize: 13, color: COLORS.goldLight, marginTop: 4, textAlign: 'center' },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.navy, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
    marginBottom: 16,
  },
  otpInput: { textAlign: 'center', letterSpacing: 6, fontSize: 20, fontWeight: '700' },
  primaryBtn: {
    backgroundColor: COLORS.gold,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryBtn: { marginBottom: 16 },
  phoneOtpLabel: { marginTop: 2 },
  primaryBtnText: { color: COLORS.navy, fontWeight: '700', fontSize: 15 },
  linkBtn: { marginTop: 14, alignItems: 'center' },
  linkText: { color: COLORS.navyLight, fontWeight: '600', fontSize: 14 },
  divider: { height: 1, backgroundColor: COLORS.border, marginTop: 18 },
  errorText: {
    backgroundColor: '#FEE2E2',
    color: COLORS.danger,
    padding: 10,
    borderRadius: 10,
    fontSize: 13,
    marginBottom: 12,
  },
  infoText: {
    backgroundColor: '#DCFCE7',
    color: COLORS.success,
    padding: 10,
    borderRadius: 10,
    fontSize: 13,
    marginBottom: 12,
  },
});
