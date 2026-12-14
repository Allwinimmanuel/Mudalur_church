# QA Release Checklist — CSI Mudalur Church Connect

- **Current Branch**: `qa` (latest code commit `3110b0b`, synced to `master` at `14c3cfa`)
- **Working Tree**:
  - `?? .claude/` — **DO NOT COMMIT** (local IDE/agent folder)
  - `?? release-proof/` — Safe audit/proof documentation (`PROOF_INDEX.md`, `FINAL_PRODUCTION_AUDIT.md`, `QA_RELEASE_CHECKLIST.md`)
- **Secrets Check**: No `.env`, `.env.test`, credentials, or build artifacts are tracked or staged.

## Verified Automated Checks
- `cd backend; npx tsc --noEmit` — **PASSED**
- `cd backend; npm run test:unit` — **9/9 PASSED**
- `cd backend; node -r ts-node/register --test tests/dailyVerse.test.ts tests/announcements.test.ts` — **7/7 PASSED**
- `cd frontend; npx tsc --noEmit` — **PASSED**
- `cd mobile; npx tsc --noEmit` — **PASSED**

## Branch Deployment Configuration
- **Vercel (`mudalur-church`)**:
  - `qa` → Preview deployment
  - `master` → Production deployment (`https://mudalur-church.vercel.app`)
- **Render (`Mudalur_church`)**:
  - `master` → Production API (`https://mudalur-church.onrender.com`, Root Directory: `backend/`)

## Recommended QA Push Commands (Optional — for `release-proof/` docs)
```powershell
git add release-proof/
git commit -m "docs(release): add production audit and QA release checklist"
git push origin qa
```

## Remaining External Configuration
1. Set `CRON_SECRET` in Render and configure an external daily cron (`23:30 UTC` = `05:00 AM IST`) calling `POST https://mudalur-church.onrender.com/api/daily-verse/cron` with header `x-cron-secret`.
2. Set `ENABLE_AUTOMATIC_GREETINGS=true` in Render if automated birthday/anniversary greeting jobs should run.
3. Verify Expo Push delivery and UPI intent (`upi://pay`) on a physical Android device.
