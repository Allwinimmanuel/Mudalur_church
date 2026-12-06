import crypto from 'node:crypto';

export interface SmsDeliveryResult {
  delivered: boolean;
  provider: string;
  error?: string;
}

// In-memory store for QA/test mode only — never exposed in production
const testSmsOtpStore = new Map<string, string>();

export function getTestSmsOtp(phone: string): string | null {
  const isQa = process.env.NODE_ENV === 'test' || (process.env.NODE_ENV === 'staging' && process.env.OTP_PROVIDER === 'test');
  if (!isQa || process.env.NODE_ENV === 'production') return null;
  return testSmsOtpStore.get(phone) || null;
}

export function normalizePhoneNumber(raw: string): string {
  const trimmed = raw.trim().replace(/[\s()-]/g, '');
  if (/^\d{10}$/.test(trimmed)) {
    return `+91${trimmed}`;
  }
  if (/^\+\d{10,15}$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export function generateSmsOtpCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

function resolveSmsProvider(): { provider: string; error?: string } {
  const configuredProvider = process.env.SMS_PROVIDER?.trim().toLowerCase();
  if (
    process.env.NODE_ENV === 'production' &&
    (!configuredProvider || configuredProvider === 'mock')
  ) {
    return {
      provider: configuredProvider || 'none',
      error: 'A real SMS provider must be configured in production.',
    };
  }
  return { provider: configuredProvider || 'mock' };
}

export async function sendSmsOtp(phone: string, otp: string): Promise<SmsDeliveryResult> {
  const normalized = normalizePhoneNumber(phone);
  if (!normalized) {
    return { delivered: false, provider: 'none', error: 'Invalid phone number format.' };
  }

  const providerConfig = resolveSmsProvider();
  if (providerConfig.error) {
    return { delivered: false, provider: providerConfig.provider, error: providerConfig.error };
  }
  const provider = providerConfig.provider;

  // QA/Test safe mock provider
  if (provider === 'mock' || process.env.NODE_ENV === 'test') {
    if (process.env.SMS_MOCK_FAIL === 'true' || normalized.endsWith('0000')) {
      return {
        delivered: false,
        provider: 'mock',
        error: 'SMS delivery failed (simulated provider error).',
      };
    }
    if (process.env.NODE_ENV === 'test' || (process.env.NODE_ENV === 'staging' && process.env.OTP_PROVIDER === 'test')) {
      testSmsOtpStore.set(normalized, otp);
    }
    return { delivered: true, provider: 'mock' };
  }

  if (provider === 'twilio') {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_FROM_NUMBER;

    if (!accountSid || !authToken || !fromNumber) {
      return { delivered: false, provider: 'twilio', error: 'Twilio credentials are not configured.' };
    }

    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      const body = new URLSearchParams({
        To: normalized,
        From: fromNumber,
        Body: `Your Church Connect verification code is ${otp}. Valid for 5 minutes.`,
      });
      const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });
      if (!res.ok) {
        return { delivered: false, provider: 'twilio', error: `Twilio API error (${res.status}).` };
      }
      return { delivered: true, provider: 'twilio' };
    } catch {
      return { delivered: false, provider: 'twilio', error: 'Failed to reach Twilio SMS provider.' };
    }
  }

  return { delivered: false, provider, error: `Unsupported SMS provider: ${provider}` };
}
