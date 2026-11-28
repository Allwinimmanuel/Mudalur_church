'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, ArrowRight, RefreshCw, UserPlus } from 'lucide-react';
import { api } from '@/lib/api';

type Step = 'EMAIL' | 'OTP' | 'DETAILS';

export default function MemberRegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('EMAIL');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'OTHER'>('MALE');
  const [village, setVillage] = useState('');
  const [address, setAddress] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [weddingAnniversary, setWeddingAnniversary] = useState('');
  const [showBirthdayPublic, setShowBirthdayPublic] = useState(true);
  const [birthdayGreetingConsent, setBirthdayGreetingConsent] = useState(true);
  const [showAnniversaryPublic, setShowAnniversaryPublic] = useState(false);
  const [anniversaryGreetingConsent, setAnniversaryGreetingConsent] = useState(true);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [countdown, setCountdown] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const startCountdown = useCallback((sec = 60) => {
    setCountdown(sec);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) { clearInterval(timerRef.current!); return 0; }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSending(true);
    try {
      const res = await api.post('/auth/email/send-registration-otp', { email: cleanEmail });
      setEmail(cleanEmail);
      startCountdown(60);
      setStep('OTP');
      setSuccess(res.data?.message || `Verification code sent to ${cleanEmail}`);
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { error?: string } } };
      setError(errObj?.response?.data?.error || 'Failed to send verification email.');
    } finally {
      setSending(false);
    }
  };

  const handleOtpChange = (idx: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const updated = [...otp];
    updated[idx] = val.slice(-1);
    setOtp(updated);
    if (val && idx < 5) otpRefs.current[idx + 1]?.focus();
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) otpRefs.current[idx - 1]?.focus();
  };

  const handleProceedToDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (otp.join('').length !== 6) {
      setError('Please enter all 6 digits.');
      return;
    }
    setSuccess('Email OTP entered. Complete your member details below.');
    setStep('DETAILS');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/register', {
        email: email.trim().toLowerCase(),
        otp: otp.join(''),
        fullName,
        phone,
        gender,
        village,
        address,
        dateOfBirth,
        weddingAnniversary: weddingAnniversary || undefined,
        showBirthdayPublic,
        birthdayGreetingConsent,
        showAnniversaryPublic,
        anniversaryGreetingConsent,
      });
      localStorage.setItem('csim_token', res.data.token);
      localStorage.setItem('csim_user', JSON.stringify(res.data.user));
      router.push(res.data.redirectTo || '/member');
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { error?: string } } };
      setError(errObj?.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    setOtp(['', '', '', '', '', '']);
    setError('');
    setSuccess('');
    setSending(true);
    try {
      const res = await api.post('/auth/email/send-registration-otp', { email: email.trim().toLowerCase() });
      startCountdown(60);
      setSuccess(res.data?.message || `New verification code sent to ${email}`);
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { error?: string } } };
      setError(errObj?.response?.data?.error || 'Resend failed. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12 bg-[#F8F5EE]">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border-2 border-[#D4AF37]/40 overflow-hidden">
        <div className="p-6 text-center bg-[#0B1F3A]">
          <div className="w-14 h-14 rounded-full bg-[#D4AF37]/20 border-2 border-[#D4AF37] flex items-center justify-center mx-auto mb-3 text-[#D4AF37]">
            <UserPlus className="w-7 h-7" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#D4AF37] mb-1">
            C.S.I. Mudalur Church
          </div>
          <h1 className="text-xl font-serif font-bold text-white">Member Registration</h1>
          <p className="text-xs text-white/60 mt-1">Email Verification Required</p>
        </div>

        <div className="p-8">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              ⚠ {error}
            </div>
          )}
          {success && (
            <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">
              ✓ {success}
            </div>
          )}

          {step === 'EMAIL' && (
            <form onSubmit={handleSendOtp} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-2 uppercase tracking-wider">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-3 text-[#0B1F3A]/40" />
                  <input
                    type="email"
                    required
                    placeholder="member@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-[#D4AF37]/50 rounded-lg text-sm bg-white text-[#0B1F3A] placeholder:text-[#0B1F3A]/40 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={sending || !email.trim()}
                className="w-full flex items-center justify-center gap-2 bg-[#0B1F3A] text-white py-3 rounded-xl font-semibold hover:bg-[#132f57] transition-all disabled:opacity-50"
              >
                {sending ? <><RefreshCw className="w-4 h-4 animate-spin" /> Sending OTP...</> : <><ArrowRight className="w-4 h-4" /> Send OTP</>}
              </button>
            </form>
          )}

          {step === 'OTP' && (
            <form onSubmit={handleProceedToDetails} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-2 uppercase tracking-wider">
                  Enter 6-Digit OTP
                </label>
                <p className="text-xs text-[#0B1F3A]/60 mb-3">Sent to <strong>{email}</strong></p>
                <div className="flex gap-2 justify-center">
                  {otp.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => { otpRefs.current[idx] = el; }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      className="w-11 h-14 text-center text-xl font-bold border-2 rounded-xl focus:outline-none focus:border-[#D4AF37] bg-[#F8F5EE] text-[#0B1F3A]"
                    />
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={otp.join('').length < 6}
                className="w-full bg-[#D4AF37] text-[#0B1F3A] py-3 rounded-xl font-bold hover:bg-[#e5c252] transition-all disabled:opacity-50"
              >
                Continue to Registration
              </button>
              <div className="flex items-center justify-between text-xs text-[#0B1F3A]/70">
                <button type="button" onClick={() => { setStep('EMAIL'); setOtp(['','','','','','']); setError(''); setSuccess(''); }} className="hover:underline">
                  ← Change Email
                </button>
                <button type="button" onClick={handleResend} disabled={countdown > 0 || sending} className="flex items-center gap-1 hover:underline disabled:opacity-50">
                  <RefreshCw className="w-3 h-3" />
                  {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          {step === 'DETAILS' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1 uppercase">Full Name</label>
                <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 border border-[#D4AF37]/50 rounded-lg text-sm text-[#0B1F3A] bg-white" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1 uppercase">Mobile Number</label>
                <input type="tel" required placeholder="9876543210" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 border border-[#D4AF37]/50 rounded-lg text-sm text-[#0B1F3A] bg-white" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1 uppercase">Gender</label>
                <select value={gender} onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE' | 'OTHER')} className="w-full px-3 py-2 border border-[#D4AF37]/50 rounded-lg text-sm text-[#0B1F3A] bg-white">
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1 uppercase">Date of Birth *</label>
                <input type="date" required max={new Date().toISOString().split('T')[0]} value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="w-full px-3 py-2 border border-[#D4AF37]/50 rounded-lg text-sm text-[#0B1F3A] bg-white" />
                <p className="text-[11px] text-[#0B1F3A]/60 mt-1">Collected to celebrate church members&apos; birthdays.</p>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1 uppercase">Wedding Anniversary (Optional)</label>
                <input type="date" value={weddingAnniversary} onChange={(e) => setWeddingAnniversary(e.target.value)} className="w-full px-3 py-2 border border-[#D4AF37]/50 rounded-lg text-sm text-[#0B1F3A] bg-white" />
              </div>
              <div className="space-y-2 pt-1 text-xs text-[#0B1F3A]">
                <label className="flex items-center gap-2"><input type="checkbox" checked={showBirthdayPublic} onChange={(e) => setShowBirthdayPublic(e.target.checked)} /> Show my name on the church birthday list</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={birthdayGreetingConsent} onChange={(e) => setBirthdayGreetingConsent(e.target.checked)} /> Receive birthday greetings from the church</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={showAnniversaryPublic} onChange={(e) => setShowAnniversaryPublic(e.target.checked)} /> Show my wedding anniversary on the church list</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={anniversaryGreetingConsent} onChange={(e) => setAnniversaryGreetingConsent(e.target.checked)} /> Receive wedding anniversary greetings</label>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1 uppercase">Village</label>
                <input type="text" value={village} onChange={(e) => setVillage(e.target.value)} className="w-full px-3 py-2 border border-[#D4AF37]/50 rounded-lg text-sm text-[#0B1F3A] bg-white" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1 uppercase">Address</label>
                <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 border border-[#D4AF37]/50 rounded-lg text-sm text-[#0B1F3A] bg-white" />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#0B1F3A] text-white py-3 rounded-xl font-semibold hover:bg-[#132f57] transition-all disabled:opacity-50"
              >
                {submitting ? 'Registering...' : 'Complete Registration'}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-gray-100 text-center text-xs text-[#0B1F3A]/70">
            Already registered?{' '}
            <Link href="/login" className="font-semibold text-[#0B1F3A] hover:text-[#B8860B] underline">
              Member Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
