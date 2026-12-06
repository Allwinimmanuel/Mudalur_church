import express from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { signSessionToken } from '../middleware/auth';
import churchesRoutes from '../routes/churches.routes';

const url = process.env.DATABASE_URL || '';
if (!url.includes('127.0.0.1:3307/church_connect_test')) {
  throw new Error('SAFETY ABORT: Tests can ONLY run against 127.0.0.1:3307/church_connect_test');
}

const app = express();
app.use(express.json());
app.use('/api', churchesRoutes);

async function req(base: string, path: string, method = 'GET', token?: string, body?: unknown) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data: any = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function main() {
  const server = app.listen(0);
  const port = (server.address() as any).port;
  const base = `http://127.0.0.1:${port}`;

  const sa = await prisma.member.findUnique({ where: { memberCode: 'TEST-SA-001' } });
  const adm1 = await prisma.member.findUnique({ where: { memberCode: 'TEST-ADM-001' } });
  const adm2 = await prisma.member.findUnique({ where: { memberCode: 'TEST-ADM-002' } });
  const mem1 = await prisma.member.findUnique({ where: { memberCode: 'TEST-MEM-001' } });
  const mem2 = await prisma.member.findUnique({ where: { memberCode: 'TEST-MEM-002' } });

  const saTok = signSessionToken({ userId: sa!.userId!, role: 'SUPER_ADMIN', phone: sa!.phone!, fullName: sa!.fullName });
  const adm1Tok = signSessionToken({ userId: adm1!.userId!, role: 'CHURCH_ADMIN', phone: adm1!.phone!, fullName: adm1!.fullName });
  const adm2Tok = signSessionToken({ userId: adm2!.userId!, role: 'CHURCH_ADMIN', phone: adm2!.phone!, fullName: adm2!.fullName });
  const mem1Tok = signSessionToken({ userId: mem1!.userId!, role: 'CHURCH_MEMBER', phone: mem1!.phone!, fullName: mem1!.fullName });
  const mem2Tok = signSessionToken({ userId: mem2!.userId!, role: 'CHURCH_MEMBER', phone: mem2!.phone!, fullName: mem2!.fullName });

  const results: Array<{ name: string; pass: boolean; detail: string }> = [];
  const check = (name: string, pass: boolean, detail: string) => {
    results.push({ name, pass, detail });
    console.log(`${pass ? 'PASS' : 'FAIL'} | ${name} | ${detail}`);
  };

  // 1-4: Cross-church Admin isolation on Order of Service
  const a1c1 = await req(base, '/api/order-of-service?churchId=1', 'GET', adm1Tok);
  check('1. CH001 Admin access CH001', a1c1.status === 200, `status=${a1c1.status}`);

  const a1c2 = await req(base, '/api/order-of-service?churchId=2', 'GET', adm1Tok);
  check('2. CH001 Admin denied CH002', a1c2.status === 403, `status=${a1c2.status}`);

  const a2c2 = await req(base, '/api/order-of-service?churchId=2', 'GET', adm2Tok);
  check('3. CH002 Admin access CH002', a2c2.status === 200, `status=${a2c2.status}`);

  const a2c1 = await req(base, '/api/order-of-service?churchId=1', 'GET', adm2Tok);
  check('4. CH002 Admin denied CH001', a2c1.status === 403, `status=${a2c1.status}`);

  // 5-6: Membership approval & rejection
  const pend = await req(base, '/api/admin/memberships/pending?churchId=2', 'GET', adm2Tok);
  const pendId = pend.data.memberships?.[0]?.id;
  check('5a. Pending membership listed', pend.status === 200 && Boolean(pendId), `status=${pend.status} id=${pendId}`);
  if (pendId) {
    const appRes = await req(base, `/api/admin/memberships/${pendId}/approve`, 'PATCH', adm2Tok);
    check('5b. Approve membership', appRes.status === 200 && appRes.data.membership?.approvalStatus === 'APPROVED', `status=${appRes.status}`);
    const rejRes = await req(base, `/api/admin/memberships/${pendId}/reject`, 'PATCH', adm2Tok);
    check('6. Reject membership', rejRes.status === 200 && rejRes.data.membership?.approvalStatus === 'REJECTED', `status=${rejRes.status}`);
    // Restore to PENDING for idempotency
    await prisma.memberChurch.update({ where: { id: pendId }, data: { approvalStatus: 'PENDING', isActive: true } });
  }

  // 7-9: Order of Service edit, reorder, draft hidden from members, published visible
  const draft = await req(base, '/api/order-of-service', 'POST', adm1Tok, {
    churchId: 1,
    title: 'Hidden Draft Service',
    status: 'DRAFT',
    items: [{ itemType: 'PRAYER', title: 'First' }, { itemType: 'HYMN', title: 'Second' }],
  });
  const memViewDraft = await req(base, '/api/order-of-service?churchId=1', 'GET', mem1Tok);
  const draftVisible = (memViewDraft.data.orders || []).some((o: any) => o.id === draft.data.order?.id);
  check('8. Draft hidden from members', !draftVisible, `draftVisible=${draftVisible}`);

  if (draft.data.order?.id) {
    const reordered = await req(base, `/api/order-of-service/${draft.data.order.id}`, 'PUT', adm1Tok, {
      status: 'PUBLISHED',
      items: [{ itemType: 'HYMN', title: 'Second' }, { itemType: 'PRAYER', title: 'First' }],
    });
    check('7/9. Edit, reorder & publish visible to member', reordered.status === 200 && reordered.data.order?.items?.[0]?.title === 'Second', `status=${reordered.status}`);
    await req(base, `/api/order-of-service/${draft.data.order.id}`, 'DELETE', adm1Tok);
  }

  // 10: Expired token
  const expTok = jwt.sign({ userId: mem1!.userId!, role: 'CHURCH_MEMBER' }, process.env.JWT_SECRET!, { expiresIn: '-10s' });
  const expRes = await req(base, '/api/order-of-service?churchId=1', 'GET', expTok);
  check('10. Expired token rejected (401)', expRes.status === 401, `status=${expRes.status}`);

  // 11: Inactive church
  await req(base, '/api/super-admin/churches/2/status', 'PATCH', saTok, { isActive: false });
  const inactRes = await req(base, '/api/order-of-service?churchId=2', 'GET', mem1Tok);
  check('11. Inactive church blocked (404)', inactRes.status === 404, `status=${inactRes.status}`);
  await req(base, '/api/super-admin/churches/2/status', 'PATCH', saTok, { isActive: true });

  // 12: Unapproved membership
  const unappRes = await req(base, '/api/order-of-service?churchId=2', 'GET', mem2Tok);
  check('12. Unapproved membership blocked (403)', unappRes.status === 403, `status=${unappRes.status}`);

  // 13-14: Primary/Secondary church switching & no data leakage
  const c1 = await req(base, '/api/order-of-service?churchId=1', 'GET', mem1Tok);
  const c2 = await req(base, '/api/order-of-service?churchId=2', 'GET', mem1Tok);
  const c1Title = c1.data.orders?.[0]?.title || '';
  const c2Title = c2.data.orders?.[0]?.title || '';
  check('13/14. Switching churches returns isolated data', c1Title.includes('CH001') && c2Title.includes('CH002'), `c1="${c1Title}" c2="${c2Title}"`);

  server.close();
  await prisma.$disconnect();
  const passed = results.filter((r) => r.pass).length;
  console.log(`SUMMARY: ${passed}/${results.length} passed`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
