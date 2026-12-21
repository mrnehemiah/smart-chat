# Smart Chat E2EE — next implementation decisions

## Current delivery
The main branch now contains the local device-identity page and Settings link. This follow-up adds a local cryptographic self-test: the browser signs a fresh random challenge with the non-extractable private key and verifies it using the public key. This checks that the stored key pair is usable and paired correctly; it does not authenticate the user to the server or verify a contact.

## Protocol evaluation
- Do not adopt `@signalapp/libsignal-client` without resolving AGPL-3.0-only licensing implications and upstream's statement that use outside Signal is unsupported.
- Evaluate MLS (RFC 9420) for group sessions. Candidate TypeScript implementation `ts-mls` advertises browser support and MIT licensing, but it must pass independent review, RFC/interoperability tests, dependency audit, browser persistence tests and offline multi-device tests before production use.
- Keep 1:1 protocol selection open until its device/session semantics are reviewed. Do not invent a custom ratchet.
- LiveKit supports E2EE for audio/video media and data channels in its JS SDK. The app must securely distribute and rotate room keys; LiveKit does not store or transport them. Use the current `encryption` room option rather than deprecated `e2ee`.

## Server-side device directory proposal (not applied)
Create a reviewed migration for:
1. `user_devices`: immutable device rows keyed by (user_id, device_id), public signing/identity keys only, algorithm/version, fingerprint, created_at, last_seen_at and revoked_at.
2. `device_key_packages`: signed and one-time prekey public material, key identifiers, signatures, expiry and atomic consumption state. Never store private keys.
3. RLS: users register/read/revoke only their own devices; other users read public device/prekey material only after sharing a conversation. No anonymous access. No client update of public key material after registration. Revocation via narrowly scoped reviewed RPC.
4. Rate limits, prekey replenishment, atomic one-time-prekey consumption, device-count limits, identity-change notifications and audit events.
5. No migration or Data API exposure until RLS, grants, policies and RPC behavior are reviewed and explicitly approved.

## Non-negotiable gates
No conversation is labelled E2EE until end-to-end send/receive, attachment encryption, key rotation, offline/multi-device delivery, replay/tamper rejection, downgrade prevention and recovery pass. Legacy messages remain legacy. No silent plaintext fallback.
