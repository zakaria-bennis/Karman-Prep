-- Undo of 20261222209100_public_buckets_not_listed.sql: puts the two read policies back.
DROP POLICY IF EXISTS "question-images public read" ON storage.objects;
CREATE POLICY "question-images public read" ON storage.objects
  FOR SELECT USING (bucket_id = 'question-images');
DROP POLICY IF EXISTS "node-videos public read" ON storage.objects;
CREATE POLICY "node-videos public read" ON storage.objects
  FOR SELECT USING (bucket_id = 'node-videos');
