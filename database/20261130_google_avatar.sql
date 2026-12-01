-- ==============================================================================
-- Google OAuth 2.0 & Profile Picture Support
-- Target: PostgreSQL 15+
-- ==============================================================================

-- 1. Add optional avatar_url column to users table for Google/SSO profile pictures
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- 2. Add optional picture_url column to sso_identities table
ALTER TABLE sso_identities ADD COLUMN IF NOT EXISTS picture_url TEXT;

-- 3. Add partial index on users(avatar_url) where present
CREATE INDEX IF NOT EXISTS idx_users_avatar_url ON users (avatar_url) WHERE avatar_url IS NOT NULL;
