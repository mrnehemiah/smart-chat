-- Secure RSVP responses for Smart Chat conversation events.
-- Additive migration; deploy only after reviewing the production change.

create table if not exists public.chat_event_responses (
  event_id uuid not null references public.chat_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  response text not null default 'going'
    check (response in ('going', 'interested', 'not_going')),
  responded_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index if not exists chat_event_responses_user_recent_idx
  on public.chat_event_responses(user_id, responded_at desc);

alter table public.chat_event_responses enable row level security;
revoke all on table public.chat_event_responses from anon, authenticated;
grant select, insert, update, delete on table public.chat_event_responses to authenticated;

create policy "Conversation members read event responses"
on public.chat_event_responses
for select to authenticated
using (
  exists (
    select 1
    from public.chat_events e
    where e.id = event_id
      and private.is_conversation_member(e.conversation_id)
  )
);

create policy "Members manage their own event response"
on public.chat_event_responses
for all to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.chat_events e
    where e.id = event_id
      and private.is_conversation_member(e.conversation_id)
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.chat_events e
    where e.id = event_id
      and private.is_conversation_member(e.conversation_id)
  )
);
