
-- ==============================================================================
-- Migration: 20261202_post_likes.sql
-- Feature: FR-27 - Post Likes & Unlikes
--
-- PURPOSE:
-- 1. Creates post_likes with a unique (user_id, post_id) constraint.
-- 2. Prevents duplicate likes.
-- 3. Adds indexes for efficient lookups.
-- 4. Cascades deletion when a post or user is deleted.
-- ==============================================================================

-- Verify prerequisite tables exist.
DO $$
BEGIN
    IF to_regclass('public.posts') IS NULL THEN
        RAISE EXCEPTION
            'Cannot apply FR-27 migration: public.posts table does not exist. Apply the posts migration first.';
    END IF;

    IF to_regclass('public.users') IS NULL THEN
        RAISE EXCEPTION
            'Cannot apply FR-27 migration: public.users table does not exist.';
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.post_likes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    post_id UUID NOT NULL
        REFERENCES public.posts(id) ON DELETE CASCADE,

    user_id UUID NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_post_likes_user_post
        UNIQUE (user_id, post_id)
);

CREATE INDEX IF NOT EXISTS idx_post_likes_post_id
    ON public.post_likes(post_id);

CREATE INDEX IF NOT EXISTS idx_post_likes_user_id
    ON public.post_likes(user_id);
