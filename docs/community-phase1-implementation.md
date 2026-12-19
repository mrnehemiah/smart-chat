# SmartChat Community Phase 1

## Supabase deployment

Target project: `sbgppsuvajxvphuuzgbh` (`smart-chat`).

Applied migrations:
- `20261219033646_smartchat_community_channels_phase1`
- `20261219033744_harden_community_rpc_permissions`
- `20261219033930_add_secure_community_invites`

## Data model

- `community_groups`: community identity, visibility and join policy.
- `community_members`: owner/admin/moderator/member membership and status.
- `community_channels`: General Chat, Announcements, Q&A, News and custom channels.
- `channel_permissions`: per-role send, pin, delete and member-management capabilities.
- `channel_messages`: channel messages, edit/delete timestamps and pin state.
- `community_join_requests`: approval-based membership requests.
- `community_reports`, `community_bans`, `community_audit_logs`: moderation and traceability.
- `community_invites`: expiring / limited-use private invitations; raw tokens are not stored.

## Security

- RLS is enabled on all ten public Community tables.
- Public communities can be discovered by signed-in users; private communities are visible only to members.
- Membership and role checks use private-schema helper functions.
- Public RPC endpoints are SECURITY INVOKER wrappers. Privileged implementation functions live in the non-exposed `private` schema, validate `auth.uid()`, and pin `search_path`.
- Private invite tokens are generated with cryptographic randomness and stored as SHA-256 digests.
- `channel_messages` is included in `supabase_realtime`.

## RPCs

- `create_smartchat_community`
- `join_smartchat_community`
- `leave_smartchat_community`
- `create_smartchat_community_channel`
- `review_smartchat_community_join_request`
- `moderate_smartchat_community_member`
- `create_smartchat_community_invite`
- `join_smartchat_community_by_invite`

## Phase 1 app flow

The Jamii page separates Communities from ordinary Groups, creates a Community with four starter channels, lists joined communities, discovers public communities, and supports direct join or approval requests. Community rooms enforce active membership, support channel messaging and realtime updates, and let owners/admins create private invite links.

The legacy `community-phase1-schema.sql` file is marked as a historical draft and must not be executed. The authoritative applied schema is recorded in the Supabase migration history above.
