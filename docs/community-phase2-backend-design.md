# Smart Chat Community Phase 2 — Backend design

**Status:** proposal / draft only. Nothing in this document has been applied to Supabase production.

## Existing architecture verified

The connected Smart Chat project already has:
- `community_groups`, `community_members`, `community_channels`, join requests, invites, bans, reports, audit logs and channel messages.
- `conversations` with `type = direct | group`, `conversation_members`, and `messages`.
- Existing message media fields for image/video/audio/file/location, reply/forward pointers, edited/deleted timestamps, reactions and receipts.
- RLS enabled on the relevant existing tables.

The important gap is that a Community currently has channel chat but no relational link to a real `conversations.type='group'` conversation.

## Phase 2 scope

1. **Nested Community Groups** — add `community_conversations` to link existing group conversations to a Community and optionally a standard chat channel (not announcement, Q&A, or news channels). The first implementation limits group creation to Community owner/admin/moderator. Conversation membership stays separate: Community membership alone does not grant access to the linked group's message history.
2. **Channel media** — extend channel messages to support text/image/video/audio/file/location/system, captions, reply and forward references. Reuse the existing chat media architecture only after bucket and storage RLS review.
3. **Channel interactions** — channel message reactions and per-user delivered/read receipts.
4. **Community events** — create, update, list and delete scheduled events with moderator authorization.
5. **Realtime** — publish only the tables the client actually subscribes to after verifying the current publication and Realtime RLS behavior.

## Security model

- All new public tables must have RLS enabled.
- Community link metadata is readable only by active Community members.
- Linked group message access remains governed by existing `conversation_members` policies.
- No client-side direct writes to the Community/group link table; create via a checked RPC.
- RPC validates `auth.uid()`, Community role, group name, and channel ownership. Public execute is revoked from `PUBLIC` and `anon`; only `authenticated` receives execute.
- Events are readable by active Community members; create/update/delete is restricted to owner/admin/moderator.
- Reaction inserts require the acting user to be a Community member and the target message to be live.
- Receipt rows are scoped to the current user, while the sender can inspect receipts for their own messages; a read receipt must also have a delivery timestamp.
- Only Community owner/admin/moderator roles can create system messages, preventing members from forging moderation notices.
- Reply and forward references are constrained to messages in the same channel, preventing cross-channel references.
- Event community/creator/creation fields are immutable after insert, and `updated_at` is maintained by a database trigger.
- Do not expose service-role credentials to the browser.

## Deliberately not included yet

- Automatic adding of all Community members to every nested group (that would silently expose group message history).
- Automatic storage bucket creation or broad Storage policies.
- Changing existing Auth, existing RLS policies, or production settings.
- Invite revocation UI/RPC until existing invite security helpers are reviewed.
- Community-wide E2E encryption claims; encryption requires a separate key-management and device protocol design.

## Required test matrix before production

- Non-member cannot list Community group links, read channel messages, or create groups/events.
- Active member can see Community group metadata but cannot read a linked group's messages unless added to `conversation_members`.
- Owner/admin/moderator can create a linked group; ordinary member cannot.
- Direct conversations cannot be linked; a channel from another Community or a non-chat channel cannot be attached.
- Removed/banned users lose Community channel/event access immediately.
- Reactions cannot be inserted for deleted messages or by another user's identity.
- Users can read/update their own delivery/read receipts; message senders can inspect receipts on their own messages. A read timestamp cannot exist without a delivery timestamp.
- Ordinary members cannot forge system messages or moderation notices.
- Community channel media uses the existing private bucket; only active Community members can read objects attached to live channel messages, while upload remains own-folder only.
- Reply/forward references cannot point across channels; event ownership fields cannot be reassigned by moderators.
- Media-only message, captioned media, reply, forward, and all allowed message types pass constraints.
- Existing direct/group conversations, receipts, reactions, calls and Communities continue to work.
- Verify RLS, function grants, Storage policies, indexes, Realtime publication and Supabase advisors. The current private `chat-media` bucket has an own-folder upload policy; the new Community media read policy and sender-path trigger must be exercised with real uploads before release.

## Migration handling

The repository currently has Supabase config but no checked-in migration history directory on the feature branch. The connected database has existing migrations through `20261219034256`. Before implementation, pull/sync the existing migration history, create a new migration using `supabase migration new community_phase2_linked_groups_media_events`, then move the reviewed SQL into that generated file. Do not apply this proposal as-is.


## Validation performed

- Read-only inspection confirmed the current `conversations`, `conversation_members`, `community_groups`, `community_members`, `community_channels`, `channel_messages`, and `community_audit_logs` columns and relevant RLS policies.
- Confirmed the helper signatures `private.has_community_role(uuid,text[])` and `private.is_community_member(uuid)` match the proposal.
- Confirmed `conversations.type` accepts only `direct` / `group`, group titles are limited to 80 characters, and `conversation_members.role` permits `owner` for the creator.
- Confirmed the connected database runs PostgreSQL 17.12 and already has a private `chat-media` bucket with own-folder upload restrictions.
- Confirmed Realtime currently publishes `channel_messages` but not the proposed new Community tables; the draft adds those tables to the publication.
- Current project advisors report pre-existing warnings for disabled leaked-password protection and four existing public `SECURITY DEFINER` RPCs. These are outside this proposal and have not been changed.
- The SQL has **not** been executed or parsed by a live PostgreSQL test database. Isolated migration testing, Storage/Realtime integration tests, Supabase advisor review after applying to a test database, and client end-to-end tests remain outstanding.
