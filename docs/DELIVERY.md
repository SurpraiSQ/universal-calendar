# Delivery checklist and risks

## Initial code status
This repository contains an early working-code skeleton for core screens and a database migration. It has not yet been run against the user's Supabase project or tested on their iPhone. The Legacy embedded AI was removed from the visible app. External ChatGPT/Claude MCP integration is planned in issue #6 and is not yet available. Never call it a finished production MVP.

## Required external setup
- Supabase project `tcsswqrcasoitoeatimc` is live in `eu-west-1` (Ireland, EU); both migrations applied remotely and schema verified.
- Email Auth login must be checked with test users; account email confirmation and reset must be tested.
- EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in local .env (NOT committed).
- Do NOT deploy the old Groq function. MCP is not yet implemented; no AI features are currently available in test builds.
- Apple Developer Program, EAS iOS build, App Store review and Apple Unlisted request.

## Production blockers
- Verify package versions via `npx expo install --fix`, run TypeScript and Expo checks.
- Review security policies, foreign keys, deletion paths, payment reconciliation and audit trail.
- Add comprehensive lesson and client deletion/export workflows and a secure MCP connector for external AI.
- Implement backups, export and account deletion for personal data.
- Implement contact picker and test WhatsApp/Telegram/Viber fallbacks; protect permission to contacts.
- Test wheel picker and screen layout on physical iPhone, including different sizes.
- Add error states and network loss behavior.
- Add privacy policy, EU data assessment, notices, minimization rules, especially for children.
- Document and test restore of backups.

## First acceptance tests
1. Signed-out person cannot read or write parents/students/lessons/payments.
2. Two users cannot see each other's data by API.
3. A user cannot attach another user's student or parent via crafted IDs.
4. Sign in, add parent, add child, add lesson, record partial payment; confirm visible on another session.
5. AI draft does not change data until confirmation.
6. AI quota stops requests after 20/day per user.
7. App behaves safely when network, Supabase or LLM is unavailable.
