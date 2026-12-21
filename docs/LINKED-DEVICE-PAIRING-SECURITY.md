# Secure linked-device pairing: review checklist

This branch prepares the Linked Devices backend but is not deployed to Supabase.

## Included
- `linked_devices` registry with owner-scoped records and revocation timestamps.
- `device_pairing_requests` with 60-second expiry, one-time approval and SHA-256 hashes of the code and browser-held pairing secret.
- RLS enabled; direct `anon` and `authenticated` table privileges revoked. The Edge Function uses the service role after verifying the caller's Supabase JWT.
- The secondary browser retains a random 256-bit pairing secret in sessionStorage. It is not included in the QR code. Poll and completion require both the displayed code and this browser secret.
- Device list, revoke, revoke-all and heartbeat actions are owner-scoped.

## Must pass before production deployment
1. Test Auth magic-link token generation and `verifyOtp(type: "magiclink")` in a non-production Supabase project.
2. Add atomic enforcement of the four-device maximum (the current count-then-insert flow can race).
3. Add rate limiting for pairing start and code attempts, plus scheduled deletion of expired pairing rows.
4. Add an atomic, retry-safe completion transaction so Auth/session failures cannot strand an approved request.
5. Confirm device revocation and refresh-token behavior end-to-end; current heartbeat polling may take up to 30 seconds to notice revocation.
6. Test concurrent completion, expired codes, wrong browser secret, wrong account, revoked device, and cross-account access.
7. Run a real browser pairing test on Android + desktop and verify the deployed Edge Function logs.

## Important
This is linked-device account authentication, not E2EE. It does not encrypt messages, attachments, backups, or calls. Do not label chats end-to-end encrypted until a reviewed protocol and full client-side encryption rollout are complete.
