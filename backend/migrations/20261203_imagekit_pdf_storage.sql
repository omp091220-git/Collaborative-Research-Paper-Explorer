-- Migration: Add ImageKit cloud storage columns to papers table
-- Preserves existing file_path, file_size_bytes, mime_type, and all relationships.

ALTER TABLE papers
  ADD COLUMN IF NOT EXISTS imagekit_file_id TEXT,
  ADD COLUMN IF NOT EXISTS imagekit_url TEXT,
  ADD COLUMN IF NOT EXISTS storage_provider VARCHAR(32) NOT NULL DEFAULT 'local';

CREATE INDEX IF NOT EXISTS idx_papers_imagekit_file_id
  ON papers (imagekit_file_id)
  WHERE imagekit_file_id IS NOT NULL;
