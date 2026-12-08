import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { prisma } from '../src/lib/prisma';
import invitationsRouter from '../src/routes/invitations.routes';
import churchesRouter from '../src/routes/churches.routes';
import { hashEmailOtp } from '../src/utils/emailOtp';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';

function signToken(payload: { userId: number; phone: string; fullName: string; role: string }) {
  return jwt.sign(payload, JWT_SECRET);
}

test('E2E: 10-member Manual Add & Invite -> complete-join -> Admin pending -> Approve -> my-memberships + multi-church isolation', async () => {
  // In-memory store simulating DB tables
  let nextUserId = 100;
  let nextMemberId = 200;
  let nextInvId = 300;
  let nextMcId = 400;

  const users: any[] = [
    { id: 1, phone: '+919000000001', fullName: 'CH001 Admin', role: { name: 'CHURCH_ADMIN' } },
    { id: 2, phone: '+919000000002', fullName: 'CH002 Admin', role: { name: 'CHURCH_ADMIN' } },
  ];
  const members: any[] = [];
  const invitations: any[] = [];
  const memberChurches: any[] = [
    { id: 1, userId: 1, churchId: 1, membershipType: 'PRIMARY', approvalStatus: 'APPROVED', isActive: true, church: { id: 1, churchCode: 'CH001', name: 'CSI Mudalur' } },
    { id: 2, userId: 2, churchId: 2, membershipType: 'PRIMARY', approvalStatus: 'APPROVED', isActive: true, church: { id: 2, churchCode: 'CH002', name: 'CSI Other' } },
  ];

  const orig = {
    churchFindUnique: prisma.church.findUnique,
    memberFindFirst: prisma.member.findFirst,
    memberCreate: prisma.member.create,
    invFindUnique: prisma.churchInvitation.findUnique,
    invFindFirst: prisma.churchInvitation.findFirst,
    invCreate: prisma.churchInvitation.create,
    invUpdate: prisma.churchInvitation.update,
    otpFindFirst: prisma.otpVerification.findFirst,
    mcFindMany: prisma.memberChurch.findMany,
    mcFindUnique: prisma.memberChurch.findUnique,
    mcUpdate: prisma.memberChurch.update,
    tx: prisma.$transaction,
  };

  (prisma.church as any).findUnique = async ({ where }: any) =>
    where.id === 1
      ? { id: 1, churchCode: 'CH001', name: 'CSI Mudalur', isActive: true }
      : { id: 2, churchCode: 'CH002', name: 'CSI Other', isActive: true };

  (prisma.member as any).findFirst = async ({ where }: any) => {
    if (where?.churchId && where?.OR) {
      return members.find((m) => m.churchId === where.churchId && (m.phone === where.OR[0]?.phone || m.email === where.OR[1]?.email)) ?? null;
    }
    if (where?.userId) return members.find((m) => m.userId === where.userId) ?? null;
    return null;
  };
  (prisma.member as any).create = async ({ data }: any) => {
    const m = { id: nextMemberId++, userId: null, ...data };
    members.push(m);
    return m;
  };
  (prisma.churchInvitation as any).findFirst = async () => null;
  (prisma.churchInvitation as any).findUnique = async ({ where }: any) =>
    invitations.find((i) => i.code === where.code) ?? null;
  (prisma.churchInvitation as any).create = async ({ data }: any) => {
    const inv = { id: nextInvId++, status: 'PENDING', acceptedByUserId: null, ...data };
    invitations.push(inv);
    return inv;
  };
  (prisma.churchInvitation as any).update = async ({ where, data }: any) => {
    const inv = invitations.find((i) => i.id === where.id);
    Object.assign(inv, data);
    return inv;
  };
  (prisma.otpVerification as any).findFirst = async ({ where }: any) => {
    if (where?.email) return { id: 1, email: where.email, otpHash: hashEmailOtp(where.email, '123456'), attempts: 0, verified: false };
    if (where?.phone) return { id: 2, phone: where.phone, otpHash: hashEmailOtp(where.phone, '654321'), attempts: 0, verified: false };
    return null;
  };
  (prisma.memberChurch as any).findMany = async ({ where }: any) => {
    return memberChurches.filter((mc) => {
      if (where?.userId !== undefined && mc.userId !== where.userId) return false;
      if (where?.isActive !== undefined && mc.isActive !== where.isActive) return false;
      if (where?.approvalStatus !== undefined && mc.approvalStatus !== where.approvalStatus) return false;
      if (where?.churchId?.in && !where.churchId.in.includes(mc.churchId)) return false;
      if (typeof where?.churchId === 'number' && mc.churchId !== where.churchId) return false;
      return true;
    });
  };
  (prisma.memberChurch as any).findUnique = async ({ where }: any) => {
    if (where?.userId_churchId) {
      return memberChurches.find((mc) => mc.userId === where.userId_churchId.userId && mc.churchId === where.userId_churchId.churchId) ?? null;
    }
    return memberChurches.find((mc) => mc.id === Number(where.id)) ?? null;
  };
  (prisma.memberChurch as any).update = async ({ where, data }: any) => {
    const mc = memberChurches.find((m) => m.id === where.id);
    Object.assign(mc, data);
    return mc;
  };

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      userRole: { upsert: async () => ({ id: 3, name: 'CHURCH_MEMBER' }) },
      user: {
        findFirst: async ({ where }: any) => users.find((u) => u.phone === where.phone) ?? null,
        findUnique: async ({ where }: any) => users.find((u) => u.id === where.id) ?? null,
        create: async ({ data }: any) => {
          const u = { id: nextUserId++, ...data, role: { name: 'CHURCH_MEMBER' } };
          users.push(u);
          return u;
        },
        update: async ({ where, data }: any) => {
          const u = users.find((x) => x.id === where.id);
          Object.assign(u, data);
          return u;
        },
      },
      member: {
        findMany: async ({ where }: any) => members.filter((m) => m.email === where.email),
        findFirst: async ({ where }: any) => {
          if (where?.userId) return members.find((m) => m.userId === where.userId) ?? null;
          if (where?.email) return members.find((m) => m.email === where.email) ?? null;
          if (where?.phone) return members.find((m) => m.phone === where.phone) ?? null;
          return null;
        },
        update: async ({ where, data }: any) => {
          const m = members.find((x) => x.id === where.id);
          Object.assign(m, data);
          return m;
        },
        create: async ({ data }: any) => {
          const m = { id: nextMemberId++, ...data };
          members.push(m);
          return m;
        },
      },
      memberChurch: {
        findUnique: async ({ where }: any) =>
          memberChurches.find((mc) => mc.userId === where.userId_churchId.userId && mc.churchId === where.userId_churchId.churchId) ?? null,
        count: async ({ where }: any) =>
          memberChurches.filter((mc) => mc.userId === where.userId && mc.isActive === true).length,
        create: async ({ data }: any) => {
          const mc = { id: nextMcId++, ...data, church: { id: data.churchId, churchCode: `CH00${data.churchId}`, name: 'CSI Mudalur' } };
          memberChurches.push(mc);
          return mc;
        },
      },
      churchInvitation: {
        updateMany: async ({ where, data }: any) => {
          const inv = invitations.find((i) => i.id === where.id && where.status.in.includes(i.status));
          if (!inv) return { count: 0 };
          Object.assign(inv, data);
          return { count: 1 };
        },
      },
    };
    return fn(tx);
  };

  const app = express();
  app.use(express.json());
  app.use('/api/invitations', invitationsRouter);
  app.use('/api', churchesRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  const base = `http://127.0.0.1:${port}`;
  const admin1Token = signToken({ userId: 1, phone: '+919000000001', fullName: 'CH001 Admin', role: 'CHURCH_ADMIN' });
  const admin2Token = signToken({ userId: 2, phone: '+919000000002', fullName: 'CH002 Admin', role: 'CHURCH_ADMIN' });

  try {
    // 1. Invite & complete-join 10 distinct members for CH001
    const memberTokens: string[] = [];
    for (let i = 1; i <= 10; i++) {
      const email = `member${i}@example.com`;
      const phone = `+9198765400${String(i).padStart(2, '0')}`;
      const invRes = await fetch(`${base}/api/invitations/manual-add-invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin1Token}`, 'x-church-id': '1' },
        body: JSON.stringify({ fullName: `Test Member ${i}`, phone, email }),
      });
      assert.equal(invRes.status, 201);
      const invJson = (await invRes.json()) as any;
      const code = invJson.invitation.code;

      const joinRes = await fetch(`${base}/api/invitations/complete-join/${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, emailOtp: '123456', phone, phoneOtp: '654321' }),
      });
      assert.equal(joinRes.status, 201);
      const joinJson = (await joinRes.json()) as any;
      assert.equal(joinJson.membership.approvalStatus, 'PENDING');
      memberTokens.push(joinJson.token);
    }

    // 2. Verify CH001 Admin sees all 10 pending requests, CH002 Admin sees 0
    const pend1Res = await fetch(`${base}/api/admin/memberships/pending`, {
      headers: { Authorization: `Bearer ${admin1Token}` },
    });
    assert.equal(pend1Res.status, 200);
    const pend1Json = (await pend1Res.json()) as any;
    assert.equal(pend1Json.memberships.length, 10);

    const pend2Res = await fetch(`${base}/api/admin/memberships/pending`, {
      headers: { Authorization: `Bearer ${admin2Token}` },
    });
    assert.equal(pend2Res.status, 200);
    const pend2Json = (await pend2Res.json()) as any;
    assert.equal(pend2Json.memberships.length, 0);

    // 3. Approve all 10 and verify each member sees APPROVED CH001 membership
    for (const mc of pend1Json.memberships) {
      const appRes = await fetch(`${base}/api/admin/memberships/${mc.id}/approve`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${admin1Token}` },
      });
      assert.equal(appRes.status, 200);
    }

    for (const tok of memberTokens) {
      const myRes = await fetch(`${base}/api/churches/my-memberships`, {
        headers: { Authorization: `Bearer ${tok}` },
      });
      assert.equal(myRes.status, 200);
      const myJson = (await myRes.json()) as any;
      assert.equal(myJson.memberships.length, 1);
      assert.equal(myJson.memberships[0].approvalStatus, 'APPROVED');
      assert.equal(myJson.memberships[0].churchId, 1);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    prisma.church.findUnique = orig.churchFindUnique;
    prisma.member.findFirst = orig.memberFindFirst;
    prisma.member.create = orig.memberCreate;
    prisma.churchInvitation.findUnique = orig.invFindUnique;
    prisma.churchInvitation.findFirst = orig.invFindFirst;
    prisma.churchInvitation.create = orig.invCreate;
    prisma.churchInvitation.update = orig.invUpdate;
    prisma.otpVerification.findFirst = orig.otpFindFirst;
    prisma.memberChurch.findMany = orig.mcFindMany;
    prisma.memberChurch.findUnique = orig.mcFindUnique;
    prisma.memberChurch.update = orig.mcUpdate;
    prisma.$transaction = orig.tx;
  }
});
