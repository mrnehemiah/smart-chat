# Smart Chat E2EE browser prototype

An isolated, disposable browser experiment for evaluating the OpenE2EE Signal Protocol SDK. It is not part of Smart Chat's production chat flow.

## Requirements

- Node.js 22.12 or newer.
- A Sandbox Relay URL from the OpenE2EE developer console.
- A modern browser with IndexedDB.

## Run

```sh
cd e2ee-prototype
npm install
cp .env.example .env.local
# Set VITE_OPEN_E2EE_SIGNAL_RELAY_URL to your Sandbox Relay URL in .env.local
npm run dev
```

Open the local Vite URL and initialize both test identities. Alice is persisted in IndexedDB. Bob uses the SDK's in-memory store and is intentionally lost when the page closes. Send only synthetic, non-sensitive test content.

## What this proves

If initialization and the round trip pass, the SDK can establish a Sandbox-backed protocol session in this browser and deliver a message that Bob decrypts. The page separates the relay's send-result metadata from Bob's plaintext callback.

## What this does not prove

- Smart Chat account authentication or account-to-device binding.
- Production relay or a self-hosted Supabase adapter.
- Independent-account testing in separate browsers/devices.
- That Supabase production tables, logs, analytics, and backups contain ciphertext only.
- Browser-origin compromise resistance, XSS protection, independent cryptographic audit, or production readiness.
- Persistence for Bob, recovery, encrypted backup, or migration of existing plaintext messages.

The SDK's browser guide explicitly says the two-identity demo/Sandbox stack is evaluation-only, uses a memory-only Bob in its simplest setup, and requires a separate browser threat-model review. See the upstream guide:
https://docs.open-e2ee.dev/start/browser-two-identities

## Change control

This prototype is isolated. It does not alter production chat files, Supabase schema, RLS, Auth, Storage, Edge Functions, secrets, or deployment configuration. Do not deploy it as a production feature.
