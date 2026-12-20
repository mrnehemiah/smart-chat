-- Smart Chat Broadcast Lists: message history, recipient delivery records and list limits.
-- Additive migration. Review and apply to the connected Supabase project only after approval.

create table if not exists public.broadcast_messages (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.broadcast_lists(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 10000),
  message_type text not null default 'text' check (message_type in ('text','image','video','audio','file')),
  status text not null default 'sending' check (status in ('scheduled','sending','sent','partial','failed','cancelled')),
  scheduled_for timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint broadcast_scheduled_text_only check (status <> 'scheduled' or (scheduled_for is not null and message_type = 'text'))
);
create index if not exists broadcast_messages_list_created_idx
  on public.broadcast_messages(list_id, created_at desc);
create index if not exists broadcast_messages_due_idx
  on public.broadcast_messages(status, scheduled_for)
  where status = 'scheduled';

create table if not exists public.broadcast_message_deliveries (
  id uuid primary key default gen_random_uuid(),
  broadcast_message_id uuid not null references public.broadcast_messages(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  message_id uuid references public.messages(id) on delete set null,
  status text not null default 'sent' check (status in ('sent','failed')),
  error_message text check (error_message is null or char_length(error_message) <= 500),
  created_at timestamptz not null default now(),
  unique (broadcast_message_id, recipient_id)
);
create index if not exists broadcast_deliveries_message_idx
  on public.broadcast_message_deliveries(broadcast_message_id);
create index if not exists broadcast_deliveries_recipient_idx
  on public.broadcast_message_deliveries(recipient_id, created_at desc);

alter table public.broadcast_messages enable row level security;
alter table public.broadcast_message_deliveries enable row level security;
revoke all on public.broadcast_messages, public.broadcast_message_deliveries from anon, public;
grant select, insert, update, delete on public.broadcast_messages, public.broadcast_message_deliveries to authenticated;

drop policy if exists "Owners manage broadcast message history" on public.broadcast_messages;
create policy "Owners manage broadcast message history"
on public.broadcast_messages for all to authenticated
using (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.broadcast_lists bl
    where bl.id = broadcast_messages.list_id and bl.owner_id = (select auth.uid())
  )
)
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.broadcast_lists bl
    where bl.id = broadcast_messages.list_id and bl.owner_id = (select auth.uid())
  )
);

drop policy if exists "Owners manage broadcast delivery records" on public.broadcast_message_deliveries;
create policy "Owners manage broadcast delivery records"
on public.broadcast_message_deliveries for all to authenticated
using (
  exists (
    select 1
    from public.broadcast_messages bm
    join public.broadcast_lists bl on bl.id = bm.list_id
    where bm.id = broadcast_message_deliveries.broadcast_message_id
      and bm.sender_id = (select auth.uid())
      and bl.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.broadcast_messages bm
    join public.broadcast_lists bl on bl.id = bm.list_id
    where bm.id = broadcast_message_deliveries.broadcast_message_id
      and bm.sender_id = (select auth.uid())
      and bl.owner_id = (select auth.uid())
  )
);

-- Enforce WhatsApp-style 256 recipient limit atomically for each list.
create or replace function public.enforce_broadcast_recipient_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid;
  v_count integer;
begin
  select bl.owner_id into v_owner
  from public.broadcast_lists bl
  where bl.id = new.list_id
  for update;

  if v_owner is null then
    raise exception 'Broadcast list not found or not accessible';
  end if;
  if new.member_id = v_owner then
    raise exception 'The list owner cannot be added as a recipient';
  end if;

  select count(*) into v_count
  from public.broadcast_list_members m
  where m.list_id = new.list_id;

  if v_count >= 256 then
    raise exception 'A broadcast list can contain at most 256 recipients';
  end if;
  return new;
end;
$$;

drop trigger if exists broadcast_recipient_limit_before_insert on public.broadcast_list_members;
create trigger broadcast_recipient_limit_before_insert
before insert on public.broadcast_list_members
for each row execute function public.enforce_broadcast_recipient_limit();

-- Keep list ordering fresh after membership or message activity.
create or replace function public.touch_broadcast_list_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.broadcast_lists
  set updated_at = now()
  where id = coalesce(new.list_id, old.list_id);
  return coalesce(new, old);
end;
$$;

drop trigger if exists broadcast_members_touch_list on public.broadcast_list_members;
create trigger broadcast_members_touch_list
after insert or delete on public.broadcast_list_members
for each row execute function public.touch_broadcast_list_updated_at();

drop trigger if exists broadcast_messages_touch_list on public.broadcast_messages;
create trigger broadcast_messages_touch_list
after insert or update on public.broadcast_messages
for each row execute function public.touch_broadcast_list_updated_at();


-- Server-side scheduled delivery. pg_cron and Vault are already enabled in this project.
-- pg_net is added for the scheduled HTTP call to the Edge Function.
create extension if not exists pg_net;

create or replace function public.process_due_broadcast_messages(p_limit integer default 20)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch record;
  v_member record;
  v_conversation_id uuid;
  v_message_id uuid;
  v_sent integer;
  v_failed integer;
  v_processed integer := 0;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  for v_batch in
    select bm.id, bm.list_id, bm.sender_id, bm.body
    from public.broadcast_messages bm
    join public.broadcast_lists bl
      on bl.id = bm.list_id and bl.owner_id = bm.sender_id
    where bm.status = 'scheduled'
      and bm.message_type = 'text'
      and bm.scheduled_for <= now()
    order by bm.scheduled_for asc
    for update of bm skip locked
    limit greatest(1, least(coalesce(p_limit, 20), 100))
  loop
    update public.broadcast_messages
    set status = 'sending', updated_at = now()
    where id = v_batch.id;

    v_sent := 0;
    v_failed := 0;

    for v_member in
      select blm.member_id
      from public.broadcast_list_members blm
      where blm.list_id = v_batch.list_id
        and blm.member_id <> v_batch.sender_id
    loop
      v_conversation_id := null;
      v_message_id := null;
      begin
        select c.id into v_conversation_id
        from public.conversations c
        join public.conversation_members mine
          on mine.conversation_id = c.id
         and mine.user_id = v_batch.sender_id
        join public.conversation_members theirs
          on theirs.conversation_id = c.id
         and theirs.user_id = v_member.member_id
        where c.type = 'direct'
        limit 1;

        if v_conversation_id is null then
          insert into public.conversations(type, created_by)
          values ('direct', v_batch.sender_id)
          returning id into v_conversation_id;

          insert into public.conversation_members(conversation_id, user_id, role, added_by)
          values
            (v_conversation_id, v_batch.sender_id, 'owner', v_batch.sender_id),
            (v_conversation_id, v_member.member_id, 'member', v_batch.sender_id);
        end if;

        insert into public.messages(conversation_id, sender_id, message_type, body)
        values (v_conversation_id, v_batch.sender_id, 'text', v_batch.body)
        returning id into v_message_id;

        insert into public.broadcast_message_deliveries(
          broadcast_message_id, recipient_id, conversation_id, message_id, status
        )
        values (
          v_batch.id, v_member.member_id, v_conversation_id, v_message_id, 'sent'
        )
        on conflict (broadcast_message_id, recipient_id)
        do update set
          conversation_id = excluded.conversation_id,
          message_id = excluded.message_id,
          status = 'sent',
          error_message = null;

        v_sent := v_sent + 1;
      exception when others then
        v_failed := v_failed + 1;
        insert into public.broadcast_message_deliveries(
          broadcast_message_id, recipient_id, conversation_id, message_id, status, error_message
        )
        values (
          v_batch.id, v_member.member_id, v_conversation_id, v_message_id, 'failed', left(sqlerrm, 500)
        )
        on conflict (broadcast_message_id, recipient_id)
        do update set
          conversation_id = excluded.conversation_id,
          message_id = excluded.message_id,
          status = 'failed',
          error_message = excluded.error_message;
      end;
    end loop;

    update public.broadcast_messages
    set status = case
          when v_sent > 0 and v_failed = 0 then 'sent'
          when v_sent > 0 and v_failed > 0 then 'partial'
          else 'failed'
        end,
        sent_at = now(),
        updated_at = now()
    where id = v_batch.id;

    v_processed := v_processed + 1;
  end loop;

  return v_processed;
end;
$$;

revoke all on function public.process_due_broadcast_messages(integer) from public, anon, authenticated;
grant execute on function public.process_due_broadcast_messages(integer) to service_role;

-- Schedule once Vault contains project_url and service_role_key.
-- If either secret is absent, the migration leaves the worker unscheduled rather
-- than creating a cron job that fails every minute.
do $$
begin
  if exists (select 1 from vault.decrypted_secrets where name = 'project_url')
     and exists (select 1 from vault.decrypted_secrets where name = 'service_role_key') then
    perform cron.schedule(
      'smartchat-broadcast-schedules',
      '* * * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
                 || '/functions/v1/process-broadcast-schedules',
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' ||
              (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
          ),
          body := '{}'::jsonb
        );
      $job$
    );
  else
    raise notice 'Broadcast scheduler not activated: add Vault secrets project_url and service_role_key, then schedule smartchat-broadcast-schedules.';
  end if;
end;
$$;
