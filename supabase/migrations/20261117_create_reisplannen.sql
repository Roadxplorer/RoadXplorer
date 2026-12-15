-- Create reisplannen table for saving user trip plans
create table if not exists public.reisplannen (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bestemming text,
  plan_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reisplannen_user_id_key unique (user_id)
);

create index if not exists reisplannen_user_id_idx on public.reisplannen(user_id);

alter table public.reisplannen enable row level security;

-- Users can manage only their own plan
drop policy if exists "reisplannen_select_own" on public.reisplannen;
create policy "reisplannen_select_own"
  on public.reisplannen for select
  using (auth.uid() = user_id);

drop policy if exists "reisplannen_insert_own" on public.reisplannen;
create policy "reisplannen_insert_own"
  on public.reisplannen for insert
  with check (auth.uid() = user_id);

drop policy if exists "reisplannen_update_own" on public.reisplannen;
create policy "reisplannen_update_own"
  on public.reisplannen for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "reisplannen_delete_own" on public.reisplannen;
create policy "reisplannen_delete_own"
  on public.reisplannen for delete
  using (auth.uid() = user_id);
