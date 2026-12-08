import nodemailer from 'nodemailer';
import { escapeHtml } from '../utils/emailOtp';

const SENDER_EMAIL = process.env.SMTP_USER || process.env.SMTP_FROM || 'noreplaychurchconnect@gmail.com';

export function isEmailConfigured(): boolean {
  return Boolean((process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL) || (process.env.SMTP_USER && process.env.SMTP_PASS));
}

export function createInvitationAppUrl(inviteUrl: string): string {
  try {
    const url = new URL(inviteUrl);
    const code = url.searchParams.get('code');
    return code ? `csimudalur://join?code=${encodeURIComponent(code)}` : '';
  } catch {
    return '';
  }
}

export async function sendInvitationEmail(params: {
  to: string;
  memberName: string;
  churchName: string;
  churchCode: string;
  inviteUrl: string;
  expiresAt: Date;
}): Promise<{ sent: boolean; reason?: string }> {
  const brevoApiKey = process.env.BREVO_API_KEY?.trim();
  const brevoSenderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const brevoSenderName = process.env.BREVO_SENDER_NAME?.trim() || 'Church Connect';

  if (!brevoApiKey || !brevoSenderEmail) {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      return { sent: false, reason: 'BREVO_API_KEY / BREVO_SENDER_EMAIL or SMTP_USER / SMTP_PASS not configured' };
    }
  }

  const expiryStr = params.expiresAt.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const DEFAULT_APK_URL = 'https://expo.dev/accounts/alwin007s-team/projects/csi-mudalur-church/builds/44fa0a16-a307-4279-8323-c976f84edd3e';
  const rawApkUrl = (process.env.EXPO_APK_DOWNLOAD_URL || DEFAULT_APK_URL).trim();
  const apkUrl = rawApkUrl.startsWith('https://') ? rawApkUrl : DEFAULT_APK_URL;
  const appInviteUrl = createInvitationAppUrl(params.inviteUrl);
  const safeMemberName = escapeHtml(params.memberName);
  const safeChurchName = escapeHtml(params.churchName);
  const safeChurchCode = escapeHtml(params.churchCode);
  const safeInviteUrl = escapeHtml(params.inviteUrl);
  const safeAppInviteUrl = escapeHtml(appInviteUrl);
  const safeExpiryStr = escapeHtml(expiryStr);

  let installPageUrl = '';
  try {
    const u = new URL(params.inviteUrl);
    installPageUrl = `${u.origin}/install${u.search}`;
  } catch {
    installPageUrl = '';
  }
  const downloadHref = apkUrl || installPageUrl;
  const safeDownloadHref = escapeHtml(downloadHref);

  const brevoKey = process.env.BREVO_API_KEY;
  const brevoSender = process.env.BREVO_SENDER_EMAIL || SENDER_EMAIL;
  const brevoName = process.env.BREVO_SENDER_NAME || 'Church Connect';

  if (brevoKey && brevoSender) {
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: brevoName, email: brevoSender },
        to: [{ email: params.to, name: params.memberName }],
        subject: `${params.churchName} (${params.churchCode}) — Member Portal Invitation`,
        textContent: [
          `Hello ${params.memberName},`,
          '',
          `You have been invited by ${params.churchName} (Church ID: ${params.churchCode}) to join Church Connect.`,
          '',
          `Accept Invitation: ${params.inviteUrl}`,
          ...(downloadHref ? [`Download Church Connect App (Android): ${downloadHref}`] : []),
          `Expires on: ${expiryStr}`,
          '',
          'After accepting, your Church Admin will review and approve your membership.',
        ].join('\n'),
        htmlContent: `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <div style="max-width:560px;margin:24px auto;background:#ffffff;padding:24px;border:1px solid #e2e8f0;border-radius:10px;">
    <h2 style="color:#0B1F3A;margin:0 0 12px 0;font-size:20px;">Church Connect Invitation</h2>
    <p style="margin:0 0 12px 0;line-height:1.5;">Hello <strong>${params.memberName}</strong>,</p>
    <p style="margin:0 0 20px 0;line-height:1.5;">
      You have been invited by <strong>${params.churchName}</strong> (Church ID: <code>${params.churchCode}</code>) to join the Church Connect Member Portal.
    </p>
    <p style="margin:0 0 16px 0;">
      <a href="${params.inviteUrl}" style="display:inline-block;background:#0B1F3A;color:#ffffff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:bold;font-size:14px;">
        Accept Invitation
      </a>
    </p>
    ${downloadHref ? `<p style="margin:0 0 16px 0;"><a href="${downloadHref}" style="display:inline-block;background:#D4AF37;color:#0B1F3A;padding:10px 18px;text-decoration:none;border-radius:6px;font-weight:bold;font-size:13px;">Download Church Connect App (Android)</a></p>` : ''}
    <p style="margin:0;font-size:12px;color:#64748b;line-height:1.5;">
      Direct link: ${params.inviteUrl}<br/>
      Expires on: ${expiryStr}<br/>
      After accepting, your Church Admin will review and approve your membership.
    </p>
  </div>
</body>
</html>`,
      }),
    });
    if (!resp.ok) {
      throw new Error(`Brevo invitation email failed (${resp.status}).`);
    }
    return { sent: true };
  }

  const subject = `${params.churchName} (${params.churchCode}) — Member Portal Invitation`;
  const textContent = [
    `Hello ${params.memberName},`,
    '',
    `You have been invited by ${params.churchName} (Church ID: ${params.churchCode}) to join Church Connect.`,
    '',
    ...(appInviteUrl ? [`Open in Church Connect App: ${appInviteUrl}`] : []),
    `Accept Invitation in Browser: ${params.inviteUrl}`,
    ...(downloadHref ? [`Download Church Connect App (Android): ${downloadHref}`] : []),
    `Expires on: ${expiryStr}`,
    '',
    'After accepting, your Church Admin will review and approve your membership.',
  ].join('\n');
  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <div style="max-width:560px;margin:24px auto;background:#ffffff;padding:24px;border:1px solid #e2e8f0;border-radius:10px;">
    <h2 style="color:#0B1F3A;margin:0 0 12px 0;font-size:20px;">Church Connect Invitation</h2>
    <p style="margin:0 0 12px 0;line-height:1.5;">Hello <strong>${safeMemberName}</strong>,</p>
    <p style="margin:0 0 20px 0;line-height:1.5;">
      You have been invited by <strong>${safeChurchName}</strong> (Church ID: <code>${safeChurchCode}</code>) to join the Church Connect Member Portal.
    </p>
    <p style="margin:0 0 16px 0;">
      <a href="${safeInviteUrl}" style="display:inline-block;background:#0B1F3A;color:#ffffff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:bold;font-size:14px;">
        Accept Invitation in Browser
      </a>
    </p>
    ${appInviteUrl ? `<p style="margin:0 0 16px 0;"><a href="${safeAppInviteUrl}" style="display:inline-block;background:#D4AF37;color:#0B1F3A;padding:10px 18px;text-decoration:none;border-radius:6px;font-weight:bold;font-size:13px;">Open in Church Connect App</a></p>` : ''}
    ${downloadHref ? `<p style="margin:0 0 16px 0;"><a href="${safeDownloadHref}" style="display:inline-block;background:#D4AF37;color:#0B1F3A;padding:10px 18px;text-decoration:none;border-radius:6px;font-weight:bold;font-size:13px;">Download Church Connect App (Android)</a></p>` : ''}
    <p style="margin:0;font-size:12px;color:#64748b;line-height:1.5;">
      Direct link: ${safeInviteUrl}<br/>
      Expires on: ${safeExpiryStr}<br/>
      After accepting, your Church Admin will review and approve your membership.
    </p>
  </div>
</body>
</html>`;

  if (brevoApiKey && brevoSenderEmail) {
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: brevoSenderName, email: brevoSenderEmail },
        to: [{ email: params.to }],
        subject,
        textContent,
        htmlContent,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      console.error(`[EmailService] Brevo invitation error: status=${resp.status}`, errText);
      return { sent: false, reason: `Brevo API error (${resp.status})` };
    }
    return { sent: true };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: `Church Connect <${SENDER_EMAIL}>`,
    replyTo: SENDER_EMAIL,
    to: params.to,
    subject,
    text: textContent,
    html: htmlContent,
  });

  return { sent: true };
}
