'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, ArrowRight, ArrowLeft, RefreshCw, UserPlus, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';

const STEP_LABELS = ['Personal', 'Contact', 'Preferences', 'Verify OTP', 'Review'];

export default function MemberRegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<number>(1);

  // Step 1: Personal
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'OTHER'>('MALE');
  const [dateOfBirth, setDateOfBirth] = useState('');

  // Step 2: Contact
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [address, setAddress] = useState('');

  // Step 3: Celebrations & Privacy
  const [weddingAnniversary, setWeddingAnniversary] = useState('');
  const [showBirthdayPublic, setShowBirthdayPublic] = useState(true);
  const [birthdayGreetingConsent, setBirthdayGreetingConsent] = useState(true);
  const [showAnniversaryPublic, setShowAnniversaryPublic] = useState(false);
  const [anniversaryGreetingConsent, setAnniversaryGreetingConsent] = useState(true);

  // Step 4: OTP
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [otpSent, setOtpSent] = useState(false);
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
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const nextStep = () => {
    setError('');
    if (step === 1 && !fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (step === 2) {
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!phone.trim() || phone.trim().length < 8) {
        setError('Please enter a valid mobile number.');
        return;
      }
    }
    if (step === 4 && otp.join('').length !== 6) {
      setError('Please enter the 6-digit OTP sent to your email.');
      return;
    }
    setStep((s) => Math.min(5, s + 1));
  };

  const prevStep = () => {
    setError('');
    setStep((s) => Math.max(1, s - 1));
  };

  const handleSendOtp = async () => {
    setError('');
    setSuccess('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address in Step 2.');
      return;
    }
    setSending(true);
    try {
      await api.post('/auth/email/send-otp', { email: cleanEmail });
      setOtpSent(true);
      setSuccess(`6-digit OTP sent to ${cleanEmail}`);
      startCountdown(60);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Failed to send OTP. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleSubmit = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/email/register', {
        email: email.trim().toLowerCase(),
        otp: otp.join(''),
        fullName: fullName.trim(),
        phone: phone.trim(),
        gender,
        village: village.trim() || 'Mudalur',
        address: address.trim(),
        dateOfBirth: dateOfBirth || undefined,
        weddingAnniversary: weddingAnniversary || undefined,
        showBirthdayPublic,
        birthdayGreetingConsent,
        showAnniversaryPublic,
        anniversaryGreetingConsent,
      });
      if (res.data?.token) {
        localStorage.setItem('csim_token', res.data.token);
      }
      router.push('/member');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Registration failed. Please check your OTP and details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 pb-24">
      <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B1F3A] to-[#1D4E89] text-white p-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl">
              <UserPlus className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <div>
              <h1 className="text-xl font-bold">New Member Registration</h1>
              <p className="text-xs text-blue-100">C.S.I. St. Michael &amp; All Angels Church, Mudalur</p>
            </div>
          </div>

          {/* Stepper */}
          <div className="mt-5 flex items-center justify-between gap-1">
            {STEP_LABELS.map((label, idx) => {
              const num = idx + 1;
              const active = step === num;
              const done = step > num;
              return (
                <div key={label} className="flex-1 text-center">
                  <div
                    className={`h-1.5 rounded-full mb-1.5 transition ${
                      done ? 'bg-[#D4AF37]' : active ? 'bg-white' : 'bg-white/25'
                    }`}
                  />
                  <span className={`text-[10px] sm:text-xs font-medium ${active || done ? 'text-white' : 'text-blue-200/70'}`}>
                    {num}. {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-medium">
              {success}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[#0B1F3A]">Step 1: Personal Information</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE' | 'OTHER')}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[#0B1F3A]">Step 2: Contact Information</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email Address *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Village / Area</label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="Mudalur"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Residential Address</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, Door No."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[#0B1F3A]">Step 3: Celebrations &amp; Privacy</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Wedding Anniversary (Optional)</label>
                <input
                  type="date"
                  value={weddingAnniversary}
                  onChange={(e) => setWeddingAnniversary(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                />
              </div>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 min-h-[44px]">
                <input type="checkbox" checked={showBirthdayPublic} onChange={(e) => setShowBirthdayPublic(e.target.checked)} className="w-4 h-4" />
                <span>Show my birthday (day &amp; month only) on church wishes</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 min-h-[44px]">
                <input type="checkbox" checked={birthdayGreetingConsent} onChange={(e) => setBirthdayGreetingConsent(e.target.checked)} className="w-4 h-4" />
                <span>Receive birthday greeting emails from the church</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 min-h-[44px]">
                <input type="checkbox" checked={showAnniversaryPublic} onChange={(e) => setShowAnniversaryPublic(e.target.checked)} className="w-4 h-4" />
                <span>Show wedding anniversary on church wishes</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 min-h-[44px]">
                <input type="checkbox" checked={anniversaryGreetingConsent} onChange={(e) => setAnniversaryGreetingConsent(e.target.checked)} className="w-4 h-4" />
                <span>Receive anniversary greeting emails from the church</span>
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[#0B1F3A]">Step 4: Email OTP Verification</h2>
              <p className="text-xs text-slate-600">
                We will send a 6-digit verification code to <strong>{email}</strong>.
              </p>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={sending || countdown > 0}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D4E89] hover:bg-[#163C6B] disabled:opacity-50 text-white text-sm font-semibold transition"
              >
                {otpSent ? <RefreshCw className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
                <span>
                  {sending ? 'Sending OTP...' : countdown > 0 ? `Resend OTP in ${countdown}s` : otpSent ? 'Resend OTP' : 'Send Verification OTP'}
                </span>
              </button>

              <div className="flex justify-between gap-2 pt-2">
                {otp.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => { otpRefs.current[idx] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    className="w-11 h-12 text-center text-lg font-bold rounded-xl border border-slate-300 text-slate-900 bg-white focus:ring-2 focus:ring-[#1D4E89]"
                  />
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-[#0B1F3A] flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Step 5: Review &amp; Submit
              </h2>
              <div className="bg-slate-50 rounded-xl p-4 text-sm space-y-1.5 border border-slate-200">
                <div><span className="text-slate-500">Name:</span> <strong>{fullName}</strong></div>
                <div><span className="text-slate-500">Gender:</span> <strong>{gender}</strong></div>
                <div><span className="text-slate-500">Email:</span> <strong>{email}</strong></div>
                <div><span className="text-slate-500">Mobile:</span> <strong>{phone}</strong></div>
                <div><span className="text-slate-500">Village:</span> <strong>{village || 'Mudalur'}</strong></div>
              </div>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="w-full min-h-[44px] py-3 rounded-xl bg-[#0B1F3A] hover:bg-[#163C6B] disabled:opacity-50 text-white font-semibold text-sm transition"
              >
                {submitting ? 'Submitting Registration...' : 'Complete Registration'}
              </button>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            {step > 1 ? (
              <button
                type="button"
                onClick={prevStep}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <Link href="/login" className="text-xs font-semibold text-[#1D4E89] hover:underline">
                Already a member? Login
              </Link>
            )}

            {step < 5 && (
              <button
                type="button"
                onClick={nextStep}
                className="inline-flex items-center gap-1.5 px-5 py-2 min-h-[44px] rounded-xl bg-[#D4AF37] hover:bg-[#C29B27] text-[#0B1F3A] text-sm font-bold transition"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
