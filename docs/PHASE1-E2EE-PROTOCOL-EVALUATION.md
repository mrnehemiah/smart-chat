# Phase 1 — E2EE Protocol Evaluation

Date: 2026-12-21
Repository: mrnehemiah/smart-chat
Status: evaluation only; no cryptographic dependency selected or installed.

## Product constraints

Smart Chat is currently a browser-first application backed by Supabase. The protocol must:
- Run in supported browsers without sending plaintext or private identity/session keys to Supabase.
- Support independent account identities and multiple devices per account.
- Provide authenticated session establishment, forward secrecy, post-compromise recovery, replay/tamper protections, and explicit identity-change handling.
- Support direct messages first and a sound path for group messaging later.
- Keep protocol state durable and protected on each device.
- Permit self-hosted message delivery; a vendor relay must not be mandatory.
- Have a clear license, pinned versions, documented deviations, reproducible builds, and security review evidence.

## Candidate comparison

### A. OpenE2EE Signal Protocol SDK — strongest browser-first candidate to prototype

Evidence reviewed:
- Official SDK documentation says it supports browser, Expo, React Native, and Node; the browser adapter uses OPFS-backed SQLite where available and IndexedDB fallback.
- The SDK documents identity/prekey generation, PQXDH session establishment, Double Ratchet, Sesame multi-device state, sender-key groups, safety-number verification, and encrypted attachment support.
- The SDK says a self-hosted adapter is supported; the hosted relay is optional.
- The current published license is MIT OR Apache-2.0.
- The vendor explicitly says it is not affiliated with Signal Messenger and is not wire-compatible with Signal Messenger or libsignal.
- The vendor explicitly says it has not been audited by an independent firm and is not FIPS 140 validated.
- Its browser documentation warns that same-origin JavaScript can access browser-persisted records/keys; XSS or compromised application code remains a key-compromise risk.

Assessment:
- Browser compatibility and feature coverage fit the current product direction better than the other candidates reviewed.
- It is a candidate for a controlled prototype, not yet approved for production.
- Before selection, pin an exact release and inspect the exact package tarball, exported API, dependency tree, license files, security docs, protocol deviations, migration/versioning behavior, and browser compatibility on Chromium/Firefox/WebKit.
- Run an independent security review before any production claim or deployment. The project's own test claims are not a substitute for independent review.
- Do not promise interoperability with Signal Messenger.

### B. Signal's official libsignal

Evidence reviewed:
- Signal maintains libsignal and uses it in official Signal clients.
- Its README explicitly says use outside Signal is unsupported and APIs/implementations may change without notice.
- Its published library is Rust-backed and exposes Java, Swift, and TypeScript APIs; the reviewed repository does not provide a supported browser build path for this browser-first app.
- The older JavaScript implementation is archived and explicitly unmaintained.

Assessment:
- Strong provenance and broad real-world use inside Signal, but unsupported external use and browser integration make it unsuitable as the direct Smart Chat browser dependency without a separately maintained and reviewed WASM/native integration.
- Do not use the archived JavaScript package.

### C. OpenMLS

Evidence reviewed:
- OpenMLS implements IETF Messaging Layer Security (RFC 9420), intended for end-to-end group messaging.
- The project is maintained by Phoenix R&D and Cryspen.
- WebAssembly is listed as buildable but unsupported/not tested in the repository's current target matrix.

Assessment:
- Relevant for a future group-encryption architecture, but not a drop-in replacement for the one-to-one Signal-style session and device lifecycle required first.
- Revisit only if Smart Chat chooses MLS for groups and can own/test the browser WASM integration and interoperability profile.

## Provisional recommendation

Proceed to a disposable, isolated browser proof-of-concept using the OpenE2EE SDK as the first candidate. This is not a final library selection and does not authorize adding the dependency to production, migrating existing messages, or changing Supabase.

The proof-of-concept must use two independent browser profiles and two authenticated test accounts, with a self-hosted transport adapter (not the vendor-hosted relay). It must prove:
1. Device-local identity and protocol-state persistence across reloads.
2. First-contact session establishment and successful encrypted round-trip.
3. Server/relay sees ciphertext and routing metadata only.
4. Signed-prekey validation and one-time-prekey atomic single-use.
5. Repeated, reordered, replayed, malformed, and tampered envelopes fail safely.
6. Key change, device revocation, and multi-device fan-out behave as expected.
7. Chromium, Firefox, and WebKit behavior; storage-loss and interrupted-write recovery.
8. No private keys, session secrets, or plaintext enter Supabase rows, logs, analytics, or error reporting.

## Blocking risks and safeguards

- No independent third-party audit is declared by the candidate SDK. Obtain independent review before production.
- Browser E2EE cannot protect against malicious same-origin JavaScript, XSS, compromised dependencies, or a compromised unlocked endpoint. Tight CSP, dependency pinning, SRI/build controls where applicable, and XSS prevention are release blockers.
- SDK protocol profile differs from Signal Messenger and libsignal. Smart Chat must not claim Signal Messenger interoperability.
- Browser key storage is not equivalent to hardware-backed mobile keystore protection. Document the threat model and recovery limits.
- Supabase must remain an untrusted ciphertext relay/storage layer for E2EE payloads. All key-directory/prekey operations require authenticated authorization, atomic consumption, rate limits, and audit logging without secrets.
- Existing `messages.body` records are plaintext. Do not silently mix plaintext and encrypted conversations or label old messages encrypted.
- No package version is pinned in the application by this evaluation.

## Decision gates before dependency adoption

- [ ] Exact release and package integrity verified.
- [ ] MIT OR Apache-2.0 notices reviewed and preserved.
- [ ] Full protocol deviations and threat model reviewed.
- [ ] Disposable browser POC passes all tests above.
- [ ] Self-hosted Supabase adapter design reviewed without production writes.
- [ ] Independent cryptographic/security review obtained or explicitly documented as a release-blocking residual risk.
- [ ] Explicit production change plan approved separately before any Supabase migrations/functions/policies are changed.

## Primary references

- OpenE2EE SDK: https://github.com/open-e2ee/signal-protocol-js
- OpenE2EE browser setup: https://docs.open-e2ee.dev/start/browser
- OpenE2EE security and protocol policy: https://docs.open-e2ee.dev/reference/security-policy
- OpenE2EE licensing: https://docs.open-e2ee.dev/licensing
- Signal libsignal: https://github.com/signalapp/libsignal
- Archived Signal JavaScript implementation: https://github.com/signalapp/libsignal-protocol-javascript
- OpenMLS: https://github.com/openmls/openmls
- MLS RFC 9420: https://www.rfc-editor.org/rfc/rfc9420

## Change control

This document is a technical evaluation only. No SDK dependency was installed. No production database, RLS, Auth, Storage, Edge Function, secret, or deployment configuration was changed.
