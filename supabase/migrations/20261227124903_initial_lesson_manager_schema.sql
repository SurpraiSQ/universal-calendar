-- Universal Calendar MVP: clients, optional students, lessons, payments.
-- Apply on a fresh Supabase project. Never disable RLS.
create extension if not exists pgcrypto;

create table if not exists public.clients (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (char_length(trim(name)) between 1 and 150),
 phone text,
 telegram_username text,
 notes text,
 created_at timestamptz not null default now(),
 unique(owner_id,id)
);
create table if not exists public.students (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 client_id uuid not null,
 name text not null check (char_length(trim(name)) between 1 and 150),
 notes text,
 created_at timestamptz not null default now(),
 foreign key (owner_id,client_id) references public.clients(owner_id,id) on delete cascade,
 unique(owner_id,id),
 unique(owner_id,client_id,id)
);
create table if not exists public.lessons (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 client_id uuid not null,
 student_id uuid,
 starts_at timestamptz not null,
 duration_minutes integer not null check (duration_minutes between 15 and 480),
 price_cents integer not null check (price_cents >= 0),
 status text not null default 'scheduled'
   check(status in ('scheduled','completed','cancelled','no_show')),
 location text,
 notes text,
 created_at timestamptz not null default now(),
 foreign key (owner_id,client_id) references public.clients(owner_id,id),
 foreign key (owner_id,client_id,student_id) references public.students(owner_id,client_id,id),
 unique(owner_id,id)
);
create table if not exists public.payments (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 lesson_id uuid not null,
 amount_cents integer not null check(amount_cents > 0),
 method text not null check(method in ('cash','mobilepay','bank_transfer','card','other')),
 paid_at timestamptz not null default now(),
 notes text,
 created_at timestamptz not null default now(),
 foreign key (owner_id,lesson_id) references public.lessons(owner_id,id) on delete restrict,
 unique(owner_id,id)
);

create index if not exists clients_owner_idx on public.clients(owner_id);
create index if not exists students_client_idx on public.students(owner_id,client_id);
create index if not exists lessons_client_idx on public.lessons(owner_id,client_id);
create index if not exists lessons_time_idx on public.lessons(owner_id,starts_at);
create index if not exists payments_lesson_idx on public.payments(owner_id,lesson_id);

alter table public.clients enable row level security;
alter table public.students enable row level security;
alter table public.lessons enable row level security;
alter table public.payments enable row level security;

-- A user may ONLY access their own rows. Client/student FK also checks ownership.
create policy "owner can select clients" on public.clients for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner can insert clients" on public.clients for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner can update clients" on public.clients for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner can delete clients" on public.clients for delete to authenticated using (owner_id = (select auth.uid()));

create policy "owner can select students" on public.students for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner can insert students" on public.students for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner can update students" on public.students for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner can delete students" on public.students for delete to authenticated using (owner_id = (select auth.uid()));

create policy "owner can select lessons" on public.lessons for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner can insert lessons" on public.lessons for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner can update lessons" on public.lessons for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner can delete lessons" on public.lessons for delete to authenticated using (owner_id = (select auth.uid()));

create policy "owner can select payments" on public.payments for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner can insert payments" on public.payments for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner can update payments" on public.payments for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner can delete payments" on public.payments for delete to authenticated using (owner_id = (select auth.uid()));

-- Restrict table API grants to authenticated users; RLS remains authoritative.
grant select, insert, update, delete on public.clients, public.students, public.lessons, public.payments to authenticated;
revoke all on public.clients, public.students, public.lessons, public.payments from anon;
