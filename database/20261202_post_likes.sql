-- ==============================================================================
-- Migration: 20261202_post_likes.sql
-- Feature: FR-27 - Post Likes & Unlikes
--
-- PURPOSE:
-- 1. Creates post_likes table with a unique (user_id, post_id) constraint
--    to prevent duplicate likes under repeated or concurrent requests.
-- 2. Adds indexes on post_id and user_id for fast like lookups.
-- 3. Uses ON DELETE CASCADE so deleting a post or user cleans up likes safely.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS post_likes (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id    UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_post_likes_user_post UNIQUE (user_id, post_id)
);

CREATE INDEX IF NOT EXISTS idx_post_likes_post_id
    ON post_likes (post_id);

CREATE INDEX IF NOT EXISTS idx_post_likes_user_id
    ON post_likes (user_id);
