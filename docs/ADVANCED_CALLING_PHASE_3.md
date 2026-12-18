# Advanced Calling — Phase 3: Call records and invitations

This change proposes durable call sessions and per-user invitations for SmartChat's
existing `conversations` and `conversation_members` model.

## Files
- `supabase/migrations/20261218000100_advanced_calling.sql`: creates
  `call_sessions` and `call_participants`, indexes, grants, and RLS policies.

## Security model
- A caller must be an authenticated member of the conversation to create a call.
- Only conversation members can read the call and participant list.
- Only the call creator can add invitees, and each invitee must be a member of
  that same conversation.
- A participant can update their own participant row to record accept/decline/leave.
- LiveKit credentials are not stored in these tables. The existing token Edge
  Function continues to issue short-lived tokens only after membership checks.

## Review notes before production
- This migration is a proposal only. It has NOT been applied to Supabase.
- Review the RLS policies and test them with separate caller, invitee, and
  non-member accounts before applying.
- No Realtime publication changes are included yet. Realtime subscriptions
  will be wired after confirming the project's publication and client event flow.
- No secrets, Edge Functions, or production settings are changed by this PR.

## Planned client integration
After schema approval and application, the client can create a call session,
insert member invitations, subscribe to authorized participant/session changes,
and request the short-lived LiveKit token when a participant accepts.
