# Codex development instructions

- Product: single-owner iPhone-first lesson scheduling app for a private swimming teacher. Do not revive the original multi-user calendar MVP; sharing and Google integrations are postponed.
- Stack: Expo SDK 58 stable, React Native, Expo Router, TypeScript, Supabase Auth/PostgreSQL/RLS, Edge Functions. Keep dependencies compatible via `npx expo install --fix`.
- Never commit secrets, customer/child data, credentials, device address books or exported databases. Public repository.
- Data safety: every user-owned row must be protected by PostgreSQL RLS; only authenticated owner may read/write. Do not trust client-supplied user IDs. Never expose service-role keys or model API keys in Expo.
- External MCP integration is not implemented. When it is added, treat AI tool calls as untrusted requests with user-scoped OAuth, explicit approval for sensitive writes, and no broad database keys. No free-form SQL or direct model DB access.
- Keep timezone and all-day/date semantics correct; payment records are separate from lessons; money uses integer cents.
- On change: run `npm run typecheck`, `npx expo install --check` when available, and inspect affected migrations/policies. Report missing credentials and on-device checks honestly.
- Prefer small PRs/commits with a clear working vertical slice. No placeholder buttons that falsely claim actions succeeded.
- Finish iOS-specific time/duration picker with native wheel behavior using supported Expo RN components and a real iPhone.
