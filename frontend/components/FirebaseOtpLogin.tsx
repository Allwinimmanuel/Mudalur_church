'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Phone, ArrowRight, RefreshCw, ChevronDown, LogIn } from 'lucide-react';
import { sendFirebaseOtp, verifyFirebaseOtp, formatPhone, validateIndianPhone } from '@/lib/firebaseAuth';
import { ConfirmationResult } from 'firebase/auth';
import { api } from '@/lib/api';

type Step = 'PHONE' | 'OTP';
type Mode = 'MEMBER' | 'ADMIN';

export function FirebaseOtpLogin({ mode = 'MEMBER' }: { mode?: Mode }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>('PHONE');
  const [countryCode, setCountryCode] = useState('+91');
  const [rawPhone, setRawPhone] = useState('');
  const [formattedPhone, setFormattedPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [confirmResult, setConfirmResult] = useState<ConfirmationResult | null>(null);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [countdown, setCountdown] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const isFirebaseConfigured = !!(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY !== '' &&
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN !== ''
  );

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
    const phone = formatPhone(rawPhone, countryCode);

    if (!validateIndianPhone(phone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setFormattedPhone(phone);
    setSending(true);

    try {
      if (isFirebaseConfigured) {
        // Real Firebase SMS OTP
        const result = await sendFirebaseOtp(phone, 'recaptcha-container');
        setConfirmResult(result);
        startCountdown(60);
        setStep('OTP');
        setSuccess(`OTP sent to ${phone}`);
      } else {
        // Fallback: backend mock OTP (dev only)
        const res = await api.post('/auth/send-otp', { phone });
        if (res.data.devOtp) {
          setError('');
          setSuccess(`[DEV MODE] OTP: ${res.data.devOtp} — Configure Firebase for real SMS.`);
        }
        startCountdown(60);
        setStep('OTP');
      }
    } catch (err: unknown) {
      const msg = (err as { code?: string; message?: string })?.message || 'Failed to send OTP.';
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/invalid-phone-number') setError('Invalid phone number. Use a 10-digit Indian number.');
      else if (code === 'auth/too-many-requests') setError('Too many OTP requests. Please try after 1 hour.');
      else if (code === 'auth/quota-exceeded') setError('SMS quota exceeded. Please try later.');
      else setError(msg);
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

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(''));
      otpRefs.current[5]?.focus();
    }
    e.preventDefault();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = otp.join('');
    if (code.length !== 6) { setError('Please enter all 6 digits.'); return; }

    setVerifying(true);
    try {
      let token: string;
      let phone = formattedPhone;

      if (isFirebaseConfigured && confirmResult) {
        // Real Firebase verification → get ID token
        token = await verifyFirebaseOtp(confirmResult, code);
        // Send Firebase ID token to backend for secure MySQL session
        const res = await api.post('/auth/firebase-verify', { idToken: token, loginType: mode });
        localStorage.setItem('csim_token', res.data.token);
        localStorage.setItem('csim_user', JSON.stringify(res.data.user));
        router.push(mode === 'ADMIN' ? '/admin' : '/member');
      } else {
        // Backend mock OTP fallback
        const res = await api.post('/auth/verify-otp', { phone, otp: code, loginType: mode });
        localStorage.setItem('csim_token', res.data.token);
        localStorage.setItem('csim_user', JSON.stringify(res.data.user));
        router.push(res.data.redirectTo || (mode === 'ADMIN' ? '/admin' : '/member'));
      }
    } catch (err: unknown) {
      const code2 = (err as { code?: string })?.code || '';
      const msg = (err as { response?: { data?: { error?: string } }; message?: string })?.response?.data?.error
        || (err as { message?: string })?.message || 'Verification failed.';
      if (code2 === 'auth/invalid-verification-code') setError('Invalid OTP. Please try again.');
      else if (code2 === 'auth/code-expired') setError('OTP expired. Please request a new OTP.');
      else setError(msg);
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    setOtp(['', '', '', '', '', '']);
    setError('');
    setSuccess('');
    setSending(true);
    try {
      if (isFirebaseConfigured) {
        const result = await sendFirebaseOtp(formattedPhone, 'recaptcha-container');
        setConfirmResult(result);
        startCountdown(60);
        setSuccess('New OTP sent!');
      } else {
        const res = await api.post('/auth/send-otp', { phone: formattedPhone });
        if (res.data.devOtp) setSuccess(`[DEV] New OTP: ${res.data.devOtp}`);
        startCountdown(60);
      }
    } catch { setError('Resend failed. Please try again.'); }
    finally { setSending(false); }
  };

  const isAdmin = mode === 'ADMIN';

  return (
    <div className={`min-h-[75vh] flex items-center justify-center px-4 py-12 ${isAdmin ? 'bg-[#071529]' : 'bg-[#F8F5EE]'}`}>
      {/* Invisible reCAPTCHA container */}
      <div id="recaptcha-container" />

      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border-2 border-[#D4AF37]/40 overflow-hidden">
        {/* Header */}
        <div className={`p-6 text-center ${isAdmin ? 'bg-[#0B1F3A]' : 'bg-[#0B1F3A]'}`}>
          <div className="w-14 h-14 rounded-full bg-[#D4AF37]/20 border-2 border-[#D4AF37] flex items-center justify-center mx-auto mb-3 text-[#D4AF37]">
            {isAdmin ? (
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            ) : (
              <LogIn className="w-7 h-7" />
            )}
          </div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#D4AF37] mb-1">
            {isAdmin ? 'Authorized Personnel Only' : 'C.S.I. Mudalur Church'}
          </div>
          <h1 className="text-xl font-serif font-bold text-white">
            {isAdmin ? 'Church Admin Login' : 'Member Login'}
          </h1>
          <p className="text-xs text-white/60 mt-1">
            {isAdmin ? 'Super Admin & Church Administration' : 'Registered Church Members'}
          </p>
        </div>

        <div className="p-8">
          {/* Error / Success messages */}
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
              <span className="mt-0.5">⚠</span> {error}
            </div>
          )}
          {success && (
            <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm flex items-start gap-2">
              <span className="mt-0.5">✓</span> {success}
            </div>
          )}

          {step === 'PHONE' ? (
            <form onSubmit={handleSendOtp} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-2 uppercase tracking-wider">
                  Mobile Number
                </label>
                <div className="flex gap-2">
                  <div className="relative">
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="appearance-none h-full px-3 pr-7 py-2.5 border border-[#D4AF37]/50 rounded-lg text-sm bg-[#F8F5EE] font-semibold focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                    >
                      <option value="+91">🇮🇳 +91</option>
                      <option value="+1">🇺🇸 +1</option>
                      <option value="+44">🇬🇧 +44</option>
                      <option value="+65">🇸🇬 +65</option>
                      <option value="+971">🇦🇪 +971</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-3 pointer-events-none text-[#0B1F3A]/50" />
                  </div>
                  <div className="relative flex-1">
                    <Phone className="w-4 h-4 absolute left-3 top-3 text-[#0B1F3A]/40" />
                    <input
                      type="tel"
                      required
                      placeholder="98765 43210"
                      value={rawPhone}
                      onChange={(e) => setRawPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full pl-10 pr-4 py-2.5 border border-[#D4AF37]/50 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37] font-mono tracking-wider"
                    />
                  </div>
                </div>
                {rawPhone.length > 0 && (
                  <p className="text-[11px] text-[#0B1F3A]/60 mt-1.5 ml-1">
                    OTP will be sent to: <strong>{formatPhone(rawPhone, countryCode)}</strong>
                  </p>
                )}
              </div>

              <button
                type="submit"
                id="recaptcha-container"
                disabled={sending || rawPhone.length < 10}
                className="w-full flex items-center justify-center gap-2 bg-[#0B1F3A] text-white py-3 rounded-xl font-semibold hover:bg-[#132f57] transition-all disabled:opacity-50 shadow-md"
              >
                {sending ? (
                  <><RefreshCw className="w-4 h-4 animate-spin" /> Sending OTP...</>
                ) : (
                  <><ArrowRight className="w-4 h-4" /> Send OTP</>
                )}
              </button>

              {!isFirebaseConfigured && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                  <strong>Dev Mode:</strong> Firebase not configured — using backend mock OTP. Configure Firebase to receive real SMS.
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-2 uppercase tracking-wider">
                  Enter 6-Digit OTP
                </label>
                <p className="text-xs text-[#0B1F3A]/60 mb-3">
                  Sent to <strong>{formattedPhone}</strong>
                </p>
                <div className="flex gap-2 justify-center" onPaste={handleOtpPaste}>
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
                      className="w-11 h-14 text-center text-xl font-bold border-2 rounded-xl focus:outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/30 transition-all bg-[#F8F5EE] text-[#0B1F3A]"
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={verifying || otp.join('').length < 6}
                className="w-full flex items-center justify-center gap-2 bg-[#D4AF37] text-[#0B1F3A] py-3 rounded-xl font-bold hover:bg-[#e5c252] transition-all disabled:opacity-50 shadow-md"
              >
                {verifying ? (
                  <><RefreshCw className="w-4 h-4 animate-spin" /> Verifying...</>
                ) : (
                  'Verify & Login'
                )}
              </button>

              <div className="flex items-center justify-between text-xs text-[#0B1F3A]/70">
                <button
                  type="button"
                  onClick={() => { setStep('PHONE'); setOtp(['','','','','','']); setError(''); setSuccess(''); }}
                  className="hover:underline"
                >
                  ← Change number
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={countdown > 0 || sending}
                  className="flex items-center gap-1 hover:underline disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" />
                  {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-gray-100 text-center text-xs text-[#0B1F3A]/70">
            {isAdmin ? (
              <span>
                Not an admin?{' '}
                <Link href="/login" className="font-semibold text-[#0B1F3A] hover:text-[#B8860B] underline">
                  Member Login
                </Link>
              </span>
            ) : (
              <span>
                Admin?{' '}
                <Link href="/admin/login" className="font-semibold text-[#0B1F3A] hover:text-[#B8860B] underline">
                  Admin Login
                </Link>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
