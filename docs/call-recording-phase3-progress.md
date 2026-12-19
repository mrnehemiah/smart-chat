# ZUNE Smart Chat — Phase 3: Consent-Based Call Recording

Status: implementation in review branch. Feature remains disabled by default and is not deployed.

## Product behavior
- A participant can request recording during an active call.
- Every currently accepted participant receives a consent prompt; the requester must consent too.
- Recording starts only after every consent row is explicitly `accepted`. A decline closes the request.
- Consent can be withdrawn; the server requests Egress to stop.
- Recording and stop actions run through the authenticated `livekit-recording` Edge Function. The browser never receives LiveKit API credentials or S3 credentials.
- Voice calls use audio-only Egress; video calls use a composite room layout.
- A persistent red recording control/indicator is shown while recording.
- Late joiners without an accepted consent record are blocked by the LiveKit token Edge Function. Existing participants stop the active recording on a participant join/leave transition; the late caller can retry after the stop completes and must be included in a new consent request.

## Security model
- Consent records are per recording and per user.
- Start is protected by an atomic database claim so multiple clients cannot create multiple Egress jobs.
- Server-side Edge Function verifies the user's JWT and accepted call participation before privileged actions.
- LiveKit Egress uses a short-lived server-created token with the `roomRecord` grant.
- Recording objects are stored in a private `call-recordings` bucket; client upload/update/delete is not granted.
- Storage read policy requires accepted consent and call participation; admins with app_metadata role `admin` or `super_admin` may inspect the audit trail and objects.
- Metadata defaults to a 30-day retention window. An admin-only `purge-expired` action removes expired private objects and records an audit event; its scheduled trigger is not yet wired. Do not enable recording until the cleanup path and schedule are tested.

## New source files
- `supabase/migrations/20261219090000_call_recording_consent.sql`
- `supabase/functions/livekit-recording/index.ts`

## Updated source
- `supabase/functions/livekit-token/index.ts`: blocks a late joiner who lacks an accepted consent record and writes a late-join audit event.
- `calling.js`, `chat.html`, `call-screen.css`, `chat.js`, `sw.js`: adds consent UI and server-controlled recording actions.
- Client recording UI is feature-flagged OFF by default. Set `globalThis.SMARTCHAT_CONFIG.callRecordingEnabled = true` only after the migration, Edge Function, S3-compatible storage credentials, retention cleanup, and end-to-end tests are ready.

## Required Edge Function secrets
- Existing: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`.
- New recording storage configuration: `RECORDING_S3_ACCESS_KEY`, `RECORDING_S3_SECRET`, `RECORDING_S3_BUCKET`, `RECORDING_S3_REGION`, `RECORDING_S3_ENDPOINT`.
- Use Supabase Storage S3 credentials scoped to the private recordings bucket. Never expose these values to the browser or commit them to Git.

## Not yet completed / must be validated
- No production migration has been applied and no Edge Function has been deployed.
- Supabase Storage S3 credentials and LiveKit Egress availability/configuration have not been verified.
- The 30-day metadata access cutoff and admin-only expired-object purge action are implemented in source; automated scheduling of the purge still needs to be configured and tested.
- Real multi-device tests for all-consent, decline, withdrawal, late join, disconnect, Egress failure, private playback, and deletion are pending.
- Recording download/playback UI and admin recording management UI are not part of this initial implementation.
- Do not describe recording as production-ready until these items pass.

## Safety boundary
No production Supabase schema, bucket, RLS policy, secret, LiveKit project setting, or deployment was changed by this branch.
