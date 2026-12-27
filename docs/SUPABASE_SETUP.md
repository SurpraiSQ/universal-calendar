# Supabase setup — project tcsswqrcasoitoeatimc

## Permissions

This is a public GitHub repository. Do not commit credentials, secrets, customer records or screenshots of private keys. The project reference in this file is not a secret.

## Preferred deployment via Supabase connector or CLI

Connected project `tcsswqrcasoitoeatimc` was provisioned from ChatGPT on 2026-12-27. The two migrations were applied remotely and verified. Do **not** run them again. To apply migrations on a new environment, use the Supabase CLI and the tracked migration files.
 
Cloud project region: `eu-west-1` (Ireland, EU).
 
Applied migrations:
- `20261227124903_initial_lesson_manager_schema.sql`
- `20261227125209_restrict_rls_auto_enable_execute.sql`

For a different/new project, manage migrations using Supabase CLI:

```powershell
git clone https://github.com/SurpraiSQ/universal-calendar.git
cd universal-calendar
npx supabase login
npx supabase link --project-ref YOUR_NEW_PROJECT_REF
npx supabase migration list
npx supabase db push
```

The login and link prompts may request a personal access token or database password; enter those **only in official Supabase CLI/browser prompts**. Do not paste credentials into chat or GitHub.

**Do not run `db push` on project `tcsswqrcasoitoeatimc` now.** Its migrations are already tracked in the remote migration history. When introducing future migrations, create them using the Supabase CLI and check migration history first.

The two active migrations are under `supabase/migrations/`. The old `ai_usage_daily` migration was removed and must not be executed.

## Validation

1. On 2026-12-27, `supabase/tests/verify_schema.sql` executed successfully. Re-run after future DB changes.
2. In Authentication, enable Email sign-in and email confirmation.
3. Verified on 2026-12-27: all four tables have RLS, four ownership policies each; anon has no SELECT grant. Security advisor reported no active findings after restricting the RLS event trigger helper.
4. Remaining: sign in with two fabricated test users; confirm that user B cannot see or modify user A's clients.
5. On every development machine, set `EXPO_PUBLIC_SUPABASE_URL=https://tcsswqrcasoitoeatimc.supabase.co` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` locally in `.env` from the official Supabase Connect dialog. This file is gitignored. The URL is public; do not share database passwords or secret API keys.
6. Do not expose `service_role`, `sb_secret_...`, database password, OAuth client secret, or management access token to the mobile application.

## Test app on an iPhone

```powershell
npm install
npx expo install --check
npm run typecheck
npx expo start -c
```

Use Expo Go for the first UI/data smoke test on a compatible iPhone. iOS internal builds with EAS require access to an Apple Developer membership and signing credentials. Set up EAS in the Expo account, register the iPhone, then `npx eas-cli build --platform ios --profile preview`. No signed build can be produced solely by GitHub code.

```text
Required first smoke test:
  register -> sign in -> add client -> optionally add student
  -> add lesson -> record partial payment -> sign out -> sign in
  -> verify records persist -> verify cross-user isolation.
```

## Security note

Client-stored Supabase publishable key and project URL are designed to be public; secrets live in Supabase. The device session is persisted in Expo SecureStore. Server-side PostgreSQL row-level security is the primary authorization boundary. Verify data export/account deletion, audit/backup, and privacy obligations before importing real clients or children's details.
