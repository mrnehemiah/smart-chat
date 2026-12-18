# Advanced Calling — Phase 3: Call records and invitations

This change proposes durable voice/video call sessions and per-user invitations
for SmartChat's existing `conversations` and `conversation_members` model.

## Files
- `supabase/migrations/20261218150000_advanced_calling.sql`: creates
  `call_sessions` and `call_participants`, indexes, grants, RLS policies,
  and atomic RPCs for call creation, invitation response, and ending a call.
- `supabase/migrations/20261218150001_call_identity_guards.sql`: prevents
  identity/scope edits, enforces allowed state transitions, and assigns call
  timestamps on the database side.
- `supabase/functions/livekit-token/index.ts`: issues a short-lived token
  only for an authenticated participant whose invitation is accepted and
  whose call is still ringing or active.

## Security model
- A caller must be an authenticated member of the conversation to create a call.
- `start_call` creates the session and participant invitations atomically;
  the caller is recorded as accepted and other conversation members are invited.
- Only conversation members can read call sessions and participant lists.
- Participants can respond only to their own invitation through
  `respond_to_call`; valid transitions are enforced by a database trigger.
- Only the original caller can end a session through `end_call`.
- Session identity, participant identity, and timestamps cannot be rewritten
  by a client. The database assigns joined/left/start/end timestamps.
- LiveKit credentials remain server-side. Token issuance uses the session's
  stored unique room name, not a conversation-wide shared room name.

## Review and production status
- The Supabase project currently contains `call_sessions`, `call_participants`,
  and the `start_call`, `respond_to_call`, and `end_call` RPCs under a separately
  recorded migration version `20261218142008`. This was verified read-only.
- The migration files in this PR are NOT recorded as applied. Do not apply them
  blindly: first reconcile the feature-branch SQL against the live schema/RPCs
  to avoid replacing or duplicating the already deployed implementation.
- The LiveKit token Edge Function source is now merged into `main`, but it is
  NOT deployed. The Supabase project currently reports no deployed Edge Functions.
  LiveKit secrets are not configured/verified.
- Latest read-only verification confirms both `public.call_sessions` and
  `public.call_participants` are already members of the `supabase_realtime`
  publication. Realtime publication setup is therefore present in the live
  project; this PR did not apply that production change.
- RLS policies currently allow authenticated members to read call sessions and
  participants; writes are mediated by SECURITY DEFINER RPCs. Separate caller,
  invitee, and non-member tests are still required.
- No production schema, secrets, Edge Functions, or settings were changed by
  this PR work.


## Merge status
- Phase 3 backend hardening PR #8 is merged into `main` at commit
  `785d7f53cacb6e01a5dc954a8b8491709e1ee778`.
- This merge adds source/migration files to GitHub only; it does not deploy the
  Edge Function or alter the live Supabase project.


## Latest production verification
- Realtime publication membership was rechecked on 2026-12-18 and both call
  tables were present.
- Supabase project advisor checks report four authenticated-callable
  SECURITY DEFINER RPCs (including the three call lifecycle RPCs). These are
  intentional API entry points but remain security-sensitive and should be
  tested with caller, invited participant, and non-member JWTs.
- The advisor also reports an unindexed foreign key on
  `call_sessions.created_by`; add a covering index only after query-plan review.
- The LiveKit token Edge Function has not been deployed. Do not deploy until
  server-side LiveKit secrets have been configured and verified.
