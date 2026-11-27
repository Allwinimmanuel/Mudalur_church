import crypto from 'crypto';

const OTP_SECRET = process.env.OTP_SECRET || 'mudalur-church-dev-otp-hmac-secret-2026';

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

export function hashOtp(phone: string, otp: string): string {
  return crypto.createHmac('sha256', OTP_SECRET).update(`${phone}:${otp}`).digest('hex');
}

export function verifyOtpHash(phone: string, otp: string, storedHash: string): boolean {
  const candidate = hashOtp(phone, otp);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function sendSmsOtp(phone: string, otp: string): Promise<{ provider: string; delivered: boolean }> {
  const provider = (process.env.OTP_PROVIDER || 'mock').toLowerCase();

  // 1. Fast2SMS (India) - sends real SMS OTP to +91 numbers
  if (provider === 'fast2sms' && process.env.FAST2SMS_API_KEY) {
    const mobile = phone.replace(/^\+91/, '').replace(/\D/g, '');
    const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: process.env.FAST2SMS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'otp',
        variables_values: otp,
        numbers: mobile,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Fast2SMS delivery failed: ${errText}`);
    }
    return { provider: 'fast2sms', delivered: true };
  }

  // 2. Twilio SMS - sends real SMS globally
  if (
    provider === 'twilio' &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const body = new URLSearchParams({
      To: phone,
      From: process.env.TWILIO_PHONE_NUMBER,
      Body: `Your C.S.I. St. Michael & All Angels Church, Mudalur OTP is ${otp}. Valid for 5 minutes.`,
    });
    const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Twilio delivery failed: ${errText}`);
    }
    return { provider: 'twilio', delivered: true };
  }

  // 3. MSG91 (India)
  if (provider === 'msg91' && process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    const mobile = phone.replace(/^\+/, '');
    const resp = await fetch(
      `https://control.msg91.com/api/v5/otp?template_id=${process.env.MSG91_TEMPLATE_ID}&mobile=${mobile}&otp=${otp}`,
      {
        method: 'POST',
        headers: { authkey: process.env.MSG91_AUTH_KEY },
      }
    );
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`MSG91 delivery failed: ${errText}`);
    }
    return { provider: 'msg91', delivered: true };
  }

  // Fallback development mode
  console.log(`[OTP-MOCK] Phone: ${phone} | Code: ${otp}`);
  return { provider: 'mock', delivered: true };
}
