# Central messaging deployment and verification checklist

## Smart Chat Supabase project
Project ref: `sbgppsuvajxvphuuzgbh`.

Required Edge Function secrets (never commit these values):
- `ZUNE_EVENT_INGEST_SECRET`: HMAC key shared with the ZUNE project Vault secret named `smart_chat_event_ingest_secret`.
- `ZUNE_SUPABASE_URL`: shared ZUNE project URL.
- `ZUNE_SUPABASE_ANON_KEY`: shared ZUNE project publishable/anon key.

Existing required Smart Chat secrets:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

## Shared ZUNE Supabase project
Project ref: `rpkogiieegqgxqbzwxwo`.

The Marketplace migration creates a Vault secret named `smart_chat_event_ingest_secret`. After an authorized operator applies that migration, retrieve the secret securely from Supabase Vault and set the exact same value as Smart Chat's `ZUNE_EVENT_INGEST_SECRET`. Do not paste it into GitHub, browser code, issues, chat, or build logs.

## Identity linking
The account-link Edge Function requires:
- A valid Smart Chat access token in the Authorization header.
- A valid ZUNE Account access token in the x-zune-authorization header.
- Both accounts to have a verified email or phone.
- Neither identity to be actively linked to another account.

This endpoint does not infer a match from names, email addresses or phone numbers. The ZUNE Account Connected Services branch adds dual-session link/status/unlink controls; both repository PRs must be merged and deployed together before public rollout. Events for unlinked users are queued and assigned after verified linking.

## Deployment order
1. Review and approve Smart Chat migration; apply it to the Smart Chat project.
2. Set the Smart Chat secrets listed above.
3. Deploy `zune-account-link` and `zune-event-ingest` with the reviewed `supabase/config.toml`.
4. Review and approve the Marketplace dispatch migration; apply it to the shared ZUNE project.
5. Set the matching HMAC secret in Smart Chat.
6. Link a test account with both verified sessions.
7. Insert one test notification in a non-production/test path and verify one Smart Chat inbox item, no duplicate, correct recipient, correct language and deep link.
8. Test an unlinked recipient, invalid signature, stale timestamp, duplicate event, revoked link, RLS isolation and preference filtering.
9. Only then enable production dispatch.

## Current limitations
- The inbox and realtime subscriber are implemented in source, but the database migration and Edge Functions are not deployed by this PR.
- The existing Smart Chat push function is not yet wired to ZUNE system-event notifications; push delivery remains a separate rollout step. In-app inbox and category preferences are the first supported channel.
- The current source dispatch listens to rows inserted into the shared `public.notifications` table. Workflows that do not create a row there need an explicit server-side event adapter before they are covered.
- Category mapping is based on notification type prefixes and must be checked against each producer's actual event types before production.
- ZUNE Account dual-session linking controls are implemented in a separate open PR and are not live until that PR and the Smart Chat PR are merged and deployed.
- No production schema, Edge Function, secret, RLS policy or deployment has been changed by this source branch.
