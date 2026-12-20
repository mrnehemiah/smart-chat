-- Smart Chat: allow private chat attachments up to 500 MB.
-- Keep the bucket private; existing storage.objects RLS policies remain in force.
UPDATE storage.buckets
SET file_size_limit = 524288000,
    allowed_mime_types = NULL,
    public = FALSE
WHERE id = 'chat-media';
