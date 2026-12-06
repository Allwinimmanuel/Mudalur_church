import express from 'express';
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

  // TEST 1: Super Admin
  const listRes = await req(base, '/api/super-admin/churches', 'GET', saTok);
  check('T1.1 Super Admin list churches', listRes.status === 200 && listRes.data.churches?.length >= 2, `status=${listRes.status}`);

  const createCh = await req(base, '/api/super-admin/churches', 'POST', saTok, {
    name: 'Test Church Three',
    state: 'Tamil Nadu',
    district: 'Madurai',
    city: 'Madurai',
  });
  check('T1.2 Super Admin create church', createCh.status === 201 && Boolean(createCh.data.church?.churchCode), `status=${createCh.status} code=${createCh.data.church?.churchCode}`);

  if (createCh.data.church?.id) {
    const deact = await req(base, `/api/super-admin/churches/${createCh.data.church.id}/status`, 'PATCH', saTok, { isActive: false });
    check('T1.3 Super Admin deactivate church', deact.status === 200 && deact.data.church?.isActive === false, `status=${deact.status}`);
  }

  // TEST 3: Member
  const m1Mem = await req(base, '/api/churches/my-memberships?approved=true', 'GET', mem1Tok);
  check('T3.1 Member 1 approved memberships (Primary+Secondary)', m1Mem.status === 200 && m1Mem.data.memberships?.length === 2, `count=${m1Mem.data.memberships?.length}`);

  const m1Oos1 = await req(base, '/api/order-of-service?churchId=1', 'GET', mem1Tok);
  check('T3.2 Member 1 view CH001 Order of Service', m1Oos1.status === 200, `status=${m1Oos1.status}`);

  const m1Oos2 = await req(base, '/api/order-of-service?churchId=2', 'GET', mem1Tok);
  check('T3.3 Member 1 switch to CH002 Order of Service', m1Oos2.status === 200, `status=${m1Oos2.status}`);

  const m2Oos2 = await req(base, '/api/order-of-service?churchId=2', 'GET', mem2Tok);
  check('T3.4 Pending Member 2 blocked from CH002', m2Oos2.status === 403, `status=${m2Oos2.status}`);

  // TEST 5: Auth & RBAC
  const noAuth = await req(base, '/api/order-of-service?churchId=1', 'GET');
  check('T5.1 Unauthenticated blocked (401)', noAuth.status === 401, `status=${noAuth.status}`);

  const badTok = await req(base, '/api/order-of-service?churchId=1', 'GET', 'invalid.jwt.token');
  check('T5.2 Invalid token blocked (401)', badTok.status === 401, `status=${badTok.status}`);

  const memSa = await req(base, '/api/super-admin/churches', 'GET', mem1Tok);
  check('T5.3 Member blocked from Super Admin (403)', memSa.status === 403, `status=${memSa.status}`);

  const admSa = await req(base, '/api/super-admin/churches', 'GET', adm1Tok);
  check('T5.4 Church Admin blocked from Super Admin (403)', admSa.status === 403, `status=${admSa.status}`);

  // TEST 6: Order of Service CRUD
  const draft = await req(base, '/api/order-of-service', 'POST', adm1Tok, {
    churchId: 1,
    title: 'Test Draft Service',
    status: 'DRAFT',
    items: [{ itemType: 'PRAYER', title: 'Opening' }],
  });
  check('T6.1 Admin create DRAFT Order of Service', draft.status === 201, `status=${draft.status}`);

  if (draft.data.order?.id) {
    const pub = await req(base, `/api/order-of-service/${draft.data.order.id}`, 'PUT', adm1Tok, {
      status: 'PUBLISHED',
      items: [{ itemType: 'SERMON', title: 'Published Sermon' }],
    });
    check('T6.2 Admin publish Order of Service', pub.status === 200 && pub.data.order?.status === 'PUBLISHED', `status=${pub.status}`);

    const del = await req(base, `/api/order-of-service/${draft.data.order.id}`, 'DELETE', adm1Tok);
    check('T6.3 Admin delete Order of Service', del.status === 200, `status=${del.status}`);
  }

  // Cleanup CH003 if created
  if (createCh.data.church?.id) {
    await prisma.church.delete({ where: { id: createCh.data.church.id } }).catch(() => {});
  }

  server.close();
  await prisma.$disconnect();
  const passed = results.filter((r) => r.pass).length;
  console.log(`SUMMARY: ${passed}/${results.length} passed`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
