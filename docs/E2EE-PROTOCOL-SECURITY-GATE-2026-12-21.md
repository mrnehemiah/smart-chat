# Smart Chat E2EE — protocol security gate (2026-12-21)

## Decision

**Do not ship a new cryptographic protocol dependency or enable E2EE messaging yet.** The current browser application is a static HTML/JavaScript site using Supabase directly. A protocol library must have a verified browser build, supported storage/session semantics, reproducible pinned releases, interoperability tests, an acceptable license, and a credible security review before it can protect production conversations.

## Repository and production facts rechecked

- `chat.js` reads `messages.body` directly and writes text messages in plaintext.
- Media is uploaded to the `chat-media` Storage bucket and displayed through signed URLs. Signed URLs are access control, not end-to-end encryption.
- `e2ee.js` creates a non-extractable ECDSA P-256 signing identity in IndexedDB and performs a local sign/verify self-test. It does not establish messaging sessions, encrypt messages, publish prekeys, or authenticate another device.
- Production has `linked_devices` and `device_pairing_requests` tables. The `linked-device-pair` Edge Function is ACTIVE, but its deployed configuration currently reports `verify_jwt=false`; this needs a dedicated security review before any key-registration or E2EE trust function is added.
- Production has server-side disappearing-message settings and the `expired-media-cleanup` Edge Function. These are retention/cleanup features, not cryptographic E2EE.
- The deployed Edge Function inventory includes `expired-media-cleanup`, `livekit-token`, `match-contacts`, `process-broadcast-schedules`, and `linked-device-pair`.

## Protocol candidates reviewed

### Official Signal `libsignal`

- Implements Signal Protocol and Double Ratchet, with TypeScript bindings over Rust.
- The upstream README explicitly says use outside Signal is unsupported and APIs/bridge layers can change.
- The Node package is built around native platform binaries; this is not a drop-in browser/WASM SDK for the current static website.
- License is AGPL-3.0, requiring legal review before adoption.

**Decision:** Do not bundle into the browser app without a supported browser target, reproducible build, compatibility plan, and license approval.

### `ts-mls`

- TypeScript MLS implementation that advertises browser support and MIT licensing.
- Its own security policy says it has not undergone professional security audits and is maintained by one volunteer.
- GitHub lists multiple 2026 security advisories, including a HIGH-severity advisory concerning retained ratchet secrets and forward secrecy, plus other validation and membership-removal issues.

**Decision:** No-go for production E2EE until the exact pinned release is independently reviewed and all relevant advisories are resolved and regression-tested.

### OpenE2EE Signal Protocol TypeScript SDK

- Advertises browser support and Signal-style session/ratchet functionality.
- The repository currently has very limited public adoption (one GitHub star at the time of review).
- No independent security audit evidence was established in this review.

**Decision:** Research candidate only; do not use for production secrets or label it audited/Signal-equivalent.

### Archived `libsignal-protocol-javascript`

**Decision:** Rejected. It is archived/deprecated and must not be introduced.

## Required engineering path

1. Choose a protocol implementation with a supported browser runtime and an independently reviewable security posture.
2. Build a browser proof-of-concept in an isolated branch only: two independent accounts, two devices each, prekey registration, session establishment, offline delivery, out-of-order messages, replay/tamper rejection, device revocation, and key rotation.
3. Persist private identity/session state only on the client using a secure, versioned storage adapter. The server may store public device/prekey material and opaque ciphertext only.
4. Add versioned ciphertext envelopes and a migration strategy. Existing plaintext history must remain explicitly marked legacy; never silently downgrade an E2EE conversation.
5. Encrypt media locally before upload. Do not treat signed Storage URLs as E2EE.
6. Add group encryption with key epochs and rekey on member/device removal.
7. Add encrypted backup and device transfer using user-held recovery material.
8. Configure LiveKit E2EE only after room keys can be distributed through the authenticated E2EE channel.
9. Complete independent security review and end-to-end regression tests before enabling the feature.

## Current progress (honest status)

| Workstream | Status |
|---|---:|
| Server-side disappearing-message expiry | Implemented |
| Expired media Storage cleanup | Implemented and deployed |
| Local device signing identity self-test | Implemented (not a messaging protocol) |
| Secure linked-device pairing infrastructure | Present; requires further trust-boundary review |
| Text message encryption | 0% |
| Media encryption | 0% |
| Security-code verification | Not complete |
| Secure device key synchronization / transfer | Not complete |
| Encrypted backup | 0% |
| Security notifications for key/device changes | Not complete |
| LiveKit call E2EE | Not complete |

**Overall E2EE remains 35% as the previously communicated project estimate.** This estimate is not increased by retention cleanup or local signing-key generation. The selected feature set is not production E2EE yet.

## Production safety boundary

This document is an engineering assessment only. It does not apply a production schema migration, change RLS/grants, alter Auth, deploy or modify Edge Functions, change Storage policies, or enable E2EE for existing conversations.
