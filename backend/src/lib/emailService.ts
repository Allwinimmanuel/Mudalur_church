import nodemailer from 'nodemailer';

const SENDER_EMAIL = process.env.SMTP_USER || process.env.SMTP_FROM || 'noreplaychurchconnect@gmail.com';

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendInvitationEmail(params: {
  to: string;
  memberName: string;
  churchName: string;
  churchCode: string;
  inviteUrl: string;
  expiresAt: Date;
}): Promise<{ sent: boolean; reason?: string }> {
  if (!isEmailConfigured()) {
    return { sent: false, reason: 'SMTP_USER / SMTP_PASS not configured' };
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

  const expiryStr = params.expiresAt.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const rawApkUrl = (process.env.EXPO_APK_DOWNLOAD_URL || '').trim();
  const apkUrl = rawApkUrl.startsWith('https://') ? rawApkUrl : '';

  let installPageUrl = '';
  try {
    const u = new URL(params.inviteUrl);
    installPageUrl = `${u.origin}/install${u.search}`;
  } catch {
    installPageUrl = '';
  }
  const downloadHref = apkUrl || installPageUrl;

  await transporter.sendMail({
    from: `Church Connect <${SENDER_EMAIL}>`,
    replyTo: SENDER_EMAIL,
    to: params.to,
    subject: `${params.churchName} (${params.churchCode}) — Member Portal Invitation`,
    text: [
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
    html: `<!DOCTYPE html>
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
  });

  return { sent: true };
}
