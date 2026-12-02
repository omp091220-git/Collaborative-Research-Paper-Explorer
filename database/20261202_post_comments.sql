-- ==============================================================================
-- Migration: 20261202_post_comments.sql
-- Feature: FR-28 - Social Post Comments
--
-- PURPOSE:
-- 1. Creates post_comments table separate from FR-17 paper discussion tables.
-- 2. Enforces non-empty comment content and cascading deletes on posts/users.
-- 3. Adds composite index for chronological retrieval by post.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS post_comments (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id    UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content    TEXT NOT NULL CHECK (TRIM(content) <> '' AND CHAR_LENGTH(content) <= 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_post_comments_post_created
    ON post_comments (post_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_post_comments_user_id
    ON post_comments (user_id);
