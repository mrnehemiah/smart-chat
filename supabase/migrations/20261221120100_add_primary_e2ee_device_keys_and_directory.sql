-- Primary-device public identity and a privacy-filtered contact key directory.
-- Prepared for review only; do not apply to production until approved.
create table if not exists public.e2ee_primary_device_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  public_key_spki text not null,
  fingerprint text not null,
  key_algorithm text not null default 'ECDSA-P256',
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint e2ee_primary_device_keys_fingerprint_format
    check (fingerprint ~ '^([A-F0-9]{4} ){15}[A-F0-9]{4}$'),
  constraint e2ee_primary_device_keys_algorithm check (key_algorithm = 'ECDSA-P256'),
  constraint e2ee_primary_device_keys_public_key_size check (pg_catalog.length(public_key_spki) between 80 and 2048)
);
alter table public.e2ee_primary_device_keys enable row level security;
revoke all on table public.e2ee_primary_device_keys from public, anon, authenticated;
grant select, insert, update, delete on table public.e2ee_primary_device_keys to service_role;

create or replace function public.register_primary_e2ee_device_key(
  p_user_id uuid, p_public_key_spki text, p_fingerprint text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_registered_user_id uuid;
begin
  insert into public.e2ee_primary_device_keys
    (user_id, public_key_spki, fingerprint, key_algorithm, created_at, updated_at)
  values
    (p_user_id, p_public_key_spki, p_fingerprint, 'ECDSA-P256', pg_catalog.now(), pg_catalog.now())
  on conflict (user_id) do update
    set public_key_spki = excluded.public_key_spki,
        fingerprint = excluded.fingerprint,
        key_algorithm = excluded.key_algorithm,
        updated_at = pg_catalog.now()
    where public.e2ee_primary_device_keys.fingerprint = excluded.fingerprint
  returning user_id into v_registered_user_id;
  return v_registered_user_id is not null;
end;
$$;
revoke all on function public.register_primary_e2ee_device_key(uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_primary_e2ee_device_key(uuid, text, text) to service_role;
