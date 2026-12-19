# ZUNE Smart Chat — Advanced Video Call Specification & Implementation Plan

Status: Approved product decisions; implementation plan only. This document does not claim that these features are already implemented or enabled in production.

## 1. Approved decisions

| Area | Approved choice | Product behavior |
|---|---|---|
| Screen sharing | Both | Any participant may start or stop their own screen share, subject to device/browser permission and room policy. |
| Whiteboard | Yes | A collaborative, real-time whiteboard is available during audio and video calls. |
| Recording | Consent | Recording starts only after every participant currently in the room has explicitly consented. |
| Layout | Adaptive | The call UI adapts to phone, tablet, and desktop dimensions and to the current call mode. |

These decisions extend the existing ZUNE Smart Chat call-screen direction: adaptive layout, subtle glow treatment, and floating controls.

## 2. Call experience and layout

### Call states
- Incoming, ringing, connecting, connected, reconnecting, ended, and failed.
- Show participant identity, connection state, call duration, and actionable failure/retry messages.
- Keep audio-only calls supported; video, screen share, and whiteboard are optional in-room modes.
- Support one-to-one and group rooms. The same permission and consent rules apply to every participant.

### Adaptive presentation
- **Phone portrait:** dominant active video or shared screen; self-view as a movable picture-in-picture tile; compact floating control dock.
- **Phone landscape / tablet:** larger media stage with participant strip and floating controls.
- **Desktop:** flexible stage, participant rail/grid, and optional side panel for chat or whiteboard.
- Layout modes: speaker-focused when one person is speaking, grid for multiple participants, and a shared-content-focused stage while screen sharing. The adaptive engine chooses the best presentation and preserves manual pinning where space permits.
- Avoid placing controls over important shared content. Provide safe-area spacing, keyboard navigation, accessible labels, and visible focus states.

### Core controls
Microphone, camera, switch camera, speaker/audio route, share screen, whiteboard, in-call chat, participants, more/settings, and end call. Controls must expose clear active, disabled, permission-denied, and loading states.

## 3. Screen sharing — Both

- Every participant may initiate their own screen share; no permanent host-only restriction.
- Request the operating-system or browser's native capture permission at the moment the participant chooses Share screen. Never start capture silently.
- Support full-screen capture and, where the platform offers it, window/tab/app capture.
- Publish the captured display as a separate screen-share video track through the existing LiveKit room.
- Show a clear "sharing" indicator to the sharer and all participants. Include a persistent Stop sharing control.
- When a share is active, prioritize it in the stage and keep participant video visible as thumbnails where practical.
- To prevent competing stages, allow one active screen share at a time in Phase 1. Another participant can start after the current share ends; show a clear busy state rather than silently replacing it.
- Handle user cancellation, browser/OS denial, unsupported devices, app backgrounding, track-ended events, and network interruptions gracefully.
- On mobile, explain that screen capture may be restricted by OS version, browser, app wrapper, or device policy. Do not promise app/window selection where the platform only exposes full-screen capture.

## 4. Collaborative whiteboard — Yes

- Available from the in-call toolbar in one-to-one and group calls.
- Tools: pen, highlighter, eraser, color/width selection, text, shapes, undo/redo, clear-board (with confirmation), and export/save image.
- Multiple participants can draw concurrently. Each operation carries a room-scoped board ID, participant identity, operation ID, and ordering/version metadata.
- Synchronize updates in real time using LiveKit data messaging or an equivalent authenticated realtime channel. Recover from reconnect by fetching a current board snapshot and replaying only valid newer operations.
- Display participant cursors/presence where supported. Attribute actions to their authors.
- Board access follows room membership; only current participants can read or write the active board.
- Phase 1 board lifetime is the call session. Persist/export only when a participant explicitly chooses Save/Export; define retention and storage access before enabling server persistence.
- Clear-board is a shared destructive action: show confirmation and broadcast the resulting versioned clear operation to everyone.

## 5. Recording — Consent required

- Recording is off by default and can be proposed by a participant through the call controls.
- Before recording begins, show a clear consent prompt to every participant, including the requester. Explain that audio/video and any included shared content may be recorded.
- Start only when all current participants explicitly accept. A decline, timeout, or unanswered prompt means recording does not start.
- If a new participant joins while recording is active, pause/stop recording and obtain that participant's consent before resuming. Do not capture them before consent.
- If any participant withdraws consent or leaves in a way that invalidates the consent set, stop/pause recording immediately and notify the room.
- Show a persistent recording indicator and elapsed recording time to all participants. Never rely on a hidden indicator.
- Use LiveKit Egress/server-side recording, not client-side hidden capture. The backend must authorize the requester, verify the room's consent state, and create/stop the Egress job. Clients must not receive Egress credentials or privileged API secrets.
- Store recording metadata (room, requester, consent receipts, start/stop timestamps, status, storage object reference) with restrictive access policies. Only authorized participants and permitted administrators may access a recording according to the published retention policy.
- Phase 1 must not ship recording until consent persistence, stop-on-withdrawal, storage permissions, retention/deletion, and audit logging pass tests. If any check fails, recording remains unavailable.

## 6. LiveKit and application architecture

- Reuse the existing LiveKit room/session and authenticated participant identity. Do not create a parallel call system for these features.
- Keep LiveKit API key/secret and Egress credentials server-side. The authenticated backend issues short-lived room tokens with room and participant permissions.
- Use LiveKit media tracks for camera, microphone, and screen-share media; use data messages/realtime synchronization for whiteboard operations and lightweight call events.
- Add a trusted backend consent coordinator for recording. The client UI is not the authority for consent or recording state.
- Validate room membership and participant identity on every privileged server action. Scope board events and recording metadata to the exact room.
- Preserve existing incoming-call notifications, direct calls, group calls, and reconnect behavior.

## 7. Implementation plan

### Phase 0 — Discovery and baseline
1. Inspect current call screen, LiveKit client initialization, token endpoint/Edge Function, room lifecycle, and existing call permissions.
2. Confirm web/PWA/native runtime targets and the actual screen-capture support matrix.
3. Record current behavior and add regression tests for direct/group audio and video calls.
4. Document any existing recording or Egress configuration without changing production settings.

### Phase 1 — Call UI and screen sharing
1. Add adaptive call-stage states and floating toolbar controls.
2. Implement screen-share start/stop using platform capture permissions and LiveKit screen-share tracks.
3. Add active-share stage prioritization, sharer identity, stop controls, and one-share-at-a-time conflict handling.
4. Add denial, unsupported-device, cancellation, track-ended, reconnect, and network-failure states.
5. Test on supported desktop browsers and Android devices; document unsupported combinations.

### Phase 2 — Whiteboard
1. Build the in-call whiteboard surface and drawing tools.
2. Define a versioned, room-scoped event model with operation IDs and participant attribution.
3. Implement realtime fan-out, reconnect snapshot recovery, and concurrent drawing tests.
4. Add explicit export/save; keep persistence disabled until storage/RLS and retention are reviewed.

### Phase 3 — Consent-based recording
1. Design consent records and state machine: proposed → collecting consent → recording → stopped/declined/failed.
2. Implement server-authoritative consent checks and authenticated start/stop Egress operations.
3. Enforce all-participant consent, late-join pause, consent withdrawal stop, and persistent indicators.
4. Add private storage policies, audit trail, retention/deletion workflow, and access checks.
5. Keep recording feature-flagged off until all security and end-to-end tests pass.

### Phase 4 — Hardening and release
1. Run unit, integration, permission, reconnect, multi-participant, and end-to-end tests.
2. Test screen share and whiteboard under poor network conditions and on small screens.
3. Verify accessibility, localization, performance, battery/data use, and safe-area layouts.
4. Review database/RLS and backend secrets; provide migration diff and deployment plan for approval.
5. Release behind feature flags, monitor failures, then expand rollout after verification.

## 8. Acceptance criteria

- Any participant can start and stop screen sharing when the platform supports capture; no silent capture occurs.
- Other participants see who is sharing and can see the shared content with adaptive layout.
- A second participant cannot unexpectedly replace an active share.
- Whiteboard strokes and edits synchronize to all room members, survive reconnect through snapshot recovery, and cannot be read/written by non-members.
- Recording never starts unless every current participant has explicitly consented.
- Late joiners are not recorded before consenting; withdrawal stops recording promptly.
- Recording status is visible to everyone, and stored recordings are inaccessible to unauthorized users.
- Existing direct/group audio and video calling and incoming-call notifications continue working.
- Production database, storage, LiveKit project settings, and deployment changes are separately reviewed and approved before execution.

## 9. Current delivery boundary

This is the approved specification and phased implementation plan. It does not assert that screen sharing, whiteboard, or recording has been implemented, tested on devices, merged, or deployed. Implementation must be developed and verified against the repository's current call architecture before production enablement.
