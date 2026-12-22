# Smart Chat Central Messaging Platform

Smart Chat is the central customer-facing messaging and notification hub for the ZUNE ecosystem. It continues to own personal chats, groups, calls and its own settings. ZUNE system events appear in a separate **ZUNE Updates** inbox/category and must not be mixed into personal conversations.

## Sources
Marketplace, Admin, Seller Portal, Delivery, ZUNE Account and ZUNE Music publish recipient-scoped events from trusted server-side workflows.

## Required event envelope
- source_event_id: stable source identifier used for deduplication
- source_app: marketplace | admin | seller | delivery | account | music
- recipient_zune_user_id: trusted ZUNE account UUID
- event_type and category: allowlisted values
- priority: normal | important | security
- title_sw/body_sw and title_en/body_en
- action_path: relative same-origin path or approved app deep link
- occurred_at: ISO-8601 timestamp
- metadata: small, non-sensitive display metadata only

## Platform behavior
- Verify every sender server-to-server; reject unsigned, stale and malformed events.
- Require explicit verified linking of a ZUNE identity to a Smart Chat identity. Never infer identity from names or unverified contact fields.
- Deduplicate by source_app + source_event_id.
- Queue signed events for unlinked ZUNE identities without exposing them to any Smart Chat user; assign pending events only after verified linking.
- Store recipient-scoped events and expose them only to that Smart Chat user through RLS.
- Realtime updates feed the ZUNE Updates inbox; push is a separate user-controlled channel.
- Provide category/channel preferences, mark-read, unread count, safe deep links and retention controls.
- Keep personal chats, groups, E2EE work and call signaling separate from system notifications.

## Security and rollout
The Smart Chat project is separate from the shared ZUNE project. No cross-project JWT/session assumption is permitted. Server-side secrets must never be included in web assets. Schema/function changes require review and explicit deployment approval. This document does not claim production delivery is enabled.
