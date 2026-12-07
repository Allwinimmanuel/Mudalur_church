import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import { prisma } from '../src/lib/prisma';
import invitationsRouter from '../src/routes/invitations.routes';
import { hashEmailOtp } from '../src/utils/emailOtp';

function hashOtp(identifier: string, otp: string): string {
  return hashEmailOtp(identifier, otp);
}

async function postCompleteJoin(code: string, body: Record<string, unknown>): Promise<{ status: number; body: any }> {
  const app = express();
  app.use(express.json());
  app.use('/api/invitations', invitationsRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/invitations/complete-join/${code}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as any;
    return { status: res.status, body: json };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function setupOtpMocks(email: string, phone: string, emailOtp = '123456', phoneOtp = '654321') {
  const origFindFirst = prisma.otpVerification.findFirst;
  (prisma.otpVerification as any).findFirst = async (args: any) => {
    if (args?.where?.email === email) {
      return { id: 1, email, otpHash: hashOtp(email, emailOtp), attempts: 0, verified: false };
    }
    if (args?.where?.phone === phone) {
      return { id: 2, phone, otpHash: hashOtp(phone, phoneOtp), attempts: 0, verified: false };
    }
    return null;
  };
  return () => {
    (prisma.otpVerification as any).findFirst = origFindFirst;
  };
}

test('1. Invited existing Member with userId resolves member.userId and creates PENDING MemberChurch', async () => {
  const email = 'sam@example.com';
  const phone = '+919876543210';
  const restoreOtp = setupOtpMocks(email, phone);
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origTx = prisma.$transaction;

  let createdMembership: any = null;
  let updatedInvitation: any = null;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 100,
    code: 'SAMINV1',
    churchId: 1,
    invitedEmail: email,
    invitedName: 'Sam',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 60_000),
  });

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      user: {
        findFirst: async () => ({ id: 16, phone, fullName: 'Sam', role: { name: 'CHURCH_MEMBER' } }),
        findUnique: async () => ({ id: 16, phone, fullName: 'Sam', role: { name: 'CHURCH_MEMBER' } }),
        update: async () => ({ id: 16 }),
      },
      member: {
        findFirst: async () => ({ id: 10, userId: 16, email, phone, fullName: 'Sam' }),
        findMany: async () => [{ id: 10, userId: 16, email, phone, fullName: 'Sam' }],
      },
      memberChurch: {
        findUnique: async () => null,
        count: async () => 0,
        create: async (args: any) => {
          createdMembership = args.data;
          return { id: 501, ...args.data };
        },
      },
      churchInvitation: {
        updateMany: async (args: any) => {
          updatedInvitation = args.data;
          return { count: 1 };
        },
      },
      notification: { createMany: async () => ({ count: 0 }) },
    };
    return fn(tx);
  };

  try {
    const res = await postCompleteJoin('SAMINV1', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 201);
    assert.equal(createdMembership.userId, 16);
    assert.equal(createdMembership.churchId, 1);
    assert.equal(createdMembership.approvalStatus, 'PENDING');
    assert.equal(updatedInvitation.acceptedByUserId, 16);
  } finally {
    restoreOtp();
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma as any).$transaction = origTx;
  }
});

test('2. Invited existing Member with userId=null creates User and atomically links member.userId', async () => {
  const email = 'unlinked@example.com';
  const phone = '+919876543211';
  const restoreOtp = setupOtpMocks(email, phone);
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origTx = prisma.$transaction;

  let linkedMemberUserId: number | null = null;
  let createdMembership: any = null;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 101,
    code: 'UNLINK1',
    churchId: 1,
    invitedEmail: email,
    invitedName: 'Unlinked Member',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 60_000),
  });

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      userRole: { upsert: async () => ({ id: 3, name: 'CHURCH_MEMBER' }) },
      user: {
        findFirst: async () => null,
        create: async () => ({ id: 22, phone, fullName: 'Unlinked Member', role: { name: 'CHURCH_MEMBER' } }),
      },
      member: {
        findFirst: async () => ({ id: 11, userId: null, email, phone, fullName: 'Unlinked Member' }),
        findMany: async () => [{ id: 11, userId: null, email, phone, fullName: 'Unlinked Member' }],
        update: async (args: any) => {
          linkedMemberUserId = args.data.userId;
          return { id: 11, userId: args.data.userId };
        },
      },
      memberChurch: {
        findUnique: async () => null,
        count: async () => 0,
        create: async (args: any) => {
          createdMembership = args.data;
          return { id: 502, ...args.data };
        },
      },
      churchInvitation: { updateMany: async () => ({ count: 1 }) },
    };
    return fn(tx);
  };

  try {
    const res = await postCompleteJoin('UNLINK1', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 201);
    assert.equal(linkedMemberUserId, 22);
    assert.equal(createdMembership.userId, 22);
    assert.equal(createdMembership.approvalStatus, 'PENDING');
  } finally {
    restoreOtp();
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma as any).$transaction = origTx;
  }
});

test('3. New user with no Member and no User creates User, Member, and PRIMARY PENDING MemberChurch', async () => {
  const email = 'newuser@example.com';
  const phone = '+919876543212';
  const restoreOtp = setupOtpMocks(email, phone);
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origTx = prisma.$transaction;

  let createdMember: any = null;
  let createdMembership: any = null;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 102,
    code: 'NEWUSR1',
    churchId: 1,
    memberId: null,
    invitedEmail: email,
    invitedName: 'New User',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 60_000),
  });

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      userRole: { upsert: async () => ({ id: 3, name: 'CHURCH_MEMBER' }) },
      user: {
        findFirst: async () => null,
        create: async () => ({ id: 30, phone, fullName: 'New User', role: { name: 'CHURCH_MEMBER' } }),
      },
      member: {
        findFirst: async () => null,
        findMany: async () => [],
        create: async (args: any) => {
          createdMember = args.data;
          return { id: 300, ...args.data };
        },
      },
      memberChurch: {
        findUnique: async () => null,
        count: async () => 0,
        create: async (args: any) => {
          createdMembership = args.data;
          return { id: 503, ...args.data };
        },
      },
      churchInvitation: { updateMany: async () => ({ count: 1 }) },
    };
    return fn(tx);
  };

  try {
    const res = await postCompleteJoin('NEWUSR1', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 201);
    assert.equal(createdMember.userId, 30);
    assert.equal(createdMembership.userId, 30);
    assert.equal(createdMembership.membershipType, 'PRIMARY');
    assert.equal(createdMembership.approvalStatus, 'PENDING');
  } finally {
    restoreOtp();
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma as any).$transaction = origTx;
  }
});

test('4. Cross-user conflict when inv.memberId belongs to User A and phone belongs to User B returns 409', async () => {
  const email = 'sam@example.com';
  const phone = '+919876543213';
  const restoreOtp = setupOtpMocks(email, phone);
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origTx = prisma.$transaction;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 103,
    code: 'CONFL1',
    churchId: 1,
    invitedEmail: email,
    invitedName: 'Sam',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 60_000),
  });

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      user: {
        findFirst: async () => ({ id: 7, phone, fullName: 'Other User', role: { name: 'CHURCH_MEMBER' } }),
      },
      member: {
        findFirst: async () => ({ id: 10, userId: 16, email }),
        findMany: async () => [{ id: 10, userId: 16, email }],
      },
    };
    return fn(tx);
  };

  try {
    const res = await postCompleteJoin('CONFL1', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 409);
  } finally {
    restoreOtp();
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma as any).$transaction = origTx;
  }
});

test('5. Duplicate email/phone across two different users returns 409', async () => {
  const email = 'usera@example.com';
  const phone = '+919876543214';
  const restoreOtp = setupOtpMocks(email, phone);
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origTx = prisma.$transaction;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 104,
    code: 'CONFL2',
    churchId: 1,
    memberId: null,
    invitedEmail: email,
    invitedName: 'User A',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 60_000),
  });

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      user: {
        findFirst: async () => ({ id: 7, phone, fullName: 'User B', role: { name: 'CHURCH_MEMBER' } }),
      },
      member: {
        findFirst: async () => ({ id: 20, userId: 16, email }),
        findMany: async () => [{ id: 20, userId: 16, email }],
      },
    };
    return fn(tx);
  };

  try {
    const res = await postCompleteJoin('CONFL2', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 409);
  } finally {
    restoreOtp();
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma as any).$transaction = origTx;
  }
});

test('6. Duplicate invitedEmail across multiple Member records returns 409', async () => {
  const email = 'dup@example.com';
  const phone = '+919876543215';
  const restoreOtp = setupOtpMocks(email, phone);
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origTx = prisma.$transaction;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 105,
    code: 'DUPEMAIL1',
    churchId: 1,
    invitedEmail: email,
    invitedName: 'Dup User',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 60_000),
  });

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      user: { findFirst: async () => null },
      member: {
        findFirst: async () => ({ id: 40, userId: 40, email }),
        findMany: async () => [
          { id: 40, userId: 40, email },
          { id: 41, userId: 41, email },
        ],
      },
    };
    return fn(tx);
  };

  try {
    const res = await postCompleteJoin('DUPEMAIL1', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 409);
  } finally {
    restoreOtp();
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma as any).$transaction = origTx;
  }
});

test('7. Already-claimed or concurrent invitation acceptance returns 409', async () => {
  const email = 'race@example.com';
  const phone = '+919876543216';
  const restoreOtp = setupOtpMocks(email, phone);
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origTx = prisma.$transaction;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 106,
    code: 'RACE1',
    churchId: 1,
    invitedEmail: email,
    invitedName: 'Race User',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 60_000),
  });

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      user: {
        findFirst: async () => ({ id: 50, phone, fullName: 'Race User', role: { name: 'CHURCH_MEMBER' } }),
        findUnique: async () => ({ id: 50, phone, fullName: 'Race User', role: { name: 'CHURCH_MEMBER' } }),
        update: async () => ({ id: 50 }),
      },
      member: {
        findFirst: async () => ({ id: 50, userId: 50, email, phone, fullName: 'Race User' }),
        findMany: async () => [{ id: 50, userId: 50, email, phone, fullName: 'Race User' }],
      },
      memberChurch: {
        findUnique: async () => null,
        count: async () => 0,
        create: async (args: any) => ({ id: 506, ...args.data }),
      },
      churchInvitation: {
        updateMany: async () => ({ count: 0 }),
      },
    };
    return fn(tx);
  };

  try {
    const res = await postCompleteJoin('RACE1', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 409);
  } finally {
    restoreOtp();
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma as any).$transaction = origTx;
  }
});

test('8. MemberChurch.create failure rolls back transaction and returns 500 instead of 201', async () => {
  const email = 'rollback@example.com';
  const phone = '+919876543217';
  const restoreOtp = setupOtpMocks(email, phone);
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origTx = prisma.$transaction;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 107,
    code: 'ROLLBACK1',
    churchId: 1,
    invitedEmail: email,
    invitedName: 'Rollback User',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 60_000),
  });

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      userRole: { upsert: async () => ({ id: 3, name: 'CHURCH_MEMBER' }) },
      user: {
        findFirst: async () => null,
        create: async () => ({ id: 60, phone, fullName: 'Rollback User', role: { name: 'CHURCH_MEMBER' } }),
      },
      member: {
        findFirst: async () => null,
        findMany: async () => [],
        create: async (args: any) => ({ id: 600, ...args.data }),
      },
      memberChurch: {
        findUnique: async () => null,
        create: async () => {
          throw new Error('Simulated MemberChurch.create failure');
        },
      },
    };
    return fn(tx);
  };

  try {
    const res = await postCompleteJoin('ROLLBACK1', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 500);
  } finally {
    restoreOtp();
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma as any).$transaction = origTx;
  }
});

test('9. Unlinked Manual-Add Member (userId=null) with phone belonging to another Member returns 409', async () => {
  const email = 'harshan@example.com';
  const phone = '+919984204090';
  const restoreOtp = setupOtpMocks(email, phone);
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origTx = prisma.$transaction;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 108,
    code: 'BCA6E232C801',
    churchId: 1,
    invitedEmail: email,
    invitedName: 'Harshan',
    status: 'SENT',
    expiresAt: new Date(Date.now() + 60_000),
  });

  (prisma as any).$transaction = async (fn: any) => {
    const tx = {
      otpVerification: { updateMany: async () => ({ count: 2 }) },
      user: {
        findFirst: async () => ({ id: 17, phone, fullName: 'Raja', role: { name: 'CHURCH_MEMBER' } }),
      },
      member: {
        findMany: async () => [{ id: 12, userId: null, email, phone: '+917530069541', fullName: 'Harshan' }],
        findFirst: async (args: any) => {
          if (args?.where?.userId === 17) {
            return { id: 11, userId: 17, fullName: 'Raja' };
          }
          return null;
        },
      },
    };
    return fn(tx);
  };

  try {
    const res = await postCompleteJoin('BCA6E232C801', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 409);
  } finally {
    restoreOtp();
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma as any).$transaction = origTx;
  }
});

test('10. Expired or revoked invitation returns 400', async () => {
  const email = 'expired@example.com';
  const phone = '+919876543218';
  const origInvFindUnique = prisma.churchInvitation.findUnique;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 109,
    code: 'EXPIRED1',
    churchId: 1,
    invitedEmail: email,
    invitedName: 'Expired User',
    status: 'REVOKED',
    expiresAt: new Date(Date.now() - 60_000),
  });

  try {
    const res = await postCompleteJoin('EXPIRED1', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 400);
  } finally {
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
  }
});

test('11. Already accepted invitation cannot be accepted again (returns 400)', async () => {
  const email = 'accepted@example.com';
  const phone = '+919876543219';
  const origInvFindUnique = prisma.churchInvitation.findUnique;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 110,
    code: 'ACCEPTED1',
    churchId: 1,
    invitedEmail: email,
    invitedName: 'Accepted User',
    status: 'ACCEPTED',
    expiresAt: new Date(Date.now() + 60_000),
  });

  try {
    const res = await postCompleteJoin('ACCEPTED1', {
      email,
      emailOtp: '123456',
      phone,
      phoneOtp: '654321',
    });
    assert.equal(res.status, 400);
  } finally {
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
  }
});

test('12. Manual Add & Invite creates Member with userId=null and ChurchInvitation', async () => {
  const origMemberFindFirst = prisma.member.findFirst;
  const origMemberCreate = prisma.member.create;
  const origInvCreate = prisma.churchInvitation.create;
  const origInvUpdate = prisma.churchInvitation.update;
  const origChurchFindUnique = prisma.church.findUnique;

  let createdMemberData: any = null;
  (prisma.member as any).findFirst = async () => null;
  (prisma.member as any).create = async (args: any) => {
    createdMemberData = args.data;
    return { id: 700, userId: null, ...args.data };
  };
  (prisma.churchInvitation as any).create = async (args: any) => ({
    id: 701,
    status: 'PENDING',
    ...args.data,
  });
  (prisma.churchInvitation as any).update = async (args: any) => ({
    id: 701,
    status: args.data.status,
    code: 'MOCKCODE',
  });
  (prisma.church as any).findUnique = async () => ({ name: 'CSI Mudalur Test Church', churchCode: 'CH001' });

  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.user = { userId: 1, role: 'SUPER_ADMIN' };
    req.churchId = 1;
    next();
  });
  app.use('/api/invitations', invitationsRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const jwt = require('jsonwebtoken');
  const token = jwt.sign(
    { userId: 1, phone: '+919000000000', fullName: 'Super Admin', role: 'SUPER_ADMIN' },
    process.env.JWT_SECRET || 'dev-secret-change-in-production'
  );
  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/invitations/manual-add-invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        fullName: 'Manual Test',
        phone: '9876543220',
        email: 'MANUAL@Example.com',
      }),
    });
    const json = (await res.json()) as any;
    assert.equal(res.status, 201);
    assert.equal(createdMemberData.email, 'manual@example.com');
    assert.equal(json.member.userId, null);
    assert.ok(json.invitation.code);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    (prisma.member as any).findFirst = origMemberFindFirst;
    (prisma.member as any).create = origMemberCreate;
    (prisma.churchInvitation as any).create = origInvCreate;
    (prisma.churchInvitation as any).update = origInvUpdate;
    (prisma.church as any).findUnique = origChurchFindUnique;
  }
});

test('13. Authenticated /accept/:code rejects when logged-in user (Alvin) differs from invitedEmail (Harshan)', async () => {
  const origInvFindUnique = prisma.churchInvitation.findUnique;
  const origMemberFindFirst = prisma.member.findFirst;

  (prisma.churchInvitation as any).findUnique = async () => ({
    id: 111,
    code: 'HARSHAN1',
    churchId: 1,
    invitedEmail: 'harshan@example.com',
    invitedName: 'Harshan',
    status: 'SENT',
    expiresAt: new Date(Date.now() + 60_000),
  });
  (prisma.member as any).findFirst = async () => ({
    id: 5,
    userId: 5,
    email: 'alvin@example.com',
    fullName: 'Alvin',
  });

  const app = express();
  app.use(express.json());
  app.use('/api/invitations', invitationsRouter);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };

  const jwt = require('jsonwebtoken');
  const token = jwt.sign(
    { userId: 5, phone: '+919000000005', fullName: 'Alvin', role: 'CHURCH_MEMBER' },
    process.env.JWT_SECRET || 'dev-secret-change-in-production'
  );
  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/invitations/accept/HARSHAN1`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 409);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    (prisma.churchInvitation as any).findUnique = origInvFindUnique;
    (prisma.member as any).findFirst = origMemberFindFirst;
  }
});

test('14. resolveInvitationFrontendBase allows QA Preview, blocks Prod in QA, and rejects unknown/malicious origins', () => {
  const { resolveInvitationFrontendBase } = require('../src/routes/invitations.routes');
  const origAppEnv = process.env.APP_ENV;
  const origFrontendUrl = process.env.FRONTEND_URL;

  try {
    process.env.APP_ENV = 'qa';
    process.env.FRONTEND_URL = 'https://mudalur-church-git-qa-church2026s-projects.vercel.app';

    // Approved QA Preview origin
    assert.equal(
      resolveInvitationFrontendBase('https://mudalur-church-abc123-church2026s-projects.vercel.app'),
      'https://mudalur-church-abc123-church2026s-projects.vercel.app'
    );
    // Production domain blocked in QA
    assert.equal(
      resolveInvitationFrontendBase('https://mudalur-church.vercel.app'),
      'https://mudalur-church-git-qa-church2026s-projects.vercel.app'
    );
    // Unknown origin rejected -> fallback
    assert.equal(
      resolveInvitationFrontendBase('https://evil-phishing-site.com'),
      'https://mudalur-church-git-qa-church2026s-projects.vercel.app'
    );
    // Malicious non-http origin rejected -> fallback
    assert.equal(
      resolveInvitationFrontendBase('javascript:alert(1)'),
      'https://mudalur-church-git-qa-church2026s-projects.vercel.app'
    );

    // Production environment allows Production domain
    process.env.APP_ENV = 'production';
    process.env.FRONTEND_URL = 'https://mudalur-church.vercel.app';
    assert.equal(
      resolveInvitationFrontendBase('https://mudalur-church.vercel.app'),
      'https://mudalur-church.vercel.app'
    );
  } finally {
    process.env.APP_ENV = origAppEnv;
    process.env.FRONTEND_URL = origFrontendUrl;
  }
});
