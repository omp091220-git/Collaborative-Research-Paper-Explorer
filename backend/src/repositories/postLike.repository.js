import pool from "../config/database.js";

/**
 * Atomically likes a post for a user inside a transaction.
 * Relies on UNIQUE (user_id, post_id) so concurrent or repeated requests
 * never create duplicate like records or double-increment like_count.
 */
export const insertPostLike = async (postId, userId) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const insertRes = await client.query(
      `INSERT INTO post_likes (post_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, post_id) DO NOTHING
       RETURNING id`,
      [postId, userId]
    );

    let likeCount;
    const inserted = insertRes.rows.length > 0;

    if (inserted) {
      const updateRes = await client.query(
        `UPDATE posts
         SET like_count = like_count + 1
         WHERE id = $1
         RETURNING like_count`,
        [postId]
      );
      likeCount = updateRes.rows[0]?.like_count ?? 0;
    } else {
      const countRes = await client.query(
        `SELECT like_count FROM posts WHERE id = $1`,
        [postId]
      );
      likeCount = countRes.rows[0]?.like_count ?? 0;
    }

    await client.query("COMMIT");
    return {
      post_id: postId,
      like_count: likeCount,
      liked: true,
      already_liked: !inserted,
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback error
    }
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Atomically unlikes a post for the owning user inside a transaction.
 * Scoped strictly to (post_id, user_id) so a user can never remove another user's like.
 * Uses GREATEST(0, like_count - 1) so counts can never become negative.
 */
export const deletePostLike = async (postId, userId) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const deleteRes = await client.query(
      `DELETE FROM post_likes
       WHERE post_id = $1 AND user_id = $2
       RETURNING id`,
      [postId, userId]
    );

    let likeCount;
    const deleted = deleteRes.rows.length > 0;

    if (deleted) {
      const updateRes = await client.query(
        `UPDATE posts
         SET like_count = GREATEST(0, like_count - 1)
         WHERE id = $1
         RETURNING like_count`,
        [postId]
      );
      likeCount = updateRes.rows[0]?.like_count ?? 0;
    } else {
      const countRes = await client.query(
        `SELECT like_count FROM posts WHERE id = $1`,
        [postId]
      );
      likeCount = countRes.rows[0]?.like_count ?? 0;
    }

    await client.query("COMMIT");
    return {
      post_id: postId,
      like_count: likeCount,
      liked: false,
      already_unliked: !deleted,
    };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback error
    }
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Returns the current like count and whether viewerUserId has liked the post.
 */
export const findPostLikeStatus = async (postId, viewerUserId = null) => {
  const countRes = await pool.query(
    `SELECT like_count FROM posts WHERE id = $1`,
    [postId]
  );
  const likeCount = countRes.rows[0]?.like_count ?? 0;

  if (!viewerUserId) {
    return {
      post_id: postId,
      like_count: likeCount,
      liked: false,
    };
  }

  const likeRes = await pool.query(
    `SELECT 1 FROM post_likes WHERE post_id = $1 AND user_id = $2 LIMIT 1`,
    [postId, viewerUserId]
  );

  return {
    post_id: postId,
    like_count: likeCount,
    liked: likeRes.rows.length > 0,
  };
};
