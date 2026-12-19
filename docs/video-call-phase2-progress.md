# ZUNE Smart Chat — Phase 2 Whiteboard Progress

Status: implementation branch created; review and end-to-end validation pending.

## Delivered in this branch

- Added an in-call Whiteboard control for active voice and video calls.
- Added an adaptive canvas panel with pen, highlighter, eraser, color, stroke width, undo, redo, shared clear confirmation, and PNG export.
- Added room-scoped LiveKit reliable data messages with operation IDs and author attribution.
- Added snapshot exchange when a participant joins and after LiveKit reconnect.
- Added packet chunking so larger stroke/snapshot payloads are split into smaller reliable messages.
- Whiteboard state is held in memory for the current call only. Export is an explicit local PNG download.

## Security and persistence boundary

- Whiteboard messages are scoped to the current conversation ID and filtered by the sender's authenticated user ID.
- The existing LiveKit room token remains the authorization boundary; no new Supabase tables, policies, RPCs, storage buckets, or secrets were introduced.
- There is no server-side whiteboard history or durable save. A user-exported PNG is saved locally on their device.
- Recording remains out of scope and disabled.

## Known limitations / validation still required

- LiveKit data-channel synchronization has not yet been verified in a real two-device or multi-participant call.
- Simultaneous concurrent strokes are supported as independent operations, but there is no authoritative server ordering or conflict-resolution service.
- Undo is scoped to the current user's own most recent active stroke; clear-board affects all participants after confirmation.
- Reconnect snapshot exchange is best-effort and needs real network interruption tests.
- Text and shape tools, participant cursors, and cloud persistence are not part of this Phase 2 implementation.

## Checks

- Source-level change review and repository consistency checks are pending.
- No production Supabase or LiveKit project settings were changed.
- No deployment is claimed by this branch.
