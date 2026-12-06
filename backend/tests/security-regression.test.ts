import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const backendDir = path.resolve(__dirname, '..');
const readSource = (relativePath: string) => fs.readFileSync(path.join(backendDir, relativePath), 'utf8');
const churchAuthSrc = readSource('src/middleware/churchAuth.ts');
const mediaSrc = readSource('src/routes/media.routes.ts');

test('Tenant resolver rejects inactive churches for non-Super-Admin users', () => {
  const resolver = churchAuthSrc
    .split('export async function resolveAuthorizedChurchId')[1]
    .split('export async function enforceTenantScope')[0];
  assert.match(resolver, /prisma\.church\.findUnique/);
  assert.match(resolver, /select: \{ isActive: true \}/);
  assert.match(resolver, /return church\?\.isActive \? resolvedChurchId : null/);
});

test('Public media endpoint only returns approved media', () => {
  const publicMediaRoute = mediaSrc.split("router.get('/church-media'")[1].split('router.post(')[0];
  assert.match(publicMediaRoute, /approvalStatus: 'APPROVED'/);
  assert.doesNotMatch(publicMediaRoute, /includePending/);
});

test('Global church media mutations require Super Admin', () => {
  assert.match(mediaSrc, /router\.post\(\s*'\/church-media',\s*requireAuth,\s*requireRole\('SUPER_ADMIN'\)/);
  assert.match(mediaSrc, /router\.put\(\s*'\/church-media\/:id\/approve',\s*requireAuth,\s*requireRole\('SUPER_ADMIN'\)/);
  assert.match(mediaSrc, /router\.delete\(\s*'\/church-media\/:id',\s*requireAuth,\s*requireRole\('SUPER_ADMIN'\)/);
});

test('Invitation email app link preserves the invitation code', () => {
  const { createInvitationAppUrl } = require('../src/lib/emailService');
  assert.equal(
    createInvitationAppUrl('https://mudalur-church.vercel.app/join?code=QA1234'),
    'csimudalur://join?code=QA1234'
  );
  assert.equal(createInvitationAppUrl('https://mudalur-church.vercel.app/join'), '');
});

test('Production JWT configuration rejects missing or default secrets', () => {
  const { resolveJwtSecret } = require('../src/middleware/auth');
  assert.throws(() => resolveJwtSecret({ NODE_ENV: 'production' }), /JWT_SECRET must be configured/);
  assert.throws(
    () => resolveJwtSecret({ NODE_ENV: 'production', JWT_SECRET: 'mudalur-church-dev-jwt-secret-key-2026' }),
    /JWT_SECRET must be configured/
  );
  assert.equal(resolveJwtSecret({ NODE_ENV: 'test', JWT_SECRET: 'qa-test-secret' }), 'qa-test-secret');
});

test('Production OTP configuration rejects missing or default secrets', () => {
  const { resolveOtpSecret } = require('../src/utils/emailOtp');
  assert.throws(() => resolveOtpSecret({ NODE_ENV: 'production' }), /OTP_SECRET must be configured/);
  assert.throws(
    () => resolveOtpSecret({ NODE_ENV: 'production', OTP_SECRET: 'mudalur-church-dev-otp-hmac-secret-2026' }),
    /OTP_SECRET must be configured/
  );
  assert.equal(resolveOtpSecret({ NODE_ENV: 'test', OTP_SECRET: 'qa-test-secret' }), 'qa-test-secret');
});

test('Production SMS rejects missing and mock providers without sending', async () => {
  const { sendSmsOtp } = require('../src/services/sms.service');
  const originalNodeEnv = process.env.NODE_ENV;
  const originalProvider = process.env.SMS_PROVIDER;
  process.env.NODE_ENV = 'production';
  try {
    delete process.env.SMS_PROVIDER;
    const missingProvider = await sendSmsOtp('+919000000001', '123456');
    assert.equal(missingProvider.delivered, false);
    process.env.SMS_PROVIDER = 'mock';
    const mockProvider = await sendSmsOtp('+919000000001', '123456');
    assert.equal(mockProvider.delivered, false);
  } finally {
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalProvider === undefined) delete process.env.SMS_PROVIDER;
    else process.env.SMS_PROVIDER = originalProvider;
  }
});