'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, ArrowRight, RefreshCw, LogIn } from 'lucide-react';
import { api } from '@/lib/api';

type Step = 'EMAIL' | 'OTP';
type Mode = 'MEMBER' | 'ADMIN';

export function FirebaseOtpLogin({ mode = 'MEMBER' }: { mode?: Mode }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>('EMAIL');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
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
      const res = await api.post('/auth/email/send-otp', { email: cleanEmail });
      setEmail(cleanEmail);
      startCountdown(60);
      setStep('OTP');
      setSuccess(res.data?.message || `Verification code sent to ${cleanEmail}`);
    } catch (err: unknown) {
      const errObj = err as { code?: string; response?: { data?: { error?: string } } };
      if (errObj?.response?.data?.error) {
        setError(errObj.response.data.error);
      } else if (errObj?.code === 'ERR_NETWORK') {
        setError('Unable to connect to the server. Please check your connection and try again.');
      } else {
        setError('Failed to send verification email. Please try again.');
      }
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
    if (code.length !== 6) {
      setError('Please enter all 6 digits.');
      return;
    }

    setVerifying(true);
    try {
      const res = await api.post('/auth/email/verify-otp', {
        email: email.trim().toLowerCase(),
        otp: code,
        loginType: mode,
      });
      localStorage.setItem('csim_token', res.data.token);
      localStorage.setItem('csim_user', JSON.stringify(res.data.user));
      router.push(res.data.redirectTo || (mode === 'ADMIN' ? '/admin' : '/member'));
    } catch (err: unknown) {
      const errObj = err as { code?: string; response?: { data?: { error?: string } } };
      if (errObj?.response?.data?.error) {
        setError(errObj.response.data.error);
      } else if (errObj?.code === 'ERR_NETWORK') {
        setError('Unable to connect to the server. Please check your connection and try again.');
      } else {
        setError('Verification failed. Please try again.');
      }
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
      const res = await api.post('/auth/email/send-otp', { email: email.trim().toLowerCase() });
      startCountdown(60);
      setSuccess(res.data?.message || `New verification code sent to ${email}`);
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { error?: string } } };
      setError(errObj?.response?.data?.error || 'Resend failed. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const isAdmin = mode === 'ADMIN';

  return (
    <div className={`min-h-[75vh] flex items-center justify-center px-4 py-12 ${isAdmin ? 'bg-[#071529]' : 'bg-[#F8F5EE]'}`}>
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border-2 border-[#D4AF37]/40 overflow-hidden">
        {/* Header */}
        <div className="p-6 text-center bg-[#0B1F3A]">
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

          {step === 'EMAIL' ? (
            <form onSubmit={handleSendOtp} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-2 uppercase tracking-wider">
                  Registered Email Address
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
                className="w-full flex items-center justify-center gap-2 bg-[#0B1F3A] text-white py-3 rounded-xl font-semibold hover:bg-[#132f57] transition-all disabled:opacity-50 shadow-md"
              >
                {sending ? (
                  <><RefreshCw className="w-4 h-4 animate-spin" /> Sending OTP...</>
                ) : (
                  <><ArrowRight className="w-4 h-4" /> Send OTP</>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-2 uppercase tracking-wider">
                  Enter 6-Digit OTP
                </label>
                <p className="text-xs text-[#0B1F3A]/60 mb-3">
                  Sent to <strong>{email}</strong>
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
                  onClick={() => { setStep('EMAIL'); setOtp(['', '', '', '', '', '']); setError(''); setSuccess(''); }}
                  className="hover:underline"
                >
                  ← Change Email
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

          <div className="mt-6 pt-5 border-t border-gray-100 text-center text-xs text-[#0B1F3A]/70 space-y-2">
            {isAdmin ? (
              <span>
                Not an admin?{' '}
                <Link href="/login" className="font-semibold text-[#0B1F3A] hover:text-[#B8860B] underline">
                  Member Login
                </Link>
              </span>
            ) : (
              <>
                <div>
                  New member?{' '}
                  <Link href="/register" className="font-semibold text-[#0B1F3A] hover:text-[#B8860B] underline">
                    Register here
                  </Link>
                </div>
                <div>
                  Admin?{' '}
                  <Link href="/admin/login" className="font-semibold text-[#0B1F3A] hover:text-[#B8860B] underline">
                    Admin Login
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
