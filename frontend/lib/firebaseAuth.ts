// Firebase Phone Authentication helper
// Wraps signInWithPhoneNumber + RecaptchaVerifier safely

import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from 'firebase/auth';
import { firebaseAuth } from './firebase';

let recaptchaVerifier: RecaptchaVerifier | null = null;

export function initRecaptcha(buttonId: string): RecaptchaVerifier {
  // Clear existing verifier to allow re-initialisation
  if (recaptchaVerifier) {
    try { recaptchaVerifier.clear(); } catch { /* already cleared */ }
    recaptchaVerifier = null;
  }

  recaptchaVerifier = new RecaptchaVerifier(firebaseAuth, buttonId, {
    size: 'invisible',
    callback: () => { /* reCAPTCHA solved */ },
    'expired-callback': () => {
      recaptchaVerifier = null;
    },
  });

  return recaptchaVerifier;
}

export async function sendFirebaseOtp(
  phone: string,
  buttonId: string
): Promise<ConfirmationResult> {
  const verifier = initRecaptcha(buttonId);
  const confirmationResult = await signInWithPhoneNumber(firebaseAuth, phone, verifier);
  return confirmationResult;
}

export async function verifyFirebaseOtp(
  confirmationResult: ConfirmationResult,
  code: string
): Promise<string> {
  const result = await confirmationResult.confirm(code);
  const idToken = await result.user.getIdToken();
  return idToken;
}

export function formatPhone(raw: string, countryCode = '+91'): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `${countryCode}${digits}`;
  return `+${digits}`;
}

export function validateIndianPhone(phone: string): boolean {
  // E.164 format: +91 followed by 10 digits starting with 6-9
  return /^\+91[6-9]\d{9}$/.test(phone);
}
