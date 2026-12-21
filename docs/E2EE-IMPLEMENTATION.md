# Smart Chat E2EE implementation

Status: partial device-identity and local fingerprint-verification foundation. Do not display an "End-to-end encrypted" status until encrypted send, receive, attachment, device recovery, and key-rotation tests pass.

## Existing verified state

- Repository: `mrnehemiah/smart-chat`, default branch `main`.
- Supabase project: `smart-chat` (`sbgppsuvajxvphuuzgbh`).
- `messages.body` is currently plaintext text; media rows point to Storage paths and are rendered through signed URLs.
- `group_settings.encryption_mode` exists and defaults to `server`. The group creation UI explicitly says E2EE is not yet enabled.
- Linked Devices has a UI and calls `linked-device-pair`, but that Edge Function is not present in the currently deployed function list. The UI's current device fingerprint is a browser-generated identifier, not a cryptographic device identity.
- `livekit-token` is deployed and checks authenticated user, current conversation membership, and accepted call participation. It issues a 10-minute LiveKit token. It does not currently configure LiveKit E2EE.
- No E2EE/device-key/backup/disappearing-message schema is present in the inspected database tables.

## Security requirements

1. Use a maintained, reviewed protocol implementation; do not invent a custom ratchet or key-agreement protocol.
2. Evaluate the official `@signalapp/libsignal-client` TypeScript API and its browser/WASM compatibility, licensing (AGPL-3.0-only), supported platforms, and reproducible build requirements before adding it. The old `signalapp/libsignal-protocol-javascript` package is archived and must not be used.
3. Private identity/session keys must be generated and used on clients. The server stores public identity/prekey material and opaque ciphertext only; never store plaintext message keys or private identity keys in Supabase.
4. Bind encrypted envelopes to conversation ID, sender device ID, message ID, protocol/version, and message type as authenticated associated data. Reject tampering, replay, unknown devices, and downgrade to plaintext.
5. Preserve current server-side mode for conversations/groups that have not completed E2EE setup. Never silently downgrade an E2EE conversation.
6. Existing plaintext messages remain legacy messages. Do not rewrite or claim they are retroactively encrypted.
7. Key rotation is mandatory after a member/device removal. Removed members must not decrypt future messages.
8. Private media must be encrypted on the client before upload; filenames and MIME metadata should be minimized where feasible. Signed Storage URLs are transport/access controls, not E2EE.
9. Backups must be encrypted locally with a user-held recovery secret/passphrase (memory-hard KDF such as Argon2id where supported, with a vetted implementation). The server must never receive the recovery secret.
10. Security-code/QR verification must compare authenticated identity fingerprints, not merely display a QR code.
11. Device transfer must be authenticated and encrypted directly between the old and new device. The server may relay opaque transfer packets but must not receive unwrapped keys.
12. Disappearing messages require both client-side expiry handling and server-side retention cleanup. Clearly explain that recipients may save, screenshot, or copy content before expiry.
13. Calls must enable LiveKit's current `encryption` room option and distribute room keys over an already authenticated E2EE channel. Keep LiveKit API secrets server-side. Verify media and data-channel encryption independently; TLS/SRTP alone is not E2EE.
14. Security notifications must be generated for identity-key changes, new linked devices, device revocations, recovery events, and group membership/key epochs.

## Delivery phases

### Phase 1 — protocol and device identity
- Select and pin the protocol implementation after browser/WASM and licensing review.
- Add per-device identity, signed prekeys, one-time prekeys, device registration/revocation, public-key directory, and session-state persistence.
- Add QR/security-code verification and new-device notifications.
- Implement an authenticated pairing flow; do not treat a browser fingerprint as proof of identity.

### Phase 2 — message and media encryption
- Add versioned ciphertext envelope fields to messages.
- Encrypt/decrypt text, replies, edits, reactions metadata as appropriate, and all media client-side.
- Remove plaintext body/media paths from E2EE read paths and prevent server-side search/preview from claiming access to encrypted content.
- Add mixed-mode handling only where the user explicitly chose server-side mode; no silent fallback.

### Phase 3 — group encryption
- Select a supported group protocol and key epoch model.
- Encrypt group messages for current members and rotate keys on member/device removal, membership changes, and security recovery.
- Validate group history visibility and new-member history behavior against actual cryptographic access.

### Phase 4 — backup, transfer, disappearing messages
- Encrypted backup export/import with a user-held recovery secret and recovery warnings.
- Device-to-device encrypted transfer and recovery flow.
- Configurable disappearing-message timers, expiry indicators, and server retention cleanup.

### Phase 5 — LiveKit calls and hardening
- Enable LiveKit E2EE for audio/video tracks and data channels.
- Deliver room keys through the E2EE messaging layer; rotate keys when participants change.
- Test reconnects, late joiners, screen sharing, recording restrictions, key rotation, and multi-device behavior.

## Required test gates

- Known-answer and interoperability tests from the selected protocol implementation.
- Two independent accounts, multiple devices, offline delivery, out-of-order delivery, duplicate/replay, tampering, and identity-key-change tests.
- Device revocation and removed-member future-message denial tests.
- Encrypted media upload/download with server-side ciphertext inspection.
- Backup restore on a clean device without server access to the recovery secret.
- Disappearing-message expiry on sender and recipient devices plus server cleanup.
- LiveKit media and data-channel E2EE tests, including screen sharing and participant changes.
- Security review of RLS, Edge Functions, logs, error messages, and browser bundles; no secret keys in frontend code.

## Change-control boundary

This branch is isolated from production. No production Supabase schema, RLS, Storage, Auth, Edge Function, or deployment changes are authorized by this specification. Prepare reviewed migrations and function diffs for explicit approval before applying them to the connected production project.


## Local contact-key change warning (partial)

- The local verification page now compares a newly submitted fingerprint with existing trusted records using the user-entered contact label (case-insensitive).
- If the same label already has a different fingerprint, the new key is rejected and a warning is shown. The previous trusted record remains unchanged. A user may remove the old record only after independently confirming a legitimate key change, then repeat the out-of-band verification.
- This is a local safety guard, not authenticated contact binding: labels are user-entered, can collide or be changed, and the warning is limited to this browser profile. It is not yet connected to account IDs, contact records, chat sessions, or message sending.


## Authenticated linked-device public-key registration foundation

- A migration adds public E2EE key metadata columns to `linked_devices`. Private keys remain on clients and are never uploaded.
- The `linked-device-pair` Edge Function adds an authenticated `register_e2ee_key` action. It requires a signed-in user, verifies that the target linked device belongs to that account and is not revoked, imports the submitted SPKI key as ECDSA P-256, and computes the SHA-256 fingerprint server-side.
- The endpoint stores only the public SPKI key, algorithm, fingerprint, and update timestamp. A service-role-only database RPC performs the update atomically and refuses to silently replace a previously registered fingerprint, including concurrent registration attempts. It does not distribute keys, authenticate contacts, or encrypt messages.
- This foundation currently covers already-registered linked devices. The E2EE page now attempts registration for an already-linked device and reports the result. Primary-device registration, key-directory reads limited to shared conversations, and key-change notifications remain pending.
- Migration and Edge Function changes are prepared in this branch only. They have not been applied to production Supabase or deployed.


## Primary-device identity registration and contact key directory (prepared)

- The primary browser identity can register its public ECDSA P-256 SPKI key against the authenticated account. The private key remains non-extractable in browser IndexedDB and is never sent to Supabase.
- A dedicated e2ee_primary_device_keys table stores one primary-device public key per account. RLS is enabled and direct anon/authenticated table access is revoked. The service-role-only RPC is first-write-wins: repeating the same fingerprint is idempotent; a different fingerprint is rejected pending a verified recovery process.
- The linked-device Edge Function adds list_contact_keys. It derives eligible contacts from shared direct conversations server-side, rate-limits directory reads, and returns public identity keys for those contacts only. It includes active linked-device keys and primary-device keys; revoked linked devices are excluded.
- The E2EE page displays the directory and allows copying public keys. Directory visibility does not authenticate a key: users must compare the complete fingerprint through an independent trusted channel.
- This is a public-key directory foundation, not secure key agreement, session setup, message encryption, or automatic contact verification. Group-member directory lookup is intentionally excluded.
- Migration 20261221110000 depends on migration 20261221100000 from PR #118, which adds the linked-device public-key columns. Apply migrations in timestamp order only after both are reviewed and explicitly approved. Migration and Edge Function updates are in PR review only. No production schema migration or function deployment has been applied.


## Account- and device-bound local key verification (prepared)

- Contact-directory entries now offer a Verify key action that loads the exact public key together with its server-derived Account ID and stable Device ID into the existing fingerprint-check flow.
- A primary device is identified locally as `primary:<account-id>`; linked devices use their server-issued linked-device UUID. The user must still compare the complete fingerprint through a separate trusted channel and explicitly confirm before saving.
- Local trust records now retain Account ID and Device ID alongside the public key and fingerprint. When a different fingerprint is presented for the same account/device pair, saving is blocked and a security warning is shown. Legacy manually pasted keys without account/device binding retain the label-based warning.
- Trust remains local to this browser profile. This does not authenticate the contact's real-world identity, synchronize trust across devices, enforce trust during chat sending, or encrypt messages. No Supabase schema, RLS, Auth, Storage, Edge Function, secret, or production configuration changes are included.
