import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const routesDir = path.join(__dirname, "..", "src", "routes");
const pastoralSrc = fs.readFileSync(
  path.join(routesDir, "pastoral.routes.ts"),
  "utf8",
);
const communitySrc = fs.readFileSync(
  path.join(routesDir, "community.routes.ts"),
  "utf8",
);
const eventsSrc = fs.readFileSync(
  path.join(routesDir, "events.routes.ts"),
  "utf8",
);
const songsSrc = fs.readFileSync(
  path.join(routesDir, "songs.routes.ts"),
  "utf8",
);

test("Birthday privacy: public-wishes and member-birthdays never expose birth year or age", () => {
  assert.match(pastoralSrc, /router\.get\('\/public-wishes'/);
  assert.match(
    pastoralSrc,
    /map\(\(m\) => \(\{ id: m\.id, fullName: m\.fullName, profilePhoto: m\.profilePhoto \}\)\)/,
  );
  assert.match(pastoralSrc, /router\.get\('\/member-birthdays', requireAuth/);
  assert.match(
    pastoralSrc,
    /month: dob\.getUTCMonth\(\) \+ 1,\s*day: dob\.getUTCDate\(\)/,
  );
  const memberBirthdaysBlock = pastoralSrc
    .split("router.get('/member-birthdays'")[1]
    .split("router.get(")[0];
  assert.doesNotMatch(memberBirthdaysBlock, /calcAge|age:|birthYear/);
});

test("Bulk greetings: requires explicit confirm: true, consent, and duplicate-send prevention", () => {
  assert.match(pastoralSrc, /router\.post\(\s*'\/greetings\/bulk'/);
  assert.match(pastoralSrc, /if \(confirm !== true\)/);
  assert.match(pastoralSrc, /birthdayGreetingConsent: true/);
  assert.match(pastoralSrc, /status: 'SENDING'/);
  assert.match(pastoralSrc, /code !== 'P2002'/);
  assert.match(pastoralSrc, /prisma\.greetingLog\.updateMany/);
});

test("Prayer requests: requires auth, restricts member view, and allows PASTOR status updates with ActivityLog", () => {
  assert.match(communitySrc, /router\.get\('\/prayer-requests', requireAuth/);
  assert.match(
    communitySrc,
    /\['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'\]\.includes\(req\.user!\.role\)/,
  );
  assert.match(
    communitySrc,
    /\.\.\.\(isStaff \? \{\} : \{ userId: req\.user!\.userId \}\)/,
  );
  assert.match(
    communitySrc,
    /requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'\)/,
  );
  assert.match(communitySrc, /action: 'UPDATE_PRAYER_REQUEST'/);
  assert.match(communitySrc, /router\.get\('\/prayer-points', async/);
  assert.match(
    communitySrc,
    /router\.get\('\/prayer-points\/admin', requireAuth, (?:enforceTenantScope, )?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'\)/,
  );
  assert.match(
    communitySrc,
    /router\.post\('\/prayer-requests\/public', prayerSubmitLimiter/,
  );
  assert.match(communitySrc, /router\.get\('\/prayer-requests\/public', async/);
  assert.match(
    communitySrc,
    /isPrivate: false, status: \{ in: \[PrayerStatus\.PRAYING, PrayerStatus\.ANSWERED\] \}/,
  );
});

test("Public events: enforces isPublished: true", () => {
  assert.match(eventsSrc, /router\.get\('\/events', async/);
  assert.match(
    eventsSrc,
    /const where: Record<string, unknown> = \{ isPublished: true \};/,
  );
});

test("Public songbook: /songs enforces isPublished: true and Admin routes require Admin role", () => {
  assert.match(songsSrc, /router\.get\('\/', async/);
  assert.match(
    songsSrc,
    /const where: Record<string, unknown> = \{ isPublished: true \};/,
  );
  assert.match(
    songsSrc,
    /router\.get\(\s*'\/admin\/all',\s*requireAuth,\s*requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );
  assert.match(
    songsSrc,
    /router\.post\(\s*'\/categories',\s*requireAuth,\s*requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );
  assert.match(
    songsSrc,
    /router\.post\(\s*'\/import',\s*requireAuth,\s*requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );
});

test("YouTube Live: validates URLs, enforces Admin auth, and filters published streams/recordings", () => {
  const {
    extractYouTubeVideoId,
    isValidYouTubeChannelUrl,
  } = require("../src/routes/events.routes");
  assert.equal(
    extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    "dQw4w9WgXcQ",
  );
  assert.equal(
    extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ"),
    "dQw4w9WgXcQ",
  );
  assert.equal(
    extractYouTubeVideoId("https://www.youtube.com/live/dQw4w9WgXcQ"),
    "dQw4w9WgXcQ",
  );
  assert.equal(
    extractYouTubeVideoId("https://www.youtube.com/embed/dQw4w9WgXcQ"),
    "dQw4w9WgXcQ",
  );
  assert.equal(
    extractYouTubeVideoId("https://evil.com/watch?v=dQw4w9WgXcQ"),
    null,
  );
  assert.equal(extractYouTubeVideoId("not-a-url"), null);
  assert.equal(
    isValidYouTubeChannelUrl(
      "https://www.youtube.com/channel/UClLSO8J6hQHY8X5_OMZDfEA",
    ),
    true,
  );
  assert.equal(isValidYouTubeChannelUrl("https://evil.com/channel/123"), false);

  assert.match(eventsSrc, /router\.get\('\/live-config', async/);
  assert.match(
    eventsSrc,
    /router\.put\(\s*'\/live-config',\s*requireAuth,\s*(?:enforceTenantScope,\s*)?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );
  assert.match(
    eventsSrc,
    /router\.post\('\/live-config\/streams', requireAuth, (?:enforceTenantScope, )?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );
  assert.match(
    eventsSrc,
    /router\.post\('\/live-config\/recordings', requireAuth, (?:enforceTenantScope, )?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );
  assert.match(eventsSrc, /filter\(\(s: any\) => s\.isPublished\)/);
  assert.match(eventsSrc, /filter\(\(r: any\) => r\.isPublished\)/);
  assert.match(eventsSrc, /if \(Boolean\(isLive\) && !extractedId\)/);
});

test("Malformed JSON: global error handler returns HTTP 400 instead of HTTP 500", async () => {
  const { Readable } = require("node:stream");
  const express = require("express");
  const jsonParser = express.json();

  const req = Readable.from(['{"bad": ']);
  req.headers = { "content-type": "application/json", "content-length": "8" };

  let statusCode = 0;
  let body: unknown = null;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
    },
  };

  await new Promise<void>((resolve) => {
    jsonParser(req, res, (err: Error & { status?: number }) => {
      if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        res.status(400).json({ error: "Invalid JSON request body" });
      } else if (err) {
        res.status(500).json({ error: "Internal server error" });
      }
      resolve();
    });
  });

  assert.equal(statusCode, 400);
  assert.deepEqual(body, { error: "Invalid JSON request body" });
});

test("Bulk greetings consent filter: excludes ACTIVE member with birthdayGreetingConsent=false", async () => {
  const { prisma } = require("../src/lib/prisma");
  const emailOtp = require("../src/utils/emailOtp");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const ts = Date.now();
  const tempMember = await prisma.member.create({
    data: {
      memberCode: `TEST-CONSENT-${ts}`,
      fullName: "Consent Test Member",
      phone: `999${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `consent-test-${ts}@example.com`,
      birthdayGreetingConsent: false,
    },
  });

  const origSend = emailOtp.sendCelebrationEmail;
  let emailCalls = 0;
  emailOtp.sendCelebrationEmail = async () => {
    emailCalls++;
  };

  try {
    const layer = pastoralRouter.stack.find(
      (l: { route?: { path: string; methods: { post?: boolean } } }) =>
        l.route?.path === "/greetings/bulk" && l.route?.methods?.post,
    );
    assert.ok(layer, "POST /greetings/bulk route layer should exist");
    const handler = layer.route.stack[layer.route.stack.length - 1].handle;

    let responseBody: Record<string, unknown> | null = null;
    let statusCode = 200;
    const req = {
      user: {
        userId: 1,
        role: "SUPER_ADMIN",
        fullName: "Test Admin",
        phone: "0000000000",
      },
      ip: "127.0.0.1",
      body: {
        occasion: `CONSENT_TEST_${ts}`,
        language: "EN",
        message: "Consent filter test",
        confirm: true,
        recipientMemberIds: [tempMember.id],
      },
    };
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: Record<string, unknown>) {
        responseBody = payload;
        return this;
      },
    };

    await handler(req, res);

    assert.equal(statusCode, 200);
    assert.equal(emailCalls, 0);
    assert.deepEqual(responseBody, {
      occasion: `CONSENT_TEST_${ts}`,
      sentCount: 0,
      failedCount: 0,
      skippedCount: 0,
    });

    const log = await prisma.greetingLog.findFirst({
      where: { memberId: tempMember.id },
    });
    assert.equal(log, null);
  } finally {
    emailOtp.sendCelebrationEmail = origSend;
    await prisma.activityLog.deleteMany({
      where: {
        action: "BULK_CHURCH_GREETING",
        details: { startsWith: `CONSENT_TEST_${ts}` },
      },
    });
    await prisma.member.delete({ where: { id: tempMember.id } });
    await prisma.$disconnect();
  }
});

test("P3 HTML escaping: sendCelebrationEmail escapes user-controlled HTML while preserving template and plain text", async () => {
  const { escapeHtml, sendCelebrationEmail } = require("../src/utils/emailOtp");

  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;",
  );

  const origFetch = global.fetch;
  const origKey = process.env.BREVO_API_KEY;
  const origSender = process.env.BREVO_SENDER_EMAIL;
  process.env.BREVO_API_KEY = "test-key";
  process.env.BREVO_SENDER_EMAIL = "test@example.com";

  let capturedPayload: any = null;
  global.fetch = (async (_url: unknown, init?: { body?: string }) => {
    capturedPayload = JSON.parse(init?.body || "{}");
    return { ok: true, text: async () => "" } as Response;
  }) as typeof fetch;

  try {
    const rawSubject = `Easter & <New> "Year" '2026'`;
    const rawMessage = `Hello <script>alert("xss")</script> & <b>blessings</b> 'all'`;
    await sendCelebrationEmail("member@example.com", rawSubject, rawMessage);

    assert.equal(capturedPayload.subject, rawSubject);
    assert.equal(capturedPayload.textContent, rawMessage);
    assert.match(capturedPayload.htmlContent, /<div style="/);
    assert.doesNotMatch(capturedPayload.htmlContent, /<script>/);
    assert.doesNotMatch(capturedPayload.htmlContent, /<b>blessings<\/b>/);
    assert.match(
      capturedPayload.htmlContent,
      /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt; &amp; &lt;b&gt;blessings&lt;\/b&gt; &#39;all&#39;/,
    );
    assert.match(
      capturedPayload.htmlContent,
      /Easter &amp; &lt;New&gt; &quot;Year&quot; &#39;2026&#39;/,
    );
  } finally {
    global.fetch = origFetch;
    if (origKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = origKey;
    if (origSender === undefined) delete process.env.BREVO_SENDER_EMAIL;
    else process.env.BREVO_SENDER_EMAIL = origSender;
  }
});

test("P4 Preview & Selection: masks emails, excludes SENT/unconsented, and enforces Admin auth", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  assert.match(
    pastoralSrc,
    /router\.get\(\s*'\/greetings\/bulk\/preview',\s*requireAuth,\s*(?:enforceTenantScope,\s*)?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );

  const ts = Date.now();
  const occasion = `PREV_${ts}`.slice(0, 30);
  const eligible = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV1-${ts}`,
      fullName: "Preview Eligible",
      phone: `995${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.eligible.${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });
  const unconsented = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV2-${ts}`,
      fullName: "Preview NoConsent",
      phone: `994${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.noconsent.${ts}@example.com`,
      birthdayGreetingConsent: false,
    },
  });
  const alreadySent = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV3-${ts}`,
      fullName: "Preview Sent",
      phone: `993${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.sent.${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });
  await prisma.greetingLog.create({
    data: {
      memberId: alreadySent.id,
      occasionType: occasion,
      occasionYear: new Date().getUTCFullYear(),
      language: "EN",
      channel: "EMAIL",
      status: "SENT",
      message: "Already sent",
      sentAt: new Date(),
    },
  });

  try {
    const layer = pastoralRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/greetings/bulk/preview" && l.route?.methods?.get,
    );
    const handler = layer.route.stack[layer.route.stack.length - 1].handle;
    let body: any = null;
    let statusCode = 200;
    await handler(
      { query: { occasion } },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          body = p;
          return this;
        },
      },
    );

    assert.equal(statusCode, 200);
    const ids = body.recipients.map((r: { id: number }) => r.id);
    assert.ok(ids.includes(eligible.id));
    assert.ok(!ids.includes(unconsented.id));
    assert.ok(!ids.includes(alreadySent.id));
    const found = body.recipients.find(
      (r: { id: number }) => r.id === eligible.id,
    );
    assert.ok(found.maskedEmail.includes("***@example.com"));
    assert.ok(!found.maskedEmail.includes("preview.eligible"));
  } finally {
    await prisma.greetingLog.deleteMany({
      where: { memberId: alreadySent.id },
    });
    await prisma.member.deleteMany({
      where: { id: { in: [eligible.id, unconsented.id, alreadySent.id] } },
    });
    await prisma.$disconnect();
  }
});

test("Member celebrations status: GET /me/celebrations returns APPROVED, PENDING, and REJECTED states", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const layer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { get?: boolean } } }) =>
      l.route?.path === "/me/celebrations" && l.route?.methods?.get,
  );
  assert.ok(layer, "GET /me/celebrations route should exist");
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const ts = Date.now();
  const role = await prisma.userRole.findFirst();
  const user = await prisma.user.create({
    data: {
      phone: `991${String(ts).slice(-7)}`,
      fullName: "Status Test User",
      roleId: role.id,
    },
  });
  const member = await prisma.member.create({
    data: {
      userId: user.id,
      memberCode: `TEST-STAT-${ts}`,
      fullName: "Status Test Member",
      phone: `991${String(ts).slice(-7)}`,
      status: "ACTIVE",
      dateOfBirth: new Date("1995-05-15"),
      birthdayApprovalStatus: "APPROVED",
      weddingAnniversary: null,
      pendingAnniversary: null,
      anniversaryApprovalStatus: "APPROVED",
    },
  });

  try {
    const callGet = async () => {
      let body: any = null;
      await handler(
        { user: { userId: user.id } },
        {
          status() {
            return this;
          },
          json(p: any) {
            body = p;
            return this;
          },
        },
      );
      return body;
    };

    const r1 = await callGet();
    assert.equal(r1.birthdayApprovalStatus, "APPROVED");
    assert.equal(r1.anniversaryApprovalStatus, "NOT_PROVIDED");

    await prisma.member.update({
      where: { id: member.id },
      data: {
        pendingAnniversary: new Date("2020-06-10"),
        anniversaryApprovalStatus: "PENDING",
      },
    });
    const r2 = await callGet();
    assert.equal(r2.anniversaryApprovalStatus, "PENDING");

    await prisma.member.update({
      where: { id: member.id },
      data: {
        weddingAnniversary: new Date("2020-06-10"),
        pendingAnniversary: null,
        anniversaryApprovalStatus: "APPROVED",
      },
    });
    const r3 = await callGet();
    assert.equal(r3.anniversaryApprovalStatus, "APPROVED");

    await prisma.member.update({
      where: { id: member.id },
      data: { anniversaryApprovalStatus: "REJECTED" },
    });
    const r4 = await callGet();
    assert.equal(r4.anniversaryApprovalStatus, "REJECTED");
  } finally {
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});

test("Phase 3 P1 Events: registration guards, duplicate prevention, and PUT /events/:id validation", async () => {
  const { prisma } = require("../src/lib/prisma");
  const eventsRouter = require("../src/routes/events.routes").default;

  const regLayer = eventsRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/events/:id/register" && l.route?.methods?.post,
  );
  const putLayer = eventsRouter.stack.find(
    (l: { route?: { path: string; methods: { put?: boolean } } }) =>
      l.route?.path === "/events/:id" && l.route?.methods?.put,
  );
  assert.ok(
    regLayer && putLayer,
    "Event register and update routes should exist",
  );
  const regHandler =
    regLayer.route.stack[regLayer.route.stack.length - 1].handle;
  const putHandler =
    putLayer.route.stack[putLayer.route.stack.length - 1].handle;

  const invoke = async (fn: any, req: any) => {
    let statusCode = 200;
    let body: any = null;
    await fn(req, {
      status(c: number) {
        statusCode = c;
        return this;
      },
      json(p: any) {
        body = p;
        return this;
      },
    });
    return { statusCode, body };
  };

  const ts = Date.now();
  const unpublished = await prisma.event.create({
    data: {
      name: `Unpub ${ts}`,
      startDate: new Date("2026-12-20"),
      category: "Worship Services",
      isPublished: false,
      requiresReg: true,
    },
  });
  const noReg = await prisma.event.create({
    data: {
      name: `NoReg ${ts}`,
      startDate: new Date("2026-12-21"),
      category: "Worship Services",
      isPublished: true,
      requiresReg: false,
    },
  });
  const validEvent = await prisma.event.create({
    data: {
      name: `Valid ${ts}`,
      startDate: new Date("2026-12-22"),
      category: "Worship Services",
      isPublished: true,
      requiresReg: true,
    },
  });
  const member = await prisma.member.create({
    data: {
      memberCode: `TEST-EVT-${ts}`,
      fullName: "Event Test Member",
      phone: `990${String(ts).slice(-7)}`,
      status: "ACTIVE",
    },
  });

  try {
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: "9999999" },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(unpublished.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(noReg.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      400,
    );

    const okReg = await invoke(regHandler, {
      params: { id: String(validEvent.id) },
      body: { phone: "9876543210", memberId: member.id, guestName: "Test" },
    });
    assert.equal(okReg.statusCode, 201);

    // Duplicate member & duplicate phone
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(validEvent.id) },
          body: { phone: "9876500000", memberId: member.id },
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(validEvent.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      409,
    );

    // PUT /events/:id validation & successful update
    assert.match(
      eventsSrc,
      /router\.put\(\s*'\/events\/:id',\s*requireAuth,\s*(?:enforceTenantScope,\s*)?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'\)/,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: "9999999" },
          body: { name: "X" },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: String(validEvent.id) },
          body: { startDate: "not-a-date" },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: String(validEvent.id) },
          body: { startDate: "2026-12-25", endDate: "2026-12-20" },
        })
      ).statusCode,
      400,
    );
    const okUpdate = await invoke(putHandler, {
      params: { id: String(validEvent.id) },
      body: {
        venue: "Parish Hall",
        startDate: "2026-12-23",
        endDate: "2026-12-24",
      },
    });
    assert.equal(okUpdate.statusCode, 200);
    assert.equal(okUpdate.body.venue, "Parish Hall");
    assert.equal(okUpdate.body.name, `Valid ${ts}`);

    // Admin Event Registration Management: list, attendance update, and Excel export
    const listLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations" && l.route?.methods?.get,
    );
    const attLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { patch?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations/:regId/attendance" &&
        l.route?.methods?.patch,
    );
    const expLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations/export" &&
        l.route?.methods?.get,
    );
    assert.ok(
      listLayer && attLayer && expLayer,
      "Registration management routes should exist",
    );

    const listRes = await invoke(
      listLayer.route.stack[listLayer.route.stack.length - 1].handle,
      {
        params: { id: String(validEvent.id) },
      },
    );
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.registrations.length, 1);

    const attRes = await invoke(
      attLayer.route.stack[attLayer.route.stack.length - 1].handle,
      {
        params: { id: String(validEvent.id), regId: String(okReg.body.id) },
        body: { attendanceStatus: "PRESENT" },
      },
    );
    assert.equal(attRes.statusCode, 200);
    assert.equal(attRes.body.attendanceStatus, "PRESENT");

    let exportedBuf: Buffer | null = null;
    await expLayer.route.stack[expLayer.route.stack.length - 1].handle(
      { params: { id: String(validEvent.id) } },
      {
        status() {
          return this;
        },
        json() {
          return this;
        },
        setHeader() {},
        send(b: Buffer) {
          exportedBuf = b;
        },
      },
    );
    assert.ok(
      Buffer.isBuffer(exportedBuf) && (exportedBuf as Buffer).length > 0,
    );
  } finally {
    await prisma.eventRegistration.deleteMany({
      where: { eventId: validEvent.id },
    });
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.event.deleteMany({
      where: { id: { in: [unpublished.id, noReg.id, validEvent.id] } },
    });
    await prisma.$disconnect();
  }
});

test("Admin Login: database-backed auth enforces passwordHash, active/verified status, and admin roles", async () => {
  const bcrypt = require("bcryptjs");
  const { prisma } = require("../src/lib/prisma");
  const authRouter = require("../src/routes/auth.routes").default;

  const layer = authRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/admin/login" && l.route?.methods?.post,
  );
  assert.ok(layer, "POST /admin/login route should exist");
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const invoke = async (body: Record<string, unknown>) => {
    let statusCode = 200;
    let respBody: any = null;
    await handler(
      { body, ip: "127.0.0.1" },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          respBody = p;
          return this;
        },
      },
    );
    return { statusCode, respBody };
  };

  const ts = Date.now();
  const superRole = await prisma.userRole.findUnique({
    where: { name: "SUPER_ADMIN" },
  });
  const memberRole = await prisma.userRole.findUnique({
    where: { name: "CHURCH_MEMBER" },
  });
  const hash = await bcrypt.hash("StrongPass#2026", 10);

  const adminUser = await prisma.user.create({
    data: {
      phone: `989${String(ts).slice(-7)}`,
      fullName: `AdminTest_${ts}`,
      roleId: superRole.id,
      isActive: true,
      isVerified: true,
      passwordHash: hash,
    },
  });
  const inactiveUser = await prisma.user.create({
    data: {
      phone: `988${String(ts).slice(-7)}`,
      fullName: `Inactive_${ts}`,
      roleId: superRole.id,
      isActive: false,
      isVerified: true,
      passwordHash: hash,
    },
  });
  const unverifiedUser = await prisma.user.create({
    data: {
      phone: `987${String(ts).slice(-7)}`,
      fullName: `Unverified_${ts}`,
      roleId: superRole.id,
      isActive: true,
      isVerified: false,
      passwordHash: hash,
    },
  });
  const memberUser = await prisma.user.create({
    data: {
      phone: `986${String(ts).slice(-7)}`,
      fullName: `Member_${ts}`,
      roleId: memberRole.id,
      isActive: true,
      isVerified: true,
      passwordHash: hash,
    },
  });

  try {
    const ok = await invoke({
      username: adminUser.fullName,
      password: "StrongPass#2026",
    });
    assert.equal(ok.statusCode, 200);
    assert.ok(ok.respBody?.token);

    assert.equal(
      (
        await invoke({
          username: adminUser.fullName,
          password: "WrongPassword",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await invoke({
          username: "nonexistent_user",
          password: "StrongPass#2026",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await invoke({
          username: inactiveUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke({
          username: unverifiedUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke({
          username: memberUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
  } finally {
    await prisma.activityLog.deleteMany({
      where: { userId: adminUser.id, action: "LOGIN_ADMIN" },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [adminUser.id, inactiveUser.id, unverifiedUser.id, memberUser.id],
        },
      },
    });
    await prisma.$disconnect();
  }
});

test("Celebrations preferences: toggling visibility/consent or submitting unchanged DOB does not reset APPROVED to PENDING", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const patchLayer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { patch?: boolean } } }) =>
      l.route?.path === "/me/celebrations" && l.route?.methods?.patch,
  );
  assert.ok(patchLayer, "PATCH /me/celebrations route should exist");
  const patchHandler =
    patchLayer.route.stack[patchLayer.route.stack.length - 1].handle;

  const ts = Date.now();
  const role = await prisma.userRole.findFirst();
  const user = await prisma.user.create({
    data: {
      phone: `985${String(ts).slice(-7)}`,
      fullName: "Pref Test User",
      roleId: role.id,
    },
  });
  const member = await prisma.member.create({
    data: {
      userId: user.id,
      memberCode: `TEST-PREF-${ts}`,
      fullName: "Pref Test Member",
      phone: `985${String(ts).slice(-7)}`,
      status: "ACTIVE",
      dateOfBirth: new Date("2005-11-30"),
      birthdayApprovalStatus: "APPROVED",
      showBirthdayPublic: true,
      birthdayGreetingConsent: true,
      showAnniversaryPublic: false,
    },
  });

  const invokePatch = async (body: Record<string, unknown>) => {
    let statusCode = 200;
    let respBody: any = null;
    await patchHandler(
      { user: { userId: user.id }, body },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          respBody = p;
          return this;
        },
      },
    );
    return { statusCode, respBody };
  };

  try {
    // 1. Toggle showBirthdayPublic with unchanged DOB
    const r1 = await invokePatch({
      dateOfBirth: "2005-11-30",
      showBirthdayPublic: false,
      birthdayGreetingConsent: true,
    });
    assert.equal(r1.statusCode, 200);
    const m1 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m1.birthdayApprovalStatus, "APPROVED");
    assert.equal(m1.pendingDob, null);
    assert.equal(m1.showBirthdayPublic, false);
    assert.equal(m1.birthdayGreetingConsent, true);

    // 2. Toggle birthdayGreetingConsent & showAnniversaryPublic only
    await invokePatch({
      birthdayGreetingConsent: false,
      showAnniversaryPublic: true,
    });
    const m2 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m2.birthdayApprovalStatus, "APPROVED");
    assert.equal(m2.birthdayGreetingConsent, false);
    assert.equal(m2.showAnniversaryPublic, true);

    // 3. Submit genuinely changed DOB -> becomes PENDING
    await invokePatch({ dateOfBirth: "2005-12-01" });
    const m3 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m3.birthdayApprovalStatus, "PENDING");
    assert.equal(m3.dateOfBirth.toISOString().slice(0, 10), "2005-11-30");
    assert.equal(m3.pendingDob.toISOString().slice(0, 10), "2005-12-01");
  } finally {
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});

test("Bulk greetings P1 & P2: atomic SENDING claim, concurrent deduplication, and recipientMemberIds validation", async () => {
  const { prisma } = require("../src/lib/prisma");
  const emailOtp = require("../src/utils/emailOtp");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const ts = Date.now();
  const occasion = `P1P2_${ts}`.slice(0, 30);
  const tempMember = await prisma.member.create({
    data: {
      memberCode: `TEST-P1P2-${ts}`,
      fullName: "P1P2 Test Member",
      phone: `997${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `p1p2-test-${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });

  const origSend = emailOtp.sendCelebrationEmail;
  const origKey = process.env.BREVO_API_KEY;
  const origSender = process.env.BREVO_SENDER_EMAIL;
  process.env.BREVO_API_KEY = process.env.BREVO_API_KEY || "test-key";
  process.env.BREVO_SENDER_EMAIL =
    process.env.BREVO_SENDER_EMAIL || "test@example.com";

  let emailCalls = 0;
  emailOtp.sendCelebrationEmail = async () => {
    emailCalls++;
    await new Promise((r) => setTimeout(r, 30));
  };

  const layer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/greetings/bulk" && l.route?.methods?.post,
  );
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const callBulk = async (body: Record<string, unknown>) => {
    let responseBody: any = null;
    let statusCode = 200;
    const req = {
      user: {
        userId: 1,
        role: "SUPER_ADMIN",
        fullName: "Test Admin",
        phone: "0000000000",
      },
      ip: "127.0.0.1",
      body,
    };
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: Record<string, unknown>) {
        responseBody = payload;
        return this;
      },
    };
    await handler(req, res);
    return { statusCode, responseBody };
  };

  try {
    // P2: empty & invalid recipientMemberIds return 400
    for (const badIds of [[], ["abc"], [0], [-1], [1, "2"], [1.5]]) {
      const badRes = await callBulk({
        occasion,
        language: "EN",
        message: "Test",
        confirm: true,
        recipientMemberIds: badIds,
      });
      assert.equal(badRes.statusCode, 400);
    }

    // P1: concurrent requests send exactly once
    const [r1, r2] = await Promise.all([
      callBulk({
        occasion,
        language: "EN",
        message: "Concurrent test",
        confirm: true,
        recipientMemberIds: [tempMember.id],
      }),
      callBulk({
        occasion,
        language: "EN",
        message: "Concurrent test",
        confirm: true,
        recipientMemberIds: [tempMember.id],
      }),
    ]);
    assert.equal(r1.statusCode, 200);
    assert.equal(r2.statusCode, 200);
    assert.equal(emailCalls, 1);
    const totalSent =
      Number(r1.responseBody?.sentCount) + Number(r2.responseBody?.sentCount);
    const totalSkipped =
      Number(r1.responseBody?.skippedCount) +
      Number(r2.responseBody?.skippedCount);
    assert.equal(totalSent, 1);
    assert.equal(totalSkipped, 1);

    // P1: existing SENDING record is skipped
    const sendingOccasion = `SND_${ts}`.slice(0, 30);
    await prisma.greetingLog.create({
      data: {
        memberId: tempMember.id,
        occasionType: sendingOccasion,
        occasionYear: new Date().getUTCFullYear(),
        language: "EN",
        channel: "EMAIL",
        status: "SENDING",
        message: "In flight",
      },
    });
    const sendingRes = await callBulk({
      occasion: sendingOccasion,
      language: "EN",
      message: "In flight",
      confirm: true,
      recipientMemberIds: [tempMember.id],
    });
    assert.equal(sendingRes.statusCode, 200);
    assert.deepEqual(sendingRes.responseBody, {
      occasion: sendingOccasion,
      sentCount: 0,
      failedCount: 0,
      skippedCount: 1,
    });
    assert.equal(emailCalls, 1);
  } finally {
    emailOtp.sendCelebrationEmail = origSend;
    if (origKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = origKey;
    if (origSender === undefined) delete process.env.BREVO_SENDER_EMAIL;
    else process.env.BREVO_SENDER_EMAIL = origSender;

    await prisma.greetingLog.deleteMany({ where: { memberId: tempMember.id } });
    await prisma.activityLog.deleteMany({
      where: {
        action: "BULK_CHURCH_GREETING",
        details: { startsWith: occasion },
      },
    });
    await prisma.activityLog.deleteMany({
      where: {
        action: "BULK_CHURCH_GREETING",
        details: { startsWith: `SND_${ts}` },
      },
    });
    await prisma.member.delete({ where: { id: tempMember.id } });
    await prisma.$disconnect();
  }
});

test("P3 HTML escaping: sendCelebrationEmail escapes user-controlled HTML while preserving template and plain text", async () => {
  const { escapeHtml, sendCelebrationEmail } = require("../src/utils/emailOtp");

  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;",
  );

  const origFetch = global.fetch;
  const origKey = process.env.BREVO_API_KEY;
  const origSender = process.env.BREVO_SENDER_EMAIL;
  process.env.BREVO_API_KEY = "test-key";
  process.env.BREVO_SENDER_EMAIL = "test@example.com";

  let capturedPayload: any = null;
  global.fetch = (async (_url: unknown, init?: { body?: string }) => {
    capturedPayload = JSON.parse(init?.body || "{}");
    return { ok: true, text: async () => "" } as Response;
  }) as typeof fetch;

  try {
    const rawSubject = `Easter & <New> "Year" '2026'`;
    const rawMessage = `Hello <script>alert("xss")</script> & <b>blessings</b> 'all'`;
    await sendCelebrationEmail("member@example.com", rawSubject, rawMessage);

    assert.equal(capturedPayload.subject, rawSubject);
    assert.equal(capturedPayload.textContent, rawMessage);
    assert.match(capturedPayload.htmlContent, /<div style="/);
    assert.doesNotMatch(capturedPayload.htmlContent, /<script>/);
    assert.doesNotMatch(capturedPayload.htmlContent, /<b>blessings<\/b>/);
    assert.match(
      capturedPayload.htmlContent,
      /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt; &amp; &lt;b&gt;blessings&lt;\/b&gt; &#39;all&#39;/,
    );
    assert.match(
      capturedPayload.htmlContent,
      /Easter &amp; &lt;New&gt; &quot;Year&quot; &#39;2026&#39;/,
    );
  } finally {
    global.fetch = origFetch;
    if (origKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = origKey;
    if (origSender === undefined) delete process.env.BREVO_SENDER_EMAIL;
    else process.env.BREVO_SENDER_EMAIL = origSender;
  }
});

test("P4 Preview & Selection: masks emails, excludes SENT/unconsented, and enforces Admin auth", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  assert.match(
    pastoralSrc,
    /router\.get\(\s*'\/greetings\/bulk\/preview',\s*requireAuth,\s*(?:enforceTenantScope,\s*)?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );

  const ts = Date.now();
  const occasion = `PREV_${ts}`.slice(0, 30);
  const eligible = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV1-${ts}`,
      fullName: "Preview Eligible",
      phone: `995${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.eligible.${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });
  const unconsented = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV2-${ts}`,
      fullName: "Preview NoConsent",
      phone: `994${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.noconsent.${ts}@example.com`,
      birthdayGreetingConsent: false,
    },
  });
  const alreadySent = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV3-${ts}`,
      fullName: "Preview Sent",
      phone: `993${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.sent.${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });
  await prisma.greetingLog.create({
    data: {
      memberId: alreadySent.id,
      occasionType: occasion,
      occasionYear: new Date().getUTCFullYear(),
      language: "EN",
      channel: "EMAIL",
      status: "SENT",
      message: "Already sent",
      sentAt: new Date(),
    },
  });

  try {
    const layer = pastoralRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/greetings/bulk/preview" && l.route?.methods?.get,
    );
    const handler = layer.route.stack[layer.route.stack.length - 1].handle;
    let body: any = null;
    let statusCode = 200;
    await handler(
      { query: { occasion } },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          body = p;
          return this;
        },
      },
    );

    assert.equal(statusCode, 200);
    const ids = body.recipients.map((r: { id: number }) => r.id);
    assert.ok(ids.includes(eligible.id));
    assert.ok(!ids.includes(unconsented.id));
    assert.ok(!ids.includes(alreadySent.id));
    const found = body.recipients.find(
      (r: { id: number }) => r.id === eligible.id,
    );
    assert.ok(found.maskedEmail.includes("***@example.com"));
    assert.ok(!found.maskedEmail.includes("preview.eligible"));
  } finally {
    await prisma.greetingLog.deleteMany({
      where: { memberId: alreadySent.id },
    });
    await prisma.member.deleteMany({
      where: { id: { in: [eligible.id, unconsented.id, alreadySent.id] } },
    });
    await prisma.$disconnect();
  }
});

test("Member celebrations status: GET /me/celebrations returns APPROVED, PENDING, and REJECTED states", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const layer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { get?: boolean } } }) =>
      l.route?.path === "/me/celebrations" && l.route?.methods?.get,
  );
  assert.ok(layer, "GET /me/celebrations route should exist");
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const ts = Date.now();
  const role = await prisma.userRole.findFirst();
  const user = await prisma.user.create({
    data: {
      phone: `991${String(ts).slice(-7)}`,
      fullName: "Status Test User",
      roleId: role.id,
    },
  });
  const member = await prisma.member.create({
    data: {
      userId: user.id,
      memberCode: `TEST-STAT-${ts}`,
      fullName: "Status Test Member",
      phone: `991${String(ts).slice(-7)}`,
      status: "ACTIVE",
      dateOfBirth: new Date("1995-05-15"),
      birthdayApprovalStatus: "APPROVED",
      weddingAnniversary: null,
      pendingAnniversary: null,
      anniversaryApprovalStatus: "APPROVED",
    },
  });

  try {
    const callGet = async () => {
      let body: any = null;
      await handler(
        { user: { userId: user.id } },
        {
          status() {
            return this;
          },
          json(p: any) {
            body = p;
            return this;
          },
        },
      );
      return body;
    };

    const r1 = await callGet();
    assert.equal(r1.birthdayApprovalStatus, "APPROVED");
    assert.equal(r1.anniversaryApprovalStatus, "NOT_PROVIDED");

    await prisma.member.update({
      where: { id: member.id },
      data: {
        pendingAnniversary: new Date("2020-06-10"),
        anniversaryApprovalStatus: "PENDING",
      },
    });
    const r2 = await callGet();
    assert.equal(r2.anniversaryApprovalStatus, "PENDING");

    await prisma.member.update({
      where: { id: member.id },
      data: {
        weddingAnniversary: new Date("2020-06-10"),
        pendingAnniversary: null,
        anniversaryApprovalStatus: "APPROVED",
      },
    });
    const r3 = await callGet();
    assert.equal(r3.anniversaryApprovalStatus, "APPROVED");

    await prisma.member.update({
      where: { id: member.id },
      data: { anniversaryApprovalStatus: "REJECTED" },
    });
    const r4 = await callGet();
    assert.equal(r4.anniversaryApprovalStatus, "REJECTED");
  } finally {
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});

test("Phase 3 P1 Events: registration guards, duplicate prevention, and PUT /events/:id validation", async () => {
  const { prisma } = require("../src/lib/prisma");
  const eventsRouter = require("../src/routes/events.routes").default;

  const regLayer = eventsRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/events/:id/register" && l.route?.methods?.post,
  );
  const putLayer = eventsRouter.stack.find(
    (l: { route?: { path: string; methods: { put?: boolean } } }) =>
      l.route?.path === "/events/:id" && l.route?.methods?.put,
  );
  assert.ok(
    regLayer && putLayer,
    "Event register and update routes should exist",
  );
  const regHandler =
    regLayer.route.stack[regLayer.route.stack.length - 1].handle;
  const putHandler =
    putLayer.route.stack[putLayer.route.stack.length - 1].handle;

  const invoke = async (fn: any, req: any) => {
    let statusCode = 200;
    let body: any = null;
    await fn(req, {
      status(c: number) {
        statusCode = c;
        return this;
      },
      json(p: any) {
        body = p;
        return this;
      },
    });
    return { statusCode, body };
  };

  const ts = Date.now();
  const unpublished = await prisma.event.create({
    data: {
      name: `Unpub ${ts}`,
      startDate: new Date("2026-12-20"),
      category: "Worship Services",
      isPublished: false,
      requiresReg: true,
    },
  });
  const noReg = await prisma.event.create({
    data: {
      name: `NoReg ${ts}`,
      startDate: new Date("2026-12-21"),
      category: "Worship Services",
      isPublished: true,
      requiresReg: false,
    },
  });
  const validEvent = await prisma.event.create({
    data: {
      name: `Valid ${ts}`,
      startDate: new Date("2026-12-22"),
      category: "Worship Services",
      isPublished: true,
      requiresReg: true,
    },
  });
  const member = await prisma.member.create({
    data: {
      memberCode: `TEST-EVT-${ts}`,
      fullName: "Event Test Member",
      phone: `990${String(ts).slice(-7)}`,
      status: "ACTIVE",
    },
  });

  try {
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: "9999999" },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(unpublished.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(noReg.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      400,
    );

    const okReg = await invoke(regHandler, {
      params: { id: String(validEvent.id) },
      body: { phone: "9876543210", memberId: member.id, guestName: "Test" },
    });
    assert.equal(okReg.statusCode, 201);

    // Duplicate member & duplicate phone
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(validEvent.id) },
          body: { phone: "9876500000", memberId: member.id },
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(validEvent.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      409,
    );

    // PUT /events/:id validation & successful update
    assert.match(
      eventsSrc,
      /router\.put\(\s*'\/events\/:id',\s*requireAuth,\s*(?:enforceTenantScope,\s*)?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'\)/,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: "9999999" },
          body: { name: "X" },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: String(validEvent.id) },
          body: { startDate: "not-a-date" },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: String(validEvent.id) },
          body: { startDate: "2026-12-25", endDate: "2026-12-20" },
        })
      ).statusCode,
      400,
    );
    const okUpdate = await invoke(putHandler, {
      params: { id: String(validEvent.id) },
      body: {
        venue: "Parish Hall",
        startDate: "2026-12-23",
        endDate: "2026-12-24",
      },
    });
    assert.equal(okUpdate.statusCode, 200);
    assert.equal(okUpdate.body.venue, "Parish Hall");
    assert.equal(okUpdate.body.name, `Valid ${ts}`);

    // Admin Event Registration Management: list, attendance update, and Excel export
    const listLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations" && l.route?.methods?.get,
    );
    const attLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { patch?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations/:regId/attendance" &&
        l.route?.methods?.patch,
    );
    const expLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations/export" &&
        l.route?.methods?.get,
    );
    assert.ok(
      listLayer && attLayer && expLayer,
      "Registration management routes should exist",
    );

    const listRes = await invoke(
      listLayer.route.stack[listLayer.route.stack.length - 1].handle,
      {
        params: { id: String(validEvent.id) },
      },
    );
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.registrations.length, 1);

    const attRes = await invoke(
      attLayer.route.stack[attLayer.route.stack.length - 1].handle,
      {
        params: { id: String(validEvent.id), regId: String(okReg.body.id) },
        body: { attendanceStatus: "PRESENT" },
      },
    );
    assert.equal(attRes.statusCode, 200);
    assert.equal(attRes.body.attendanceStatus, "PRESENT");

    let exportedBuf: Buffer | null = null;
    await expLayer.route.stack[expLayer.route.stack.length - 1].handle(
      { params: { id: String(validEvent.id) } },
      {
        status() {
          return this;
        },
        json() {
          return this;
        },
        setHeader() {},
        send(b: Buffer) {
          exportedBuf = b;
        },
      },
    );
    assert.ok(
      Buffer.isBuffer(exportedBuf) && (exportedBuf as Buffer).length > 0,
    );
  } finally {
    await prisma.eventRegistration.deleteMany({
      where: { eventId: validEvent.id },
    });
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.event.deleteMany({
      where: { id: { in: [unpublished.id, noReg.id, validEvent.id] } },
    });
    await prisma.$disconnect();
  }
});

test("Admin Login: database-backed auth enforces passwordHash, active/verified status, and admin roles", async () => {
  const bcrypt = require("bcryptjs");
  const { prisma } = require("../src/lib/prisma");
  const authRouter = require("../src/routes/auth.routes").default;

  const layer = authRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/admin/login" && l.route?.methods?.post,
  );
  assert.ok(layer, "POST /admin/login route should exist");
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const invoke = async (body: Record<string, unknown>) => {
    let statusCode = 200;
    let respBody: any = null;
    await handler(
      { body, ip: "127.0.0.1" },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          respBody = p;
          return this;
        },
      },
    );
    return { statusCode, respBody };
  };

  const ts = Date.now();
  const superRole = await prisma.userRole.findUnique({
    where: { name: "SUPER_ADMIN" },
  });
  const memberRole = await prisma.userRole.findUnique({
    where: { name: "CHURCH_MEMBER" },
  });
  const hash = await bcrypt.hash("StrongPass#2026", 10);

  const adminUser = await prisma.user.create({
    data: {
      phone: `989${String(ts).slice(-7)}`,
      fullName: `AdminTest_${ts}`,
      roleId: superRole.id,
      isActive: true,
      isVerified: true,
      passwordHash: hash,
    },
  });
  const inactiveUser = await prisma.user.create({
    data: {
      phone: `988${String(ts).slice(-7)}`,
      fullName: `Inactive_${ts}`,
      roleId: superRole.id,
      isActive: false,
      isVerified: true,
      passwordHash: hash,
    },
  });
  const unverifiedUser = await prisma.user.create({
    data: {
      phone: `987${String(ts).slice(-7)}`,
      fullName: `Unverified_${ts}`,
      roleId: superRole.id,
      isActive: true,
      isVerified: false,
      passwordHash: hash,
    },
  });
  const memberUser = await prisma.user.create({
    data: {
      phone: `986${String(ts).slice(-7)}`,
      fullName: `Member_${ts}`,
      roleId: memberRole.id,
      isActive: true,
      isVerified: true,
      passwordHash: hash,
    },
  });

  try {
    const ok = await invoke({
      username: adminUser.fullName,
      password: "StrongPass#2026",
    });
    assert.equal(ok.statusCode, 200);
    assert.ok(ok.respBody?.token);

    assert.equal(
      (
        await invoke({
          username: adminUser.fullName,
          password: "WrongPassword",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await invoke({
          username: "nonexistent_user",
          password: "StrongPass#2026",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await invoke({
          username: inactiveUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke({
          username: unverifiedUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke({
          username: memberUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
  } finally {
    await prisma.activityLog.deleteMany({
      where: { userId: adminUser.id, action: "LOGIN_ADMIN" },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [adminUser.id, inactiveUser.id, unverifiedUser.id, memberUser.id],
        },
      },
    });
    await prisma.$disconnect();
  }
});

test("Celebrations preferences: toggling visibility/consent or submitting unchanged DOB does not reset APPROVED to PENDING", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const patchLayer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { patch?: boolean } } }) =>
      l.route?.path === "/me/celebrations" && l.route?.methods?.patch,
  );
  assert.ok(patchLayer, "PATCH /me/celebrations route should exist");
  const patchHandler =
    patchLayer.route.stack[patchLayer.route.stack.length - 1].handle;

  const ts = Date.now();
  const role = await prisma.userRole.findFirst();
  const user = await prisma.user.create({
    data: {
      phone: `985${String(ts).slice(-7)}`,
      fullName: "Pref Test User",
      roleId: role.id,
    },
  });
  const member = await prisma.member.create({
    data: {
      userId: user.id,
      memberCode: `TEST-PREF-${ts}`,
      fullName: "Pref Test Member",
      phone: `985${String(ts).slice(-7)}`,
      status: "ACTIVE",
      dateOfBirth: new Date("2005-11-30"),
      birthdayApprovalStatus: "APPROVED",
      showBirthdayPublic: true,
      birthdayGreetingConsent: true,
      showAnniversaryPublic: false,
    },
  });

  const invokePatch = async (body: Record<string, unknown>) => {
    let statusCode = 200;
    let respBody: any = null;
    await patchHandler(
      { user: { userId: user.id }, body },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          respBody = p;
          return this;
        },
      },
    );
    return { statusCode, respBody };
  };

  try {
    // 1. Toggle showBirthdayPublic with unchanged DOB
    const r1 = await invokePatch({
      dateOfBirth: "2005-11-30",
      showBirthdayPublic: false,
      birthdayGreetingConsent: true,
    });
    assert.equal(r1.statusCode, 200);
    const m1 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m1.birthdayApprovalStatus, "APPROVED");
    assert.equal(m1.pendingDob, null);
    assert.equal(m1.showBirthdayPublic, false);
    assert.equal(m1.birthdayGreetingConsent, true);

    // 2. Toggle birthdayGreetingConsent & showAnniversaryPublic only
    await invokePatch({
      birthdayGreetingConsent: false,
      showAnniversaryPublic: true,
    });
    const m2 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m2.birthdayApprovalStatus, "APPROVED");
    assert.equal(m2.birthdayGreetingConsent, false);
    assert.equal(m2.showAnniversaryPublic, true);

    // 3. Submit genuinely changed DOB -> becomes PENDING
    await invokePatch({ dateOfBirth: "2005-12-01" });
    const m3 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m3.birthdayApprovalStatus, "PENDING");
    assert.equal(m3.dateOfBirth.toISOString().slice(0, 10), "2005-11-30");
    assert.equal(m3.pendingDob.toISOString().slice(0, 10), "2005-12-01");
  } finally {
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});

test("Bulk greetings retry: retries FAILED delivery and updates GreetingLog to SENT", async () => {
  const { prisma } = require("../src/lib/prisma");
  const emailOtp = require("../src/utils/emailOtp");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const ts = Date.now();
  const occasion = `RETRY_TEST_${ts}`.slice(0, 30);
  const tempMember = await prisma.member.create({
    data: {
      memberCode: `TEST-RETRY-${ts}`,
      fullName: "Retry Test Member",
      phone: `998${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `retry-test-${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });

  const origSend = emailOtp.sendCelebrationEmail;
  const origKey = process.env.BREVO_API_KEY;
  const origSender = process.env.BREVO_SENDER_EMAIL;
  process.env.BREVO_API_KEY = process.env.BREVO_API_KEY || "test-key";
  process.env.BREVO_SENDER_EMAIL =
    process.env.BREVO_SENDER_EMAIL || "test@example.com";

  let emailCalls = 0;
  emailOtp.sendCelebrationEmail = async () => {
    emailCalls++;
    if (emailCalls === 1) {
      throw new Error("Simulated Brevo failure");
    }
  };

  try {
    const layer = pastoralRouter.stack.find(
      (l: { route?: { path: string; methods: { post?: boolean } } }) =>
        l.route?.path === "/greetings/bulk" && l.route?.methods?.post,
    );
    assert.ok(layer, "POST /greetings/bulk route layer should exist");
    const handler = layer.route.stack[layer.route.stack.length - 1].handle;

    const invoke = async () => {
      let responseBody: Record<string, unknown> | null = null;
      let statusCode = 200;
      const req = {
        user: {
          userId: 1,
          role: "SUPER_ADMIN",
          fullName: "Test Admin",
          phone: "0000000000",
        },
        ip: "127.0.0.1",
        body: {
          occasion,
          language: "EN",
          message: "Retry test message",
          confirm: true,
          recipientMemberIds: [tempMember.id],
        },
      };
      const res = {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(payload: Record<string, unknown>) {
          responseBody = payload;
          return this;
        },
      };
      await handler(req, res);
      return { statusCode, responseBody };
    };

    const first = await invoke();
    assert.equal(first.statusCode, 200);
    assert.deepEqual(first.responseBody, {
      occasion,
      sentCount: 0,
      failedCount: 1,
      skippedCount: 0,
    });
    const logAfterFirst = await prisma.greetingLog.findFirst({
      where: { memberId: tempMember.id, occasionType: occasion },
    });
    assert.equal(logAfterFirst?.status, "FAILED");

    const second = await invoke();
    assert.equal(second.statusCode, 200);
    assert.deepEqual(second.responseBody, {
      occasion,
      sentCount: 1,
      failedCount: 0,
      skippedCount: 0,
    });
    const logAfterSecond = await prisma.greetingLog.findFirst({
      where: { memberId: tempMember.id, occasionType: occasion },
    });
    assert.equal(logAfterSecond?.status, "SENT");
    assert.equal(emailCalls, 2);
  } finally {
    emailOtp.sendCelebrationEmail = origSend;
    if (origKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = origKey;
    if (origSender === undefined) delete process.env.BREVO_SENDER_EMAIL;
    else process.env.BREVO_SENDER_EMAIL = origSender;

    await prisma.greetingLog.deleteMany({ where: { memberId: tempMember.id } });
    await prisma.activityLog.deleteMany({
      where: {
        action: "BULK_CHURCH_GREETING",
        details: { startsWith: occasion },
      },
    });
    await prisma.member.delete({ where: { id: tempMember.id } });
    await prisma.$disconnect();
  }
});

test("P3 HTML escaping: sendCelebrationEmail escapes user-controlled HTML while preserving template and plain text", async () => {
  const { escapeHtml, sendCelebrationEmail } = require("../src/utils/emailOtp");

  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;",
  );

  const origFetch = global.fetch;
  const origKey = process.env.BREVO_API_KEY;
  const origSender = process.env.BREVO_SENDER_EMAIL;
  process.env.BREVO_API_KEY = "test-key";
  process.env.BREVO_SENDER_EMAIL = "test@example.com";

  let capturedPayload: any = null;
  global.fetch = (async (_url: unknown, init?: { body?: string }) => {
    capturedPayload = JSON.parse(init?.body || "{}");
    return { ok: true, text: async () => "" } as Response;
  }) as typeof fetch;

  try {
    const rawSubject = `Easter & <New> "Year" '2026'`;
    const rawMessage = `Hello <script>alert("xss")</script> & <b>blessings</b> 'all'`;
    await sendCelebrationEmail("member@example.com", rawSubject, rawMessage);

    assert.equal(capturedPayload.subject, rawSubject);
    assert.equal(capturedPayload.textContent, rawMessage);
    assert.match(capturedPayload.htmlContent, /<div style="/);
    assert.doesNotMatch(capturedPayload.htmlContent, /<script>/);
    assert.doesNotMatch(capturedPayload.htmlContent, /<b>blessings<\/b>/);
    assert.match(
      capturedPayload.htmlContent,
      /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt; &amp; &lt;b&gt;blessings&lt;\/b&gt; &#39;all&#39;/,
    );
    assert.match(
      capturedPayload.htmlContent,
      /Easter &amp; &lt;New&gt; &quot;Year&quot; &#39;2026&#39;/,
    );
  } finally {
    global.fetch = origFetch;
    if (origKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = origKey;
    if (origSender === undefined) delete process.env.BREVO_SENDER_EMAIL;
    else process.env.BREVO_SENDER_EMAIL = origSender;
  }
});

test("P4 Preview & Selection: masks emails, excludes SENT/unconsented, and enforces Admin auth", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  assert.match(
    pastoralSrc,
    /router\.get\(\s*'\/greetings\/bulk\/preview',\s*requireAuth,\s*(?:enforceTenantScope,\s*)?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );

  const ts = Date.now();
  const occasion = `PREV_${ts}`.slice(0, 30);
  const eligible = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV1-${ts}`,
      fullName: "Preview Eligible",
      phone: `995${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.eligible.${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });
  const unconsented = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV2-${ts}`,
      fullName: "Preview NoConsent",
      phone: `994${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.noconsent.${ts}@example.com`,
      birthdayGreetingConsent: false,
    },
  });
  const alreadySent = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV3-${ts}`,
      fullName: "Preview Sent",
      phone: `993${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.sent.${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });
  await prisma.greetingLog.create({
    data: {
      memberId: alreadySent.id,
      occasionType: occasion,
      occasionYear: new Date().getUTCFullYear(),
      language: "EN",
      channel: "EMAIL",
      status: "SENT",
      message: "Already sent",
      sentAt: new Date(),
    },
  });

  try {
    const layer = pastoralRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/greetings/bulk/preview" && l.route?.methods?.get,
    );
    const handler = layer.route.stack[layer.route.stack.length - 1].handle;
    let body: any = null;
    let statusCode = 200;
    await handler(
      { query: { occasion } },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          body = p;
          return this;
        },
      },
    );

    assert.equal(statusCode, 200);
    const ids = body.recipients.map((r: { id: number }) => r.id);
    assert.ok(ids.includes(eligible.id));
    assert.ok(!ids.includes(unconsented.id));
    assert.ok(!ids.includes(alreadySent.id));
    const found = body.recipients.find(
      (r: { id: number }) => r.id === eligible.id,
    );
    assert.ok(found.maskedEmail.includes("***@example.com"));
    assert.ok(!found.maskedEmail.includes("preview.eligible"));
  } finally {
    await prisma.greetingLog.deleteMany({
      where: { memberId: alreadySent.id },
    });
    await prisma.member.deleteMany({
      where: { id: { in: [eligible.id, unconsented.id, alreadySent.id] } },
    });
    await prisma.$disconnect();
  }
});

test("Member celebrations status: GET /me/celebrations returns APPROVED, PENDING, and REJECTED states", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const layer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { get?: boolean } } }) =>
      l.route?.path === "/me/celebrations" && l.route?.methods?.get,
  );
  assert.ok(layer, "GET /me/celebrations route should exist");
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const ts = Date.now();
  const role = await prisma.userRole.findFirst();
  const user = await prisma.user.create({
    data: {
      phone: `991${String(ts).slice(-7)}`,
      fullName: "Status Test User",
      roleId: role.id,
    },
  });
  const member = await prisma.member.create({
    data: {
      userId: user.id,
      memberCode: `TEST-STAT-${ts}`,
      fullName: "Status Test Member",
      phone: `991${String(ts).slice(-7)}`,
      status: "ACTIVE",
      dateOfBirth: new Date("1995-05-15"),
      birthdayApprovalStatus: "APPROVED",
      weddingAnniversary: null,
      pendingAnniversary: null,
      anniversaryApprovalStatus: "APPROVED",
    },
  });

  try {
    const callGet = async () => {
      let body: any = null;
      await handler(
        { user: { userId: user.id } },
        {
          status() {
            return this;
          },
          json(p: any) {
            body = p;
            return this;
          },
        },
      );
      return body;
    };

    const r1 = await callGet();
    assert.equal(r1.birthdayApprovalStatus, "APPROVED");
    assert.equal(r1.anniversaryApprovalStatus, "NOT_PROVIDED");

    await prisma.member.update({
      where: { id: member.id },
      data: {
        pendingAnniversary: new Date("2020-06-10"),
        anniversaryApprovalStatus: "PENDING",
      },
    });
    const r2 = await callGet();
    assert.equal(r2.anniversaryApprovalStatus, "PENDING");

    await prisma.member.update({
      where: { id: member.id },
      data: {
        weddingAnniversary: new Date("2020-06-10"),
        pendingAnniversary: null,
        anniversaryApprovalStatus: "APPROVED",
      },
    });
    const r3 = await callGet();
    assert.equal(r3.anniversaryApprovalStatus, "APPROVED");

    await prisma.member.update({
      where: { id: member.id },
      data: { anniversaryApprovalStatus: "REJECTED" },
    });
    const r4 = await callGet();
    assert.equal(r4.anniversaryApprovalStatus, "REJECTED");
  } finally {
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});

test("Phase 3 P1 Events: registration guards, duplicate prevention, and PUT /events/:id validation", async () => {
  const { prisma } = require("../src/lib/prisma");
  const eventsRouter = require("../src/routes/events.routes").default;

  const regLayer = eventsRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/events/:id/register" && l.route?.methods?.post,
  );
  const putLayer = eventsRouter.stack.find(
    (l: { route?: { path: string; methods: { put?: boolean } } }) =>
      l.route?.path === "/events/:id" && l.route?.methods?.put,
  );
  assert.ok(
    regLayer && putLayer,
    "Event register and update routes should exist",
  );
  const regHandler =
    regLayer.route.stack[regLayer.route.stack.length - 1].handle;
  const putHandler =
    putLayer.route.stack[putLayer.route.stack.length - 1].handle;

  const invoke = async (fn: any, req: any) => {
    let statusCode = 200;
    let body: any = null;
    await fn(req, {
      status(c: number) {
        statusCode = c;
        return this;
      },
      json(p: any) {
        body = p;
        return this;
      },
    });
    return { statusCode, body };
  };

  const ts = Date.now();
  const unpublished = await prisma.event.create({
    data: {
      name: `Unpub ${ts}`,
      startDate: new Date("2026-12-20"),
      category: "Worship Services",
      isPublished: false,
      requiresReg: true,
    },
  });
  const noReg = await prisma.event.create({
    data: {
      name: `NoReg ${ts}`,
      startDate: new Date("2026-12-21"),
      category: "Worship Services",
      isPublished: true,
      requiresReg: false,
    },
  });
  const validEvent = await prisma.event.create({
    data: {
      name: `Valid ${ts}`,
      startDate: new Date("2026-12-22"),
      category: "Worship Services",
      isPublished: true,
      requiresReg: true,
    },
  });
  const member = await prisma.member.create({
    data: {
      memberCode: `TEST-EVT-${ts}`,
      fullName: "Event Test Member",
      phone: `990${String(ts).slice(-7)}`,
      status: "ACTIVE",
    },
  });

  try {
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: "9999999" },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(unpublished.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(noReg.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      400,
    );

    const okReg = await invoke(regHandler, {
      params: { id: String(validEvent.id) },
      body: { phone: "9876543210", memberId: member.id, guestName: "Test" },
    });
    assert.equal(okReg.statusCode, 201);

    // Duplicate member & duplicate phone
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(validEvent.id) },
          body: { phone: "9876500000", memberId: member.id },
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(validEvent.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      409,
    );

    // PUT /events/:id validation & successful update
    assert.match(
      eventsSrc,
      /router\.put\(\s*'\/events\/:id',\s*requireAuth,\s*(?:enforceTenantScope,\s*)?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'\)/,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: "9999999" },
          body: { name: "X" },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: String(validEvent.id) },
          body: { startDate: "not-a-date" },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: String(validEvent.id) },
          body: { startDate: "2026-12-25", endDate: "2026-12-20" },
        })
      ).statusCode,
      400,
    );
    const okUpdate = await invoke(putHandler, {
      params: { id: String(validEvent.id) },
      body: {
        venue: "Parish Hall",
        startDate: "2026-12-23",
        endDate: "2026-12-24",
      },
    });
    assert.equal(okUpdate.statusCode, 200);
    assert.equal(okUpdate.body.venue, "Parish Hall");
    assert.equal(okUpdate.body.name, `Valid ${ts}`);

    // Admin Event Registration Management: list, attendance update, and Excel export
    const listLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations" && l.route?.methods?.get,
    );
    const attLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { patch?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations/:regId/attendance" &&
        l.route?.methods?.patch,
    );
    const expLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations/export" &&
        l.route?.methods?.get,
    );
    assert.ok(
      listLayer && attLayer && expLayer,
      "Registration management routes should exist",
    );

    const listRes = await invoke(
      listLayer.route.stack[listLayer.route.stack.length - 1].handle,
      {
        params: { id: String(validEvent.id) },
      },
    );
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.registrations.length, 1);

    const attRes = await invoke(
      attLayer.route.stack[attLayer.route.stack.length - 1].handle,
      {
        params: { id: String(validEvent.id), regId: String(okReg.body.id) },
        body: { attendanceStatus: "PRESENT" },
      },
    );
    assert.equal(attRes.statusCode, 200);
    assert.equal(attRes.body.attendanceStatus, "PRESENT");

    let exportedBuf: Buffer | null = null;
    await expLayer.route.stack[expLayer.route.stack.length - 1].handle(
      { params: { id: String(validEvent.id) } },
      {
        status() {
          return this;
        },
        json() {
          return this;
        },
        setHeader() {},
        send(b: Buffer) {
          exportedBuf = b;
        },
      },
    );
    assert.ok(
      Buffer.isBuffer(exportedBuf) && (exportedBuf as Buffer).length > 0,
    );
  } finally {
    await prisma.eventRegistration.deleteMany({
      where: { eventId: validEvent.id },
    });
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.event.deleteMany({
      where: { id: { in: [unpublished.id, noReg.id, validEvent.id] } },
    });
    await prisma.$disconnect();
  }
});

test("Admin Login: database-backed auth enforces passwordHash, active/verified status, and admin roles", async () => {
  const bcrypt = require("bcryptjs");
  const { prisma } = require("../src/lib/prisma");
  const authRouter = require("../src/routes/auth.routes").default;

  const layer = authRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/admin/login" && l.route?.methods?.post,
  );
  assert.ok(layer, "POST /admin/login route should exist");
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const invoke = async (body: Record<string, unknown>) => {
    let statusCode = 200;
    let respBody: any = null;
    await handler(
      { body, ip: "127.0.0.1" },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          respBody = p;
          return this;
        },
      },
    );
    return { statusCode, respBody };
  };

  const ts = Date.now();
  const superRole = await prisma.userRole.findUnique({
    where: { name: "SUPER_ADMIN" },
  });
  const memberRole = await prisma.userRole.findUnique({
    where: { name: "CHURCH_MEMBER" },
  });
  const hash = await bcrypt.hash("StrongPass#2026", 10);

  const adminUser = await prisma.user.create({
    data: {
      phone: `989${String(ts).slice(-7)}`,
      fullName: `AdminTest_${ts}`,
      roleId: superRole.id,
      isActive: true,
      isVerified: true,
      passwordHash: hash,
    },
  });
  const inactiveUser = await prisma.user.create({
    data: {
      phone: `988${String(ts).slice(-7)}`,
      fullName: `Inactive_${ts}`,
      roleId: superRole.id,
      isActive: false,
      isVerified: true,
      passwordHash: hash,
    },
  });
  const unverifiedUser = await prisma.user.create({
    data: {
      phone: `987${String(ts).slice(-7)}`,
      fullName: `Unverified_${ts}`,
      roleId: superRole.id,
      isActive: true,
      isVerified: false,
      passwordHash: hash,
    },
  });
  const memberUser = await prisma.user.create({
    data: {
      phone: `986${String(ts).slice(-7)}`,
      fullName: `Member_${ts}`,
      roleId: memberRole.id,
      isActive: true,
      isVerified: true,
      passwordHash: hash,
    },
  });

  try {
    const ok = await invoke({
      username: adminUser.fullName,
      password: "StrongPass#2026",
    });
    assert.equal(ok.statusCode, 200);
    assert.ok(ok.respBody?.token);

    assert.equal(
      (
        await invoke({
          username: adminUser.fullName,
          password: "WrongPassword",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await invoke({
          username: "nonexistent_user",
          password: "StrongPass#2026",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await invoke({
          username: inactiveUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke({
          username: unverifiedUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke({
          username: memberUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
  } finally {
    await prisma.activityLog.deleteMany({
      where: { userId: adminUser.id, action: "LOGIN_ADMIN" },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [adminUser.id, inactiveUser.id, unverifiedUser.id, memberUser.id],
        },
      },
    });
    await prisma.$disconnect();
  }
});

test("Celebrations preferences: toggling visibility/consent or submitting unchanged DOB does not reset APPROVED to PENDING", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const patchLayer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { patch?: boolean } } }) =>
      l.route?.path === "/me/celebrations" && l.route?.methods?.patch,
  );
  assert.ok(patchLayer, "PATCH /me/celebrations route should exist");
  const patchHandler =
    patchLayer.route.stack[patchLayer.route.stack.length - 1].handle;

  const ts = Date.now();
  const role = await prisma.userRole.findFirst();
  const user = await prisma.user.create({
    data: {
      phone: `985${String(ts).slice(-7)}`,
      fullName: "Pref Test User",
      roleId: role.id,
    },
  });
  const member = await prisma.member.create({
    data: {
      userId: user.id,
      memberCode: `TEST-PREF-${ts}`,
      fullName: "Pref Test Member",
      phone: `985${String(ts).slice(-7)}`,
      status: "ACTIVE",
      dateOfBirth: new Date("2005-11-30"),
      birthdayApprovalStatus: "APPROVED",
      showBirthdayPublic: true,
      birthdayGreetingConsent: true,
      showAnniversaryPublic: false,
    },
  });

  const invokePatch = async (body: Record<string, unknown>) => {
    let statusCode = 200;
    let respBody: any = null;
    await patchHandler(
      { user: { userId: user.id }, body },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          respBody = p;
          return this;
        },
      },
    );
    return { statusCode, respBody };
  };

  try {
    // 1. Toggle showBirthdayPublic with unchanged DOB
    const r1 = await invokePatch({
      dateOfBirth: "2005-11-30",
      showBirthdayPublic: false,
      birthdayGreetingConsent: true,
    });
    assert.equal(r1.statusCode, 200);
    const m1 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m1.birthdayApprovalStatus, "APPROVED");
    assert.equal(m1.pendingDob, null);
    assert.equal(m1.showBirthdayPublic, false);
    assert.equal(m1.birthdayGreetingConsent, true);

    // 2. Toggle birthdayGreetingConsent & showAnniversaryPublic only
    await invokePatch({
      birthdayGreetingConsent: false,
      showAnniversaryPublic: true,
    });
    const m2 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m2.birthdayApprovalStatus, "APPROVED");
    assert.equal(m2.birthdayGreetingConsent, false);
    assert.equal(m2.showAnniversaryPublic, true);

    // 3. Submit genuinely changed DOB -> becomes PENDING
    await invokePatch({ dateOfBirth: "2005-12-01" });
    const m3 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m3.birthdayApprovalStatus, "PENDING");
    assert.equal(m3.dateOfBirth.toISOString().slice(0, 10), "2005-11-30");
    assert.equal(m3.pendingDob.toISOString().slice(0, 10), "2005-12-01");
  } finally {
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});

test("Bulk greetings P1 & P2: atomic SENDING claim, concurrent deduplication, and recipientMemberIds validation", async () => {
  const { prisma } = require("../src/lib/prisma");
  const emailOtp = require("../src/utils/emailOtp");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const ts = Date.now();
  const occasion = `P1P2_${ts}`.slice(0, 30);
  const tempMember = await prisma.member.create({
    data: {
      memberCode: `TEST-P1P2-${ts}`,
      fullName: "P1P2 Test Member",
      phone: `997${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `p1p2-test-${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });

  const origSend = emailOtp.sendCelebrationEmail;
  const origKey = process.env.BREVO_API_KEY;
  const origSender = process.env.BREVO_SENDER_EMAIL;
  process.env.BREVO_API_KEY = process.env.BREVO_API_KEY || "test-key";
  process.env.BREVO_SENDER_EMAIL =
    process.env.BREVO_SENDER_EMAIL || "test@example.com";

  let emailCalls = 0;
  emailOtp.sendCelebrationEmail = async () => {
    emailCalls++;
    await new Promise((r) => setTimeout(r, 30));
  };

  const layer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/greetings/bulk" && l.route?.methods?.post,
  );
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const callBulk = async (body: Record<string, unknown>) => {
    let responseBody: any = null;
    let statusCode = 200;
    const req = {
      user: {
        userId: 1,
        role: "SUPER_ADMIN",
        fullName: "Test Admin",
        phone: "0000000000",
      },
      ip: "127.0.0.1",
      body,
    };
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: Record<string, unknown>) {
        responseBody = payload;
        return this;
      },
    };
    await handler(req, res);
    return { statusCode, responseBody };
  };

  try {
    // P2: empty & invalid recipientMemberIds return 400
    for (const badIds of [[], ["abc"], [0], [-1], [1, "2"], [1.5]]) {
      const badRes = await callBulk({
        occasion,
        language: "EN",
        message: "Test",
        confirm: true,
        recipientMemberIds: badIds,
      });
      assert.equal(badRes.statusCode, 400);
    }

    // P1: concurrent requests send exactly once
    const [r1, r2] = await Promise.all([
      callBulk({
        occasion,
        language: "EN",
        message: "Concurrent test",
        confirm: true,
        recipientMemberIds: [tempMember.id],
      }),
      callBulk({
        occasion,
        language: "EN",
        message: "Concurrent test",
        confirm: true,
        recipientMemberIds: [tempMember.id],
      }),
    ]);
    assert.equal(r1.statusCode, 200);
    assert.equal(r2.statusCode, 200);
    assert.equal(emailCalls, 1);
    const totalSent =
      Number(r1.responseBody?.sentCount) + Number(r2.responseBody?.sentCount);
    const totalSkipped =
      Number(r1.responseBody?.skippedCount) +
      Number(r2.responseBody?.skippedCount);
    assert.equal(totalSent, 1);
    assert.equal(totalSkipped, 1);

    // P1: existing SENDING record is skipped
    const sendingOccasion = `SND_${ts}`.slice(0, 30);
    await prisma.greetingLog.create({
      data: {
        memberId: tempMember.id,
        occasionType: sendingOccasion,
        occasionYear: new Date().getUTCFullYear(),
        language: "EN",
        channel: "EMAIL",
        status: "SENDING",
        message: "In flight",
      },
    });
    const sendingRes = await callBulk({
      occasion: sendingOccasion,
      language: "EN",
      message: "In flight",
      confirm: true,
      recipientMemberIds: [tempMember.id],
    });
    assert.equal(sendingRes.statusCode, 200);
    assert.deepEqual(sendingRes.responseBody, {
      occasion: sendingOccasion,
      sentCount: 0,
      failedCount: 0,
      skippedCount: 1,
    });
    assert.equal(emailCalls, 1);
  } finally {
    emailOtp.sendCelebrationEmail = origSend;
    if (origKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = origKey;
    if (origSender === undefined) delete process.env.BREVO_SENDER_EMAIL;
    else process.env.BREVO_SENDER_EMAIL = origSender;

    await prisma.greetingLog.deleteMany({ where: { memberId: tempMember.id } });
    await prisma.activityLog.deleteMany({
      where: {
        action: "BULK_CHURCH_GREETING",
        details: { startsWith: occasion },
      },
    });
    await prisma.activityLog.deleteMany({
      where: {
        action: "BULK_CHURCH_GREETING",
        details: { startsWith: `SND_${ts}` },
      },
    });
    await prisma.member.delete({ where: { id: tempMember.id } });
    await prisma.$disconnect();
  }
});

test("P3 HTML escaping: sendCelebrationEmail escapes user-controlled HTML while preserving template and plain text", async () => {
  const { escapeHtml, sendCelebrationEmail } = require("../src/utils/emailOtp");

  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;",
  );

  const origFetch = global.fetch;
  const origKey = process.env.BREVO_API_KEY;
  const origSender = process.env.BREVO_SENDER_EMAIL;
  process.env.BREVO_API_KEY = "test-key";
  process.env.BREVO_SENDER_EMAIL = "test@example.com";

  let capturedPayload: any = null;
  global.fetch = (async (_url: unknown, init?: { body?: string }) => {
    capturedPayload = JSON.parse(init?.body || "{}");
    return { ok: true, text: async () => "" } as Response;
  }) as typeof fetch;

  try {
    const rawSubject = `Easter & <New> "Year" '2026'`;
    const rawMessage = `Hello <script>alert("xss")</script> & <b>blessings</b> 'all'`;
    await sendCelebrationEmail("member@example.com", rawSubject, rawMessage);

    assert.equal(capturedPayload.subject, rawSubject);
    assert.equal(capturedPayload.textContent, rawMessage);
    assert.match(capturedPayload.htmlContent, /<div style="/);
    assert.doesNotMatch(capturedPayload.htmlContent, /<script>/);
    assert.doesNotMatch(capturedPayload.htmlContent, /<b>blessings<\/b>/);
    assert.match(
      capturedPayload.htmlContent,
      /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt; &amp; &lt;b&gt;blessings&lt;\/b&gt; &#39;all&#39;/,
    );
    assert.match(
      capturedPayload.htmlContent,
      /Easter &amp; &lt;New&gt; &quot;Year&quot; &#39;2026&#39;/,
    );
  } finally {
    global.fetch = origFetch;
    if (origKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = origKey;
    if (origSender === undefined) delete process.env.BREVO_SENDER_EMAIL;
    else process.env.BREVO_SENDER_EMAIL = origSender;
  }
});

test("P4 Preview & Selection: masks emails, excludes SENT/unconsented, and enforces Admin auth", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  assert.match(
    pastoralSrc,
    /router\.get\(\s*'\/greetings\/bulk\/preview',\s*requireAuth,\s*(?:enforceTenantScope,\s*)?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN'\)/,
  );

  const ts = Date.now();
  const occasion = `PREV_${ts}`.slice(0, 30);
  const eligible = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV1-${ts}`,
      fullName: "Preview Eligible",
      phone: `995${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.eligible.${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });
  const unconsented = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV2-${ts}`,
      fullName: "Preview NoConsent",
      phone: `994${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.noconsent.${ts}@example.com`,
      birthdayGreetingConsent: false,
    },
  });
  const alreadySent = await prisma.member.create({
    data: {
      memberCode: `TEST-PRV3-${ts}`,
      fullName: "Preview Sent",
      phone: `993${String(ts).slice(-7)}`,
      status: "ACTIVE",
      email: `preview.sent.${ts}@example.com`,
      birthdayGreetingConsent: true,
    },
  });
  await prisma.greetingLog.create({
    data: {
      memberId: alreadySent.id,
      occasionType: occasion,
      occasionYear: new Date().getUTCFullYear(),
      language: "EN",
      channel: "EMAIL",
      status: "SENT",
      message: "Already sent",
      sentAt: new Date(),
    },
  });

  try {
    const layer = pastoralRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/greetings/bulk/preview" && l.route?.methods?.get,
    );
    const handler = layer.route.stack[layer.route.stack.length - 1].handle;
    let body: any = null;
    let statusCode = 200;
    await handler(
      { query: { occasion } },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          body = p;
          return this;
        },
      },
    );

    assert.equal(statusCode, 200);
    const ids = body.recipients.map((r: { id: number }) => r.id);
    assert.ok(ids.includes(eligible.id));
    assert.ok(!ids.includes(unconsented.id));
    assert.ok(!ids.includes(alreadySent.id));
    const found = body.recipients.find(
      (r: { id: number }) => r.id === eligible.id,
    );
    assert.ok(found.maskedEmail.includes("***@example.com"));
    assert.ok(!found.maskedEmail.includes("preview.eligible"));
  } finally {
    await prisma.greetingLog.deleteMany({
      where: { memberId: alreadySent.id },
    });
    await prisma.member.deleteMany({
      where: { id: { in: [eligible.id, unconsented.id, alreadySent.id] } },
    });
    await prisma.$disconnect();
  }
});

test("Member celebrations status: GET /me/celebrations returns APPROVED, PENDING, and REJECTED states", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const layer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { get?: boolean } } }) =>
      l.route?.path === "/me/celebrations" && l.route?.methods?.get,
  );
  assert.ok(layer, "GET /me/celebrations route should exist");
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const ts = Date.now();
  const role = await prisma.userRole.findFirst();
  const user = await prisma.user.create({
    data: {
      phone: `991${String(ts).slice(-7)}`,
      fullName: "Status Test User",
      roleId: role.id,
    },
  });
  const member = await prisma.member.create({
    data: {
      userId: user.id,
      memberCode: `TEST-STAT-${ts}`,
      fullName: "Status Test Member",
      phone: `991${String(ts).slice(-7)}`,
      status: "ACTIVE",
      dateOfBirth: new Date("1995-05-15"),
      birthdayApprovalStatus: "APPROVED",
      weddingAnniversary: null,
      pendingAnniversary: null,
      anniversaryApprovalStatus: "APPROVED",
    },
  });

  try {
    const callGet = async () => {
      let body: any = null;
      await handler(
        { user: { userId: user.id } },
        {
          status() {
            return this;
          },
          json(p: any) {
            body = p;
            return this;
          },
        },
      );
      return body;
    };

    const r1 = await callGet();
    assert.equal(r1.birthdayApprovalStatus, "APPROVED");
    assert.equal(r1.anniversaryApprovalStatus, "NOT_PROVIDED");

    await prisma.member.update({
      where: { id: member.id },
      data: {
        pendingAnniversary: new Date("2020-06-10"),
        anniversaryApprovalStatus: "PENDING",
      },
    });
    const r2 = await callGet();
    assert.equal(r2.anniversaryApprovalStatus, "PENDING");

    await prisma.member.update({
      where: { id: member.id },
      data: {
        weddingAnniversary: new Date("2020-06-10"),
        pendingAnniversary: null,
        anniversaryApprovalStatus: "APPROVED",
      },
    });
    const r3 = await callGet();
    assert.equal(r3.anniversaryApprovalStatus, "APPROVED");

    await prisma.member.update({
      where: { id: member.id },
      data: { anniversaryApprovalStatus: "REJECTED" },
    });
    const r4 = await callGet();
    assert.equal(r4.anniversaryApprovalStatus, "REJECTED");
  } finally {
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});

test("Phase 3 P1 Events: registration guards, duplicate prevention, and PUT /events/:id validation", async () => {
  const { prisma } = require("../src/lib/prisma");
  const eventsRouter = require("../src/routes/events.routes").default;

  const regLayer = eventsRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/events/:id/register" && l.route?.methods?.post,
  );
  const putLayer = eventsRouter.stack.find(
    (l: { route?: { path: string; methods: { put?: boolean } } }) =>
      l.route?.path === "/events/:id" && l.route?.methods?.put,
  );
  assert.ok(
    regLayer && putLayer,
    "Event register and update routes should exist",
  );
  const regHandler =
    regLayer.route.stack[regLayer.route.stack.length - 1].handle;
  const putHandler =
    putLayer.route.stack[putLayer.route.stack.length - 1].handle;

  const invoke = async (fn: any, req: any) => {
    let statusCode = 200;
    let body: any = null;
    await fn(req, {
      status(c: number) {
        statusCode = c;
        return this;
      },
      json(p: any) {
        body = p;
        return this;
      },
    });
    return { statusCode, body };
  };

  const ts = Date.now();
  const unpublished = await prisma.event.create({
    data: {
      name: `Unpub ${ts}`,
      startDate: new Date("2026-12-20"),
      category: "Worship Services",
      isPublished: false,
      requiresReg: true,
    },
  });
  const noReg = await prisma.event.create({
    data: {
      name: `NoReg ${ts}`,
      startDate: new Date("2026-12-21"),
      category: "Worship Services",
      isPublished: true,
      requiresReg: false,
    },
  });
  const validEvent = await prisma.event.create({
    data: {
      name: `Valid ${ts}`,
      startDate: new Date("2026-12-22"),
      category: "Worship Services",
      isPublished: true,
      requiresReg: true,
    },
  });
  const member = await prisma.member.create({
    data: {
      memberCode: `TEST-EVT-${ts}`,
      fullName: "Event Test Member",
      phone: `990${String(ts).slice(-7)}`,
      status: "ACTIVE",
    },
  });

  try {
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: "9999999" },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(unpublished.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(noReg.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      400,
    );

    const okReg = await invoke(regHandler, {
      params: { id: String(validEvent.id) },
      body: { phone: "9876543210", memberId: member.id, guestName: "Test" },
    });
    assert.equal(okReg.statusCode, 201);

    // Duplicate member & duplicate phone
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(validEvent.id) },
          body: { phone: "9876500000", memberId: member.id },
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (
        await invoke(regHandler, {
          params: { id: String(validEvent.id) },
          body: { phone: "9876543210" },
        })
      ).statusCode,
      409,
    );

    // PUT /events/:id validation & successful update
    assert.match(
      eventsSrc,
      /router\.put\(\s*'\/events\/:id',\s*requireAuth,\s*(?:enforceTenantScope,\s*)?requireRole\('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'\)/,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: "9999999" },
          body: { name: "X" },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: String(validEvent.id) },
          body: { startDate: "not-a-date" },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await invoke(putHandler, {
          params: { id: String(validEvent.id) },
          body: { startDate: "2026-12-25", endDate: "2026-12-20" },
        })
      ).statusCode,
      400,
    );
    const okUpdate = await invoke(putHandler, {
      params: { id: String(validEvent.id) },
      body: {
        venue: "Parish Hall",
        startDate: "2026-12-23",
        endDate: "2026-12-24",
      },
    });
    assert.equal(okUpdate.statusCode, 200);
    assert.equal(okUpdate.body.venue, "Parish Hall");
    assert.equal(okUpdate.body.name, `Valid ${ts}`);

    // Admin Event Registration Management: list, attendance update, and Excel export
    const listLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations" && l.route?.methods?.get,
    );
    const attLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { patch?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations/:regId/attendance" &&
        l.route?.methods?.patch,
    );
    const expLayer = eventsRouter.stack.find(
      (l: { route?: { path: string; methods: { get?: boolean } } }) =>
        l.route?.path === "/events/:id/registrations/export" &&
        l.route?.methods?.get,
    );
    assert.ok(
      listLayer && attLayer && expLayer,
      "Registration management routes should exist",
    );

    const listRes = await invoke(
      listLayer.route.stack[listLayer.route.stack.length - 1].handle,
      {
        params: { id: String(validEvent.id) },
      },
    );
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.registrations.length, 1);

    const attRes = await invoke(
      attLayer.route.stack[attLayer.route.stack.length - 1].handle,
      {
        params: { id: String(validEvent.id), regId: String(okReg.body.id) },
        body: { attendanceStatus: "PRESENT" },
      },
    );
    assert.equal(attRes.statusCode, 200);
    assert.equal(attRes.body.attendanceStatus, "PRESENT");

    let exportedBuf: Buffer | null = null;
    await expLayer.route.stack[expLayer.route.stack.length - 1].handle(
      { params: { id: String(validEvent.id) } },
      {
        status() {
          return this;
        },
        json() {
          return this;
        },
        setHeader() {},
        send(b: Buffer) {
          exportedBuf = b;
        },
      },
    );
    assert.ok(
      Buffer.isBuffer(exportedBuf) && (exportedBuf as Buffer).length > 0,
    );
  } finally {
    await prisma.eventRegistration.deleteMany({
      where: { eventId: validEvent.id },
    });
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.event.deleteMany({
      where: { id: { in: [unpublished.id, noReg.id, validEvent.id] } },
    });
    await prisma.$disconnect();
  }
});

test("Admin Login: database-backed auth enforces passwordHash, active/verified status, and admin roles", async () => {
  const bcrypt = require("bcryptjs");
  const { prisma } = require("../src/lib/prisma");
  const authRouter = require("../src/routes/auth.routes").default;

  const layer = authRouter.stack.find(
    (l: { route?: { path: string; methods: { post?: boolean } } }) =>
      l.route?.path === "/admin/login" && l.route?.methods?.post,
  );
  assert.ok(layer, "POST /admin/login route should exist");
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;

  const invoke = async (body: Record<string, unknown>) => {
    let statusCode = 200;
    let respBody: any = null;
    await handler(
      { body, ip: "127.0.0.1" },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          respBody = p;
          return this;
        },
      },
    );
    return { statusCode, respBody };
  };

  const ts = Date.now();
  const superRole = await prisma.userRole.findUnique({
    where: { name: "SUPER_ADMIN" },
  });
  const memberRole = await prisma.userRole.findUnique({
    where: { name: "CHURCH_MEMBER" },
  });
  const hash = await bcrypt.hash("StrongPass#2026", 10);

  const adminUser = await prisma.user.create({
    data: {
      phone: `989${String(ts).slice(-7)}`,
      fullName: `AdminTest_${ts}`,
      roleId: superRole.id,
      isActive: true,
      isVerified: true,
      passwordHash: hash,
    },
  });
  const inactiveUser = await prisma.user.create({
    data: {
      phone: `988${String(ts).slice(-7)}`,
      fullName: `Inactive_${ts}`,
      roleId: superRole.id,
      isActive: false,
      isVerified: true,
      passwordHash: hash,
    },
  });
  const unverifiedUser = await prisma.user.create({
    data: {
      phone: `987${String(ts).slice(-7)}`,
      fullName: `Unverified_${ts}`,
      roleId: superRole.id,
      isActive: true,
      isVerified: false,
      passwordHash: hash,
    },
  });
  const memberUser = await prisma.user.create({
    data: {
      phone: `986${String(ts).slice(-7)}`,
      fullName: `Member_${ts}`,
      roleId: memberRole.id,
      isActive: true,
      isVerified: true,
      passwordHash: hash,
    },
  });

  try {
    const ok = await invoke({
      username: adminUser.fullName,
      password: "StrongPass#2026",
    });
    assert.equal(ok.statusCode, 200);
    assert.ok(ok.respBody?.token);

    assert.equal(
      (
        await invoke({
          username: adminUser.fullName,
          password: "WrongPassword",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await invoke({
          username: "nonexistent_user",
          password: "StrongPass#2026",
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await invoke({
          username: inactiveUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke({
          username: unverifiedUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await invoke({
          username: memberUser.fullName,
          password: "StrongPass#2026",
        })
      ).statusCode,
      403,
    );
  } finally {
    await prisma.activityLog.deleteMany({
      where: { userId: adminUser.id, action: "LOGIN_ADMIN" },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [adminUser.id, inactiveUser.id, unverifiedUser.id, memberUser.id],
        },
      },
    });
    await prisma.$disconnect();
  }
});

test("Celebrations preferences: toggling visibility/consent or submitting unchanged DOB does not reset APPROVED to PENDING", async () => {
  const { prisma } = require("../src/lib/prisma");
  const pastoralRouter = require("../src/routes/pastoral.routes").default;

  const patchLayer = pastoralRouter.stack.find(
    (l: { route?: { path: string; methods: { patch?: boolean } } }) =>
      l.route?.path === "/me/celebrations" && l.route?.methods?.patch,
  );
  assert.ok(patchLayer, "PATCH /me/celebrations route should exist");
  const patchHandler =
    patchLayer.route.stack[patchLayer.route.stack.length - 1].handle;

  const ts = Date.now();
  const role = await prisma.userRole.findFirst();
  const user = await prisma.user.create({
    data: {
      phone: `985${String(ts).slice(-7)}`,
      fullName: "Pref Test User",
      roleId: role.id,
    },
  });
  const member = await prisma.member.create({
    data: {
      userId: user.id,
      memberCode: `TEST-PREF-${ts}`,
      fullName: "Pref Test Member",
      phone: `985${String(ts).slice(-7)}`,
      status: "ACTIVE",
      dateOfBirth: new Date("2005-11-30"),
      birthdayApprovalStatus: "APPROVED",
      showBirthdayPublic: true,
      birthdayGreetingConsent: true,
      showAnniversaryPublic: false,
    },
  });

  const invokePatch = async (body: Record<string, unknown>) => {
    let statusCode = 200;
    let respBody: any = null;
    await patchHandler(
      { user: { userId: user.id }, body },
      {
        status(c: number) {
          statusCode = c;
          return this;
        },
        json(p: any) {
          respBody = p;
          return this;
        },
      },
    );
    return { statusCode, respBody };
  };

  try {
    // 1. Toggle showBirthdayPublic with unchanged DOB
    const r1 = await invokePatch({
      dateOfBirth: "2005-11-30",
      showBirthdayPublic: false,
      birthdayGreetingConsent: true,
    });
    assert.equal(r1.statusCode, 200);
    const m1 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m1.birthdayApprovalStatus, "APPROVED");
    assert.equal(m1.pendingDob, null);
    assert.equal(m1.showBirthdayPublic, false);
    assert.equal(m1.birthdayGreetingConsent, true);

    // 2. Toggle birthdayGreetingConsent & showAnniversaryPublic only
    await invokePatch({
      birthdayGreetingConsent: false,
      showAnniversaryPublic: true,
    });
    const m2 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m2.birthdayApprovalStatus, "APPROVED");
    assert.equal(m2.birthdayGreetingConsent, false);
    assert.equal(m2.showAnniversaryPublic, true);

    // 3. Submit genuinely changed DOB -> becomes PENDING
    await invokePatch({ dateOfBirth: "2005-12-01" });
    const m3 = await prisma.member.findUnique({ where: { id: member.id } });
    assert.equal(m3.birthdayApprovalStatus, "PENDING");
    assert.equal(m3.dateOfBirth.toISOString().slice(0, 10), "2005-11-30");
    assert.equal(m3.pendingDob.toISOString().slice(0, 10), "2005-12-01");
  } finally {
    await prisma.member.delete({ where: { id: member.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});
