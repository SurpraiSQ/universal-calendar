# Universal Calendar — first iPhone test (Expo Go)

## Status
Source code, Supabase database and public connection values are prepared. **No production App Store build exists yet.** The app must be served from a running Expo development server. Do not enter real names, phone numbers or student information in this prototype.

### What is already configured
- Supabase project: `tcsswqrcasoitoeatimc` (`eu-west-1`, Ireland / EU)
- Tables: `clients`, `students`, `lessons`, `payments`, RLS enabled, zero initial records
- Public URL and **publishable** key bundled in `src/lib/supabase.ts`, so NO manual key copying and NO GitHub secrets required.
- Local Supabase session is stored in Expo SecureStore.

### On the Windows PC
1. Install Git (https://git-scm.com/download/win) and Node.js LTS (https://nodejs.org/) if missing.
2. Open PowerShell in your development folder and run:

```powershell
git clone https://github.com/SurpraiSQ/universal-calendar.git
cd universal-calendar
powershell -ExecutionPolicy Bypass -File .\scripts\start-iphone-test.ps1
```

If you cloned before, use `git pull` instead of `git clone`.

3. The script installs dependencies, checks Expo, asks for Expo login if needed and starts the development server. Leave PowerShell open. QR code will appear.

### On the iPhone
1. Install **Expo Go** (not merely the Expo website shortcut) from the App Store.
2. Open Expo Go and sign in to the **same Expo account** as the PC's `npx expo login` session.
3. Enable **Local Network** for Expo Go in iOS Settings, and connect phone and PC to the same Wi-Fi.
4. Open the **iPhone Camera**, scan the QR code on the Windows terminal, tap the banner "Open in Expo Go".
5. If the screen says Supabase is not configured, ensure code is up to date using `git pull`; the publishable key is already built in.
6. On the login screen, register a new **test** account with an email the tester controls, confirm the email (check spam) if requested, then sign in.
7. Navigate to **Clients**, create a fictional client "Test Client", optionally add a fictional student "Test Student".
8. Navigate to **Calendar**, create a lesson for the client and a time near the present, 45 minutes, €35.
9. Record a partial payment, e.g. €15 MobilePay, and confirm the payment and remaining balance.
10. Sign out and sign back in. Verify client, lesson and payment persist.

### Troubleshooting
- **No QR code / server stopped**: rerun `powershell -ExecutionPolicy Bypass -File .\scripts\start-iphone-test.ps1`. The app cannot load while the Expo Metro server is off.
- **App cannot connect to dev server**: allow Expo Go through Windows Firewall; put devices on same Wi-Fi and allow Local Network in iOS settings. On PC try `npx expo start --tunnel -c`, which may prompt to install a tunnel dependency.
- **Expo Go says you need to sign in**: ensure both terminal and app use the *same* Expo account (Expo Go iOS requirement).
- **Email registration issue**: Supabase → Authentication → Users / Sign In; test with an accessible email, don't disable confirmation for production.
- **No data / permission error**: check developer logs, test account signed in, and SQL policies on Supabase project. Do not change RLS to fix errors without investigation.
- **Wheels / contacts behave unexpectedly**: capture the error message; native UI needs on-device QA.
- **No AI tab**: expected. Old Groq integration was disabled; MCP/ChatGPT/Claude support is not released yet.
- **Expo Go is not the final app**: dedicated Unlisted iOS release requires Apple Developer membership, native EAS build, App Store review and Apple Unlisted request.

### Privacy and security
Do not expose a database password, `service_role` key, `sb_secret_...` or session tokens. The embedded `sb_publishable_` key is designed for distribution in the mobile client. Table authorization is enforced by Supabase RLS. Use fake records for testing and verify cross-user isolation before storing real clients.

### Calendar and payment statistics
- Calendar: choose Day, Week or Month. The arrows move the selected period; Today returns to today's agenda. Tap the date header to open the month, then a date to open its agenda.
- Payments: select Week, Month or Date range. Received money is grouped by actual payment date and method. The history filter changes the displayed payments and subtotal. Scheduled/completed value and unpaid completed lessons use lesson dates; prior or later payments still reduce the unpaid balance.
- Record a payment with today or an earlier date. Try two partial payments for the same fictional lesson on different dates, then confirm period and method totals.
- Settings: enable biometric unlock on a supported enrolled device after signing in with email/password. Lock by leaving the app or relaunching it. Cancel the prompt to check that data stays hidden; sign out and sign in with email/password to recover. This is a local app lock around the saved Supabase session, not a server-side biometric identity provider. No password or biometric data is saved by the app.
- Face ID cannot be tested in Expo Go on iOS. Use a dedicated signed iOS build to test it. The Settings screen explains the limitation; other features remain testable in Expo Go. Touch ID and Android biometrics require compatible enrolled hardware.
- After downloading a new ZIP, run `npm.cmd install` and `npx.cmd expo start --go --lan -c` from the directory containing package.json.

### Deleting records and contacting clients
- Calendar shows each recorded payment below its lesson. Delete payment removes the record, not money from a bank. Payment history has the same action.
- Delete a lesson after deleting its payments. Delete a student after deleting their lessons. Delete a client after deleting their lessons and students. All deletions require confirmation.
- Open Clients and tap a client to view their details, edit them, open call, SMS, WhatsApp, Viber or Telegram, and edit or delete students. Add a phone with country code and a Telegram username to use the respective actions. Availability depends on installed apps.
- Test using fictional records, including partially paid lessons and cancellation of confirmations.
