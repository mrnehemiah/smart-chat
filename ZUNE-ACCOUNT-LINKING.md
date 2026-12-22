# Secure ZUNE–Smart Chat account linking

## Smart Chat Edge Function secrets
Configure these in the Smart Chat Supabase project (project ref `sbgppsuvajxvphuuzgbh`) under Edge Functions → Secrets:

- `ZUNE_SUPABASE_URL`: `https://rpkogiieegqgxqbzwxwo.supabase.co`
- `ZUNE_SUPABASE_ANON_KEY`: the ZUNE project's publishable key (public key; never use the service-role key here).

The existing Smart Chat `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are also required. Never place a service-role key in browser code.

## Deployment order
1. Apply `supabase/migrations/20261222113000_zune_identity_link_audit.sql` to the Smart Chat project.
2. Deploy `supabase/functions/zune-account-link/index.ts` as `zune-account-link` with JWT verification enabled.
3. Confirm the ZUNE Supabase Auth settings permit the existing ZUNE Account application origin.
4. Publish the Smart Chat site changes.

## Client contract
POST `/functions/v1/zune-account-link` with the Smart Chat access token in `Authorization: Bearer ...`, the ZUNE access token in `X-Zune-Authorization: Bearer ...`, and JSON `{ "action": "status" | "link" | "unlink" }`.

Both sessions are independently verified using their own project's Auth API. A service-role key is used only inside the Edge Function. Active links are one-to-one; pending system notifications are attached on link and detached on unlink.

The endpoint currently allows the Smart Chat GitHub Pages origin only. Expand that allowlist only after confirming the production origin.
