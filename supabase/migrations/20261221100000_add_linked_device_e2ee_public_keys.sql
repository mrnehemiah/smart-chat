-- Store only public E2EE identity material on linked devices.
-- Private keys must remain on the user's device.
alter table public.linked_devices
  add column if not exists e2ee_public_key text,
  add column if not exists e2ee_fingerprint text,
  add column if not exists e2ee_key_algorithm text,
  add column if not exists e2ee_key_updated_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.linked_devices'::regclass
      and conname = 'linked_devices_e2ee_key_pair_check'
  ) then
    alter table public.linked_devices
      add constraint linked_devices_e2ee_key_pair_check
      check (
        (e2ee_public_key is null and e2ee_fingerprint is null and e2ee_key_algorithm is null and e2ee_key_updated_at is null)
        or
        (e2ee_public_key is not null
          and e2ee_fingerprint is not null
          and e2ee_key_algorithm is not null
          and e2ee_key_updated_at is not null
          and e2ee_fingerprint ~ '^([A-F0-9]{4} ){15}[A-F0-9]{4}$'
          and e2ee_key_algorithm = 'ECDSA-P256'
          and e2ee_key_updated_at is not null)
      );
  end if;
end $$;
