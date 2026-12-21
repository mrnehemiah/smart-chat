# Phase 1 — E2EE Identity & Key Verification Readiness

Date: 2026-12-21
Repository: mrnehemiah/smart-chat

## Verified baseline

- GitHub main contains the device identity UI and browser-local ECDSA P-256 identity foundation.
- Local contact-key verification stores a public key and fingerprint in IndexedDB.
- Contact trust records can be bound to Account ID and Device ID; a changed fingerprint for the same binding is blocked locally.
- Primary-device and linked-device public-key registration, plus the direct-conversation contact-key directory, are present in source history.
- These browser-local trust records are not yet enforced by chat send/receive and are not synchronized across devices.
- No secure key agreement, signed-prekey/one-time-prekey lifecycle, session establishment, or authenticated recovery protocol is implemented.
- Existing chat messages remain plaintext. Do not label conversations E2EE.

## Production deployment observations

Read-only inspection of Supabase project sbgppsuvajxvphuuzgbh on 2026-12-21 found:
- The linked-device public-key metadata and primary-device key-directory migrations were successfully applied to production in dependency order. Supabase recorded them as `20261221083219` (`add_linked_device_e2ee_public_keys`) and `20261221083224` (`add_primary_e2ee_device_keys_and_directory`).
- Production verification confirmed the primary key table exists with RLS enabled; `anon` and `authenticated` cannot select from it; only `service_role` can access it.
- Both registration RPCs are executable by `service_role` only; `anon` and `authenticated` cannot execute them.
- Edge Function `linked-device-pair` is ACTIVE at version 2 with `verify_jwt=false`. It performs its own Supabase Auth user validation for account-specific actions; public pairing start/poll/complete use short-lived proof material and rate limits.
- Production deployment is complete for this identity-directory foundation only. It does not implement encrypted chat sessions or make messages E2EE.

## Phase 1 remaining work

### P1. Protocol selection and compatibility
- Complete a documented comparison of maintained protocol implementations for browser/WASM support, license, maintenance, security review, interoperability, upgrade path, and multi-device support.
- Pin the selected implementation and version only after the review is approved.
- Do not implement a custom ratchet, key agreement, signed-prekey scheme, or one-time-prekey scheme.

### P2. Authenticated device identity lifecycle
- Keep migration history and deployed Edge Function version under regression monitoring.
- Run authenticated multi-account tests for registration, directory authorization, duplicate registration, changed-key rejection, revoked-device rejection, and cross-account attempts.
- Add safe key rotation/recovery semantics; preserve first-write-wins until a verified recovery flow exists.
- Ensure device revocation prevents future key-directory publication and future session use.
- Test primary and linked device registration, duplicate registration, changed-key rejection, revoked-device rejection, and cross-account attempts.

### P3. Protocol key material
- Implement protocol-defined identity keys, signed prekeys, and one-time prekeys using the selected library.
- Store private material only on clients; server stores public prekey material only.
- Add authenticated prekey publication, retrieval, consumption, replenishment, expiry, and rate limits.
- Ensure one-time prekeys cannot be consumed more than once.

### P4. Contact verification and security events
- Bind verified fingerprints to authenticated account/device records.
- Notify users about new devices, identity-key changes, revocation, and recovery events.
- Ensure key changes require a deliberate re-verification process.
- Do not treat a display name, username, or browser fingerprint as proof of identity.

### P5. Secure persistence and recovery design
- Persist protocol session state securely on each device.
- Define a recovery flow that does not send private identity/session keys or recovery secrets to the server.
- Document irrecoverable-loss cases honestly; do not silently regenerate identity keys and pretend trust was preserved.
- Test browser storage loss, device replacement, revoked device, and interrupted recovery.

## Acceptance gates

Phase 1 is complete only when all of these pass:
1. Protocol/library decision and pinned browser build are reviewed.
2. Two independent accounts can establish authenticated sessions using the selected protocol.
3. Signed-prekey signature validation and one-time-prekey single-use behavior pass.
4. Key-directory access is limited to authorized conversation contacts and active devices.
5. Device revocation and identity-key changes invalidate or safely rotate affected sessions.
6. Recovery is authenticated, end-to-end protected, and never exposes private keys to Supabase.
7. Security notifications are delivered for new devices, key changes, revocations, and recovery.
8. Browser, multi-account, multi-device, replay, tampering, and negative authorization tests pass.
9. Production migrations and Edge Function deployment are separately reviewed and explicitly approved.

## Change-control

This document and branch are a readiness audit only. No Supabase schema, RLS, Auth, Storage, secrets, Edge Functions, or production configuration have been changed. Do not deploy production changes without a separate reviewed plan and explicit approval.
