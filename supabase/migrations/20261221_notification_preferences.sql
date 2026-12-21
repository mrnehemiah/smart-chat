-- Smart Chat notification preferences.
-- Apply only after review/approval; this file is not deployed automatically.
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_preferences_object check (jsonb_typeof(preferences) = 'object')
);

alter table public.notification_preferences enable row level security;

drop policy if exists "Users can read their notification preferences" on public.notification_preferences;
create policy "Users can read their notification preferences"
  on public.notification_preferences for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their notification preferences" on public.notification_preferences;
create policy "Users can create their notification preferences"
  on public.notification_preferences for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their notification preferences" on public.notification_preferences;
create policy "Users can update their notification preferences"
  on public.notification_preferences for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their notification preferences" on public.notification_preferences;
create policy "Users can delete their notification preferences"
  on public.notification_preferences for delete to authenticated
  using (auth.uid() = user_id);

revoke all on public.notification_preferences from anon;
grant select, insert, update, delete on public.notification_preferences to authenticated;
