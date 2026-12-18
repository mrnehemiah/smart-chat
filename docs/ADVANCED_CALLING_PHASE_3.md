# Advanced Calling — Phase 3: Call records and invitations

This change proposes durable voice/video call sessions and per-user invitations
for SmartChat's existing `conversations` and `conversation_members` model.

## Files
- `supabase/migrations/20261218000100_advanced_calling.sql`: creates
  `call_sessions` and `call_participants`, indexes, grants, RLS policies,
  and atomic RPCs for call creation, invitation response, and ending a call.
- `supabase/migrations/20261218000101_call_identity_guards.sql`: prevents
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
- These migration files are committed to the GitHub feature branch only.
  They have NOT been applied to Supabase.
- The token Edge Function source is in the feature branch only. It has NOT
  been deployed. LiveKit secrets are not configured.
- RLS/RPC behavior still requires separate caller, invitee, and non-member
  tests before production application.
- Realtime publication/subscriptions and the browser LiveKit call UI are not
  included in this phase yet. They must be completed after schema approval
  and a read-only check of the project's Realtime publication.
- No production schema, secrets, Edge Functions, or settings were changed.
