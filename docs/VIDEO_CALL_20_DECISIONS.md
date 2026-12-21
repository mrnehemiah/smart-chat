# Smart Chat Video Call — Approved 20-Point Experience

Decision date: 2026-12-21
Status: Product decisions approved; implementation and validation are in progress.
Target: Existing Smart Chat LiveKit calling flow in `chat.html` and `calling.js`.

## Approved decisions

| # | Area | Choice | Required behavior |
|---:|---|:---:|---|
| 1 | Main visual style | B | Futuristic glass 3D visual language. |
| 2 | Background | C | Glass-particle atmosphere with restrained floating light particles. |
| 3 | Call controls | A | Floating circular glass 3D controls with subtle glow. |
| 4 | Self preview | A | Small floating rounded self-view with a glass border. |
| 5 | Top bar | C | Floating transparent HUD for call information. |
| 6 | Animations | C | Minimal, lightweight professional motion; respect reduced-motion settings. |
| 7 | Video layout | C | Speaker-focused stage, with smaller participant tiles. |
| 8 | Camera controls | A | Camera on/off, front/back camera switching, and preview. |
| 9 | Microphone controls | A | Mute/unmute, noise-cancellation control where supported, voice activity and mic status. |
| 10 | Audio output | A | Speaker, earpiece, Bluetooth/output-device selection and volume where supported. |
| 11 | Network quality | A | Live network HUD, connection quality, latency where measurable, and weak-network warnings. |
| 12 | Screen sharing | A | Share full screen or an available app/window/tab, with explicit permission and stop control. |
| 13 | Whiteboard | C | Collaborative tools, shapes, notes and real-time multi-participant editing. |
| 14 | Recording | C | Advanced recording, transcript/chapters/analytics, but only after explicit all-participant consent and server-side security checks. |
| 15 | In-call chat | C | Messages, reactions, images, files, links and replies without leaving the call. |
| 16 | Participant management | C | Host/co-host, waiting room, hand raise, permissions, mute-all and meeting lock. |
| 17 | Background effects | A | Blur, custom image backgrounds and virtual backgrounds, subject to device support. |
| 18 | Live reactions | C | Animated 3D emoji reactions and supported hand gestures. |
| 19 | Security and privacy | C | Enterprise-level encryption/access controls, device verification, audit trail and privacy controls. Do not claim E2EE unless the media path is actually end-to-end encrypted. |
| 20 | End screen | C | Advanced call report with transcript/recording references, network summary, participant stats and feedback. |

## Implementation constraints

- Extend the existing authenticated Supabase + LiveKit call lifecycle; do not introduce a parallel call system.
- Keep LiveKit API credentials, Egress credentials and storage credentials server-side.
- Do not start screen capture without the platform's native user permission.
- Recording must remain disabled unless every current participant explicitly consents. A decline, timeout, late join, or consent withdrawal must prevent or stop recording.
- Feature availability must be capability-detected. Do not show unsupported device controls as if they work.
- Speaker/output selection, camera switching, noise cancellation, background replacement, gesture detection, transcript generation and advanced analytics must be backed by real SDK/browser/server capabilities, not UI-only toggles.
- Preserve voice calls, direct/group video calls, incoming-call notifications, reconnect behavior, mobile safe areas, accessibility and reduced-motion preferences.
- No production Supabase schema, RLS, secrets, storage policies, Edge Function deployment, LiveKit project settings or production configuration may be changed without separate review and explicit approval.

## Read-only baseline findings (2026-12-21)

- The existing call page uses `chat.html`, `calling.js` and `call-screen.css`.
- LiveKit room lifecycle, basic microphone/camera toggles, screen sharing and a room-scoped whiteboard already exist on `main`.
- Screen sharing and whiteboard code have previously merged to `main`; multi-device end-to-end validation remains incomplete.
- The current main-branch call toolbar does not yet expose all approved controls (camera switching, audio-output selection, network HUD, in-call chat, participant management, reactions, background effects and advanced end report).
- Consent-based recording is proposed in draft PR #53. It is not merged or deployed. The PR states that storage credentials, retention scheduling and real end-to-end consent/Egress tests are still outstanding. Keep recording disabled.
- The LiveKit token Edge Function source exists in the repository. Its production deployment and required secrets must be verified separately; source presence is not proof of deployment.

## Implementation progress (branch work in progress)

Implemented in this branch (code committed; runtime/device validation still pending):
- Glass-particle visual atmosphere and responsive floating network/security HUD.
- LiveKit local connection-quality event mapping to the network HUD.
- Camera device cycling through enumerated video inputs using the LiveKit active-device API.
- Audio-output device selection when the browser exposes multiple outputs and supports output routing.
- Microphone capture options request echo cancellation, noise suppression and automatic gain control; a control toggles browser noise suppression when supported.
- Microphone activity indicator driven by LiveKit active-speaker events.
- Speaker-focused remote video stage with smaller peer tiles.
- Real-time floating emoji reactions broadcast over the existing LiveKit data channel.
- Sticky notes added to the shared whiteboard operation model and drawing renderer.
- In-call chat panel reads the current conversation messages, sends text with reply references, and supports image/video/audio/file attachments through the existing `chat-media` bucket with signed playback URLs. It also supports a heart reaction through the existing `message_reactions` table.
- Participant roster lists the connected LiveKit participants and synchronizes hand-raise state through the existing data channel. Host/co-host permissions, waiting room and moderator actions remain unimplemented.
- Post-call summary shows call duration, unique participant count, last observed network quality and whether recording was enabled. Transcript and full recording analytics are not available yet.
- Cache-busting versions updated for the call CSS and calling module so clients fetch the new code.

CI validation: PASS on GitHub Actions run `50768327812` for the participant roster and post-call summary implementation. The E2EE lab build and repository `Validate files` step passed, including `node --input-type=module --check < calling.js`. This validates the syntax/build checks only; it is not a live device or production deployment test.

Not yet implemented/verified:
- Advanced participant/host moderation and waiting room.
- In-call rich chat and reactions.
- Collaborative whiteboard upgrades (existing shared whiteboard is present, but sticky notes and full multi-user conflict handling need work).
- Virtual background blur/image replacement.
- Recording and end-of-call report; recording remains disabled.
- End-to-end encryption and device verification claims; do not present these as active until the media encryption path and identity checks are implemented and audited.
- Real device/network tests, accessibility review, and mobile browser compatibility checks.

## Acceptance principle

A feature is complete only when its UI, real behavior, permission/error states, accessibility, and supported-device tests are verified. A product decision or a visual mockup alone is not implementation completion.
