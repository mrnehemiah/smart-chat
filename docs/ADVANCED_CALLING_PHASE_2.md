# SmartChat Advanced Calling — Phase 2

## Secure LiveKit token service

The Edge Function at `supabase/functions/livekit-token/index.ts` issues short-lived LiveKit participant tokens. It:

- Requires a signed-in Supabase user JWT.
- Verifies the user with Supabase Auth.
- Checks the caller's membership in `public.conversation_members` using the caller-scoped client and existing RLS.
- Uses the conversation UUID as the room namespace and the Supabase user UUID as the opaque participant identity.
- Grants room join, publish, subscribe, and data permissions for 10 minutes.
- Keeps the LiveKit API secret on the Edge Function only.
- Does not create tables, alter RLS, write call records, or deploy anything.

## Required Edge Function secrets

Configure these in the Supabase project before deploying the function:

- `LIVEKIT_URL` — LiveKit project WebSocket URL, e.g. the URL shown in LiveKit project settings.
- `LIVEKIT_API_KEY` — LiveKit server API key.
- `LIVEKIT_API_SECRET` — LiveKit server API secret. Never put this in browser code or GitHub.

The Supabase Edge Function runtime must also provide its standard `SUPABASE_URL` and `SUPABASE_ANON_KEY` environment variables.

## Deploy

After reviewing the PR and configuring the secrets in Supabase:

```sh
supabase functions deploy livekit-token
```

Keep the default JWT verification enabled. The browser must call the function with the signed-in user's access token in the `Authorization: Bearer` header and the project's publishable key in `apikey`.

## Not enabled yet

This PR only adds the secure token issuer and setup notes. Voice/video/group calls remain disabled in the UI until the function is deployed, LiveKit secrets are configured, and the client-side LiveKit room lifecycle, call invitations, notifications, controls, and call-history persistence are implemented and tested. No production Supabase resources are changed by this PR.
