# Architecture

Client: Expo Router / React Native. Backend: Supabase Auth + PostgreSQL (RLS). Server AI: Supabase Edge Function with a provider API key stored as a server secret. Publishing: EAS Build, App Store Connect, Apple unlisted distribution application.

Core entities: clients -> optional students -> lessons -> payments. Store amounts as integer cents; each business row has owner_id with SELECT/INSERT/UPDATE/DELETE RLS. Student-client link and lesson-client/optional-student link checked in database via foreign keys including owner_id. Payment entries immutable in future release; MVP uses protected writes, audit to be added.

AI boundary: Edge Function verifies authenticated user token, accepts only the chat text, returns a typed draft action. No DB writes in the model handler. The app allows user to review and confirm; persistence performed with authenticated Supabase client under RLS. Hardened edit/delete/payment workflows and rate limits must be implemented before production.

Development constraints: Expo Go cannot validate every iOS feature; custom development builds required for some native capabilities. No actual App Store release without production security/privacy checks and hands-on iPhone QA.
