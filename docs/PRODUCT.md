# Product specification — revision 2026-12-27

## Goal
iPhone-first, private swimming teacher lesson scheduler and client database. The user manages recurring or individual lessons, parents/guardians, children, fees and actual payments.

## MVP
1. Email/password account and Supabase Auth; RLS isolation.
2. Daily/week schedule with quick date navigation.
3. Native iOS-style start-time wheel and duration selector (15-minute increments; configurable values).
4. Client (adult customer or primary contact), optional student (child) as separate entities. Clients can themselves attend lessons without a child record; multiple students per client. Future: multiple guardians per student / group lessons.
5. Lessons tied to a client and optionally a student, date/time, duration, amount, status, optional notes/location.
6. Payments recorded separately, partial payments permitted.
7. Customer communication through device contact shortcuts (WhatsApp, Telegram, Viber where supported; fallback contact actions).
8. AI chat uses free-tier external LLM only through authenticated server function. Parsed suggestions are untrusted; confirm before creating, changing, deleting or marking payments.
9. Light/dark interface, eventual Face ID; user data must be protected by auth and backend RLS.

## Not in first release
Sharing, Google Calendar integration, full accounting, customer booking site, push alerts, full offline write/sync.

## Privacy and compliance
This app processes minors' data. Collect only minimal necessary identifiers and training notes. Do not collect medical histories for MVP. Never send unnecessary phone numbers or student names to the LLM; obtain meaningful consent/notice for AI use. Export/account deletion and backup/restore need implementing before real production use.

## Distribution
Target Apple **Unlisted App**. Requires Apple Developer membership, App Store submission/review, then Apple's unlisted distribution request. Unlisted is not private access control.
