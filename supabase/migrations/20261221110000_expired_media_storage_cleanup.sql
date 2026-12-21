-- Preserve expired media object paths before clearing message rows.
create table if not exists public.expired_media_cleanup_queue (
  id bigint generated always as identity primary key,
  bucket_id text not null default 'chat-media',
  object_path text not null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  processed_at timestamptz,
  attempts integer not null default 0,
  last_error text,
  constraint expired_media_cleanup_queue_object_unique unique (bucket_id, object_path)
);

alter table public.expired_media_cleanup_queue enable row level security;
revoke all on public.expired_media_cleanup_queue from anon, authenticated;
grant all on public.expired_media_cleanup_queue to service_role;

create or replace function public.claim_expired_media_cleanup(p_limit integer default 50)
returns table(id bigint, bucket_id text, object_path text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with picked as (
    select q.id
    from public.expired_media_cleanup_queue q
    where q.processed_at is null
      and (q.claimed_at is null or q.claimed_at < now() - interval '5 minutes')
    order by q.created_at
    for update skip locked
    limit least(greatest(coalesce(p_limit, 50), 1), 100)
  )
  update public.expired_media_cleanup_queue q
  set claimed_at = now(), attempts = q.attempts + 1
  from picked
  where q.id = picked.id
  returning q.id, q.bucket_id, q.object_path;
end;
$$;

revoke all on function public.claim_expired_media_cleanup(integer) from public, anon, authenticated;
grant execute on function public.claim_expired_media_cleanup(integer) to service_role;

create or replace function private.expire_disappearing_messages()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message record;
  v_count integer := 0;
begin
  for v_message in
    select m.id, m.media_path
    from public.messages m
    where m.expires_at is not null
      and m.expires_at <= now()
      and m.deleted_at is null
    order by m.expires_at
    for update skip locked
  loop
    update public.messages
    set deleted_at = coalesce(deleted_at, now()),
        body = null,
        media_path = null,
        media_name = null,
        media_mime_type = null,
        media_size_bytes = null
    where id = v_message.id;

    if v_message.media_path is not null
       and not exists (
         select 1 from public.messages remaining
         where remaining.media_path = v_message.media_path
           and remaining.deleted_at is null
       ) then
      insert into public.expired_media_cleanup_queue(bucket_id, object_path)
      values ('chat-media', v_message.media_path)
      on conflict (bucket_id, object_path) do nothing;
    end if;

    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
