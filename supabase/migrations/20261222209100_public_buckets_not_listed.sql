-- Pictures and lesson videos open by their address, and nobody can ask for the list of them
-- (security review, 2026-12-22).
--
-- question-images and node-videos are public buckets: a file is served to whoever has its address, and
-- that needs no policy. These two read policies added only one thing, letting anyone with the public
-- key list every file in the bucket. The app never lists them. The service role is not touched.
DROP POLICY IF EXISTS "question-images public read" ON storage.objects;
DROP POLICY IF EXISTS "node-videos public read" ON storage.objects;
