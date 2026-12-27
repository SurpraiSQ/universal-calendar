# Supabase setup — project tcsswqrcasoitoeatimc

## Permissions

This is a public GitHub repository. Do not commit credentials, secrets, customer records or screenshots of private keys. The project reference in this file is not a secret.

## Preferred deployment via Supabase connector or CLI

The project must contain the initial migration exactly once. If using a ChatGPT Supabase connection, authorize access to project `tcsswqrcasoitoeatimc` and apply `supabase/migrations/202612270001_initial.sql` as a migration. Check the target is empty before applying. Do not run changes against another project.

Alternative on Windows with Supabase CLI:

```powershell
git clone https://github.com/SurpraiSQ/universal-calendar.git
cd universal-calendar
npx supabase login
npx supabase link --project-ref tcsswqrcasoitoeatimc
npx supabase db push --remote
```

The login and link prompts may request a personal access token or database password; enter those **only in official Supabase CLI/browser prompts**. Do not paste credentials into chat or GitHub.

**Use CLI migrations OR the SQL Editor for the initial migration, not both.** SQL Editor does not automatically track CLI migration history. If the schema already exists, stop and inspect before pushing.

The only active migration is `supabase/migrations/202612270001_initial.sql`. The old `ai_usage_daily` migration was removed and must not be executed.

## Validation

1. Open SQL Editor and run `supabase/tests/verify_schema.sql`. Expect a successful Notice.
2. In Authentication, enable Email sign-in and email confirmation.
3. In Database/API settings verify public Data API enabled, and only authenticated users have table CRUD grants while RLS is enabled.
4. Sign in with two fabricated test users; confirm that user B does not see or modify user A's clients.
5. On every development machine, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` locally in `.env` from the official Supabase Connect dialog. This file is gitignored.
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
