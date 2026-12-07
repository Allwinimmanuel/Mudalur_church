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
    const json = await res.json();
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
