# Release Proof & Verification Index

## Automated Checks (Executed Locally)
- `cd backend; npx tsc --noEmit` — **PASSED** (`exit code 0`)
- `cd backend; npm run test:unit` — **PASSED** (`9/9`)
- `cd backend; node -r ts-node/register --test tests/dailyVerse.test.ts tests/announcements.test.ts` — **PASSED** (`7/7`: 4 Daily Verse + 3 Announcements)
- `cd frontend; npx tsc --noEmit` — **PASSED** (`exit code 0`)
- `cd mobile; npx tsc --noEmit` — **PASSED** (`exit code 0`)

## Admin Web Routes (`frontend/app/admin/`)
- `/admin` (Dashboard, Overview, Events, Festivals, Prayer Points, Daily Verse)
- `/admin/members`, `/admin/families`, `/admin/memberships`
- `/admin/birthdays`, `/admin/anniversaries`, `/admin/greetings`
- `/admin/announcements` (General, Marriage `கர்த்தரால் திருமணத்தில் இணைக்கப்பட்டவர்கள்`, Death `கர்த்தருக்குள் நித்திரையடைந்தவர்கள்`, Special; draft-first + explicit Publish)
- `/admin/volunteers` (Ministries & Volunteer Groups)
- `/admin/events`, `/admin/calendar`, `/admin/order-of-service`
- `/admin/youtube` (Per-church YouTube Channel configuration — no hardcoded global channel)
- `/admin/finance` (Donations & per-church UPI configuration)
- `/admin/notifications`, `/admin/settings`, `/admin/setup-logo`, `/admin/reports`, `/admin/analytics`

## Member Mobile Screens (`mobile/app/`)
- `(tabs)/index.tsx` (Home + Quick Access + Active Church Logo)
- `(tabs)/events.tsx` (Events + Published Festivals), `(tabs)/prayer.tsx`, `(tabs)/songs.tsx` (5 Tamil Songbooks), `(tabs)/profile.tsx`
- `screens/wishes.tsx`, `screens/announcements.tsx`, `screens/volunteers.tsx`, `screens/worship.tsx`, `screens/order-of-service.tsx`
- `screens/bible.tsx` (66 books), `screens/daily-verse.tsx`, `screens/sermons.tsx`, `screens/directory.tsx`, `screens/donations.tsx`
- `screens/notifications.tsx`, `screens/gallery.tsx`, `screens/contact.tsx` (dynamic `activeChurch` location), `screens/about.tsx`

## Runtime / Device Verification Still Required
- Start isolated test MySQL on `127.0.0.1:3307` (`church_connect_test`) for live DB integration tests & local browser screenshots.
- Physical Android/iOS device test for Expo Push delivery and UPI app intent (`upi://pay`).
