-- Smart Chat security hardening: community data is authenticated-only.
-- Remove anonymous table privileges; authenticated access remains governed by RLS.
REVOKE ALL PRIVILEGES ON TABLE
  public.channel_messages,
  public.channel_permissions,
  public.community_audit_logs,
  public.community_bans,
  public.community_channels,
  public.community_groups,
  public.community_invites,
  public.community_join_requests,
  public.community_members,
  public.community_reports
FROM anon, PUBLIC;

-- TRUNCATE bypasses row-level security, so it must never be available
-- to normal client roles on these protected community tables.
REVOKE TRUNCATE ON TABLE
  public.channel_messages,
  public.channel_permissions,
  public.community_audit_logs,
  public.community_bans,
  public.community_channels,
  public.community_groups,
  public.community_invites,
  public.community_join_requests,
  public.community_members,
  public.community_reports
FROM authenticated, anon, PUBLIC;

-- These four SECURITY DEFINER RPCs enforce auth.uid() and ownership/
-- membership checks internally. Keep them callable only by signed-in users.
REVOKE ALL ON FUNCTION public.create_direct_conversation(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.end_call(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_to_call(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.start_call(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_direct_conversation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.end_call(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_call(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_call(uuid, text) TO authenticated;
