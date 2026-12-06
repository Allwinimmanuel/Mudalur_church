import crypto from 'node:crypto';

const DEVELOPMENT_OTP_SECRET = 'mudalur-church-dev-otp-hmac-secret-2026';

export function resolveOtpSecret(env: NodeJS.ProcessEnv = process.env): string {
  const configuredSecret = env.OTP_SECRET?.trim();
  if (
    env.NODE_ENV === 'production' &&
    (!configuredSecret || configuredSecret === DEVELOPMENT_OTP_SECRET)
  ) {
    throw new Error('OTP_SECRET must be configured with a non-default value in production.');
  }
  return configuredSecret || DEVELOPMENT_OTP_SECRET;
}

const OTP_SECRET = resolveOtpSecret();

export function generateEmailOtpCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

export function hashEmailOtp(email: string, otp: string): string {
  return crypto
    .createHmac('sha256', OTP_SECRET)
    .update(`${email.toLowerCase()}:${otp}`)
    .digest('hex');
}

export function verifyEmailOtpHash(email: string, otp: string, storedHash: string): boolean {
  const candidate = hashEmailOtp(email, otp);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifySmtpConnection(): { ok: boolean; error?: string } {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail) {
    return {
      ok: false,
      error: 'BREVO_API_KEY and BREVO_SENDER_EMAIL must be configured in backend/.env.',
    };
  }
  return { ok: true };
}

export async function sendOtpEmail(toEmail: string, otp: string): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'Church Connect';

  if (!apiKey || !senderEmail) {
    throw new Error('BREVO_API_KEY and BREVO_SENDER_EMAIL must be configured in backend/.env.');
  }

  const htmlContent = `
    <div style="font-family: Georgia, serif; max-width: 520px; margin: 0 auto; border: 1px solid #D4AF37; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
      <div style="background-color: #0B1F3A; padding: 24px; text-align: center;">
        <p style="color: #D4AF37; font-size: 11px; font-weight: bold; letter-spacing: 2px; text-transform: uppercase; margin: 0 0 6px 0;">
          Church Connect
        </p>
        <h1 style="color: #ffffff; font-size: 20px; margin: 0;">Email Verification Code</h1>
      </div>
      <div style="padding: 28px; color: #0B1F3A; font-family: Arial, sans-serif;">
        <p style="font-size: 14px; line-height: 1.6; margin: 0 0 18px 0;">
          Use the following six-digit verification code to complete your authentication:
        </p>
        <div style="background-color: #F8F5EE; border: 2px solid #D4AF37; border-radius: 10px; padding: 16px; text-align: center; margin: 0 0 18px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 2px; color: #0B1F3A; font-family: monospace; user-select: all; -webkit-user-select: all;">${otp}</span>
          <p style="font-size: 11px; color: #64748B; margin: 8px 0 0 0;">Tap or double-click the code above to copy</p>
        </div>
        <p style="font-size: 13px; color: #475569; margin: 0 0 12px 0;">
          This code will expire in <strong>5 minutes</strong>.
        </p>
        <p style="font-size: 12px; color: #991B1B; background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 6px; padding: 10px; margin: 0;">
          <strong>Security Warning:</strong> Do not share your OTP with anyone. Church administrators will never ask you for this code.
        </p>
      </div>
    </div>
  `;

  const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: toEmail }],
      subject: 'Your Verification OTP - Church Connect',
      textContent: `Your Church Connect verification code is: ${otp}. Valid for 5 minutes. Do not share this code with anyone.`,
      htmlContent,
    }),
  });

  if (!resp.ok) {
    console.error(`[EmailOTP] Brevo API error: status=${resp.status}`);
    throw new Error(`Brevo email delivery failed (${resp.status}).`);
  }

  const data = (await resp.json()) as { messageId?: string };
  console.log(`[EmailOTP] Accepted by Brevo: messageId=${data.messageId || 'ok'}`);
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function sendCelebrationEmail(toEmail: string, subject: string, message: string, posterUrl?: string): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'Church Connect';

  if (!apiKey || !senderEmail) {
    throw new Error('BREVO_API_KEY and BREVO_SENDER_EMAIL are not configured.');
  }

  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message);
  const safePoster = posterUrl && /^https?:\/\//i.test(posterUrl.trim())
    ? `<img src="${escapeHtml(posterUrl.trim())}" alt="${safeSubject}" style="width: 100%; max-height: 280px; object-fit: cover; border-radius: 8px; margin-bottom: 16px;" />`
    : '';

  const htmlContent = `
    <div style="font-family: Georgia, serif; max-width: 520px; margin: 0 auto; border: 1px solid #D4AF37; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
      <div style="background-color: #0B1F3A; padding: 24px; text-align: center;">
        <p style="color: #D4AF37; font-size: 11px; font-weight: bold; letter-spacing: 2px; text-transform: uppercase; margin: 0 0 6px 0;">
          Church Connect
        </p>
        <h1 style="color: #ffffff; font-size: 20px; margin: 0;">${safeSubject}</h1>
      </div>
      <div style="padding: 28px; color: #0B1F3A; font-family: Arial, sans-serif; font-size: 15px; line-height: 1.7;">
        ${safePoster}
        <p style="margin: 0 0 16px 0; white-space: pre-line;">${safeMessage}</p>
        <p style="margin: 0; font-size: 12px; color: #64748B;">With prayers and blessings,<br/>C.S.I. St. Michael and All Angels Church, Mudalur</p>
      </div>
    </div>
  `;

  const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: toEmail }],
      subject,
      textContent: message,
      htmlContent,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Brevo delivery failed (${resp.status}): ${errText}`);
  }
}
