# Universal Calendar — Lesson Manager

An iPhone-first app for a private swimming instructor: lessons, clients/optional students, payment tracking and a natural-language assistant.

## Status
**Active development — not production-ready.** This is an initial implementation, not a released iOS app. No client data should be entered until Supabase, RLS, privacy requirements and backups have been verified.

## Tech stack
Expo SDK 58, React Native, TypeScript, Expo Router, Supabase PostgreSQL/Auth, SecureStore for local sessions. Target distribution: Apple Unlisted App (after App Review).

## Setup
1. Install Node.js LTS and run `npm install`.
2. Run `npx expo install --fix` to align Expo package versions.
3. Supabase project `tcsswqrcasoitoeatimc` (EU, Ireland) is provisioned. The database migrations have been applied and validated. Do not reapply; see `docs/SUPABASE_SETUP.md`.
4. Copy `.env.example` to `.env` and set your project URL and **publishable** key (never a service-role key).
5. Run `npx expo start` and open with Expo Go for the first UI/auth tests.
6. External AI through an authenticated MCP connector is planned, not deployed. The old Groq AI function is a deprecated prototype and must not be deployed.

See `docs/PRODUCT.md` and `AGENTS.md`. This public repository must not contain customer data, real phone numbers, passwords, tokens or secrets.

## MVP implementation progress
- [x] Architecture and baseline SQL/RLS
- [x] Basic sign-in/sign-up and calendar/client/payment screens
- [x] Initial client/child/lesson editing paths
- [x] Database provisioned and schema / RLS verified in Supabase
- [ ] Physical iPhone auth, CRUD and cross-user RLS testing
- [ ] Remote MCP connector with OAuth and safe approve/commit workflows (old embedded AI tab removed from testing UI)
- [ ] Contact deep links and iOS wheel UX final verification
- [ ] Tests, exports, backups, privacy notice, account deletion, App Store release

Sharing and Google Calendar integrations are **post-release**.
