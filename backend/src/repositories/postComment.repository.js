import pool from "../config/database.js";

/**
 * Retrieves paginated chronological comments for a post with author metadata.
 */
export const findCommentsByPostId = async (
  postId,
  { limit = 50, offset = 0 } = {}
) => {
  const [commentsRes, countRes] = await Promise.all([
    pool.query(
      `SELECT
         c.id,
         c.post_id,
         c.user_id,
         c.content,
         c.created_at,
         c.updated_at,
         u.full_name AS author_name,
         u.role AS author_role
       FROM post_comments c
       INNER JOIN users u ON c.user_id = u.id
       WHERE c.post_id = $1
       ORDER BY c.created_at ASC
       LIMIT $2 OFFSET $3`,
      [postId, limit, offset]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS total
       FROM post_comments
       WHERE post_id = $1`,
      [postId]
    ),
  ]);

  return {
    comments: commentsRes.rows,
    total: countRes.rows[0]?.total ?? 0,
  };
};

/**
 * Inserts a new comment and atomically increments posts.comment_count.
 */
export const insertPostComment = async (postId, userId, content) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const insertRes = await client.query(
      `INSERT INTO post_comments (post_id, user_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, post_id, user_id, content, created_at, updated_at`,
      [postId, userId, content]
    );

    const comment = insertRes.rows[0];

    const countRes = await client.query(
      `UPDATE posts
       SET comment_count = comment_count + 1
       WHERE id = $1
       RETURNING comment_count`,
      [postId]
    );

    const userRes = await client.query(
      `SELECT full_name AS author_name, role AS author_role
       FROM users
       WHERE id = $1`,
      [userId]
    );

    await client.query("COMMIT");

    return {
      comment: {
        ...comment,
        author_name: userRes.rows[0]?.author_name || "Researcher",
        author_role: userRes.rows[0]?.author_role || null,
      },
      comment_count: countRes.rows[0]?.comment_count ?? 1,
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
 * Finds a single comment by ID and post ID.
 */
export const findCommentById = async (commentId, postId) => {
  const res = await pool.query(
    `SELECT id, post_id, user_id, content, created_at, updated_at
     FROM post_comments
     WHERE id = $1 AND post_id = $2
     LIMIT 1`,
    [commentId, postId]
  );
  return res.rows[0] || null;
};

/**
 * Deletes a comment and atomically decrements posts.comment_count.
 */
export const deletePostComment = async (postId, commentId) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const deleteRes = await client.query(
      `DELETE FROM post_comments
       WHERE id = $1 AND post_id = $2
       RETURNING id`,
      [commentId, postId]
    );

    let commentCount;
    if (deleteRes.rows.length > 0) {
      const countRes = await client.query(
        `UPDATE posts
         SET comment_count = GREATEST(0, comment_count - 1)
         WHERE id = $1
         RETURNING comment_count`,
        [postId]
      );
      commentCount = countRes.rows[0]?.comment_count ?? 0;
    } else {
      const countRes = await client.query(
        `SELECT comment_count FROM posts WHERE id = $1`,
        [postId]
      );
      commentCount = countRes.rows[0]?.comment_count ?? 0;
    }

    await client.query("COMMIT");
    return {
      deleted: deleteRes.rows.length > 0,
      comment_count: commentCount,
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
