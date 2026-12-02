import { getPostByIdService } from "./post.service.js";
import {
  findCommentsByPostId,
  insertPostComment,
  findCommentById,
  deletePostComment,
} from "../repositories/postComment.repository.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isValidUUID = (val) =>
  typeof val === "string" && UUID_REGEX.test(val);

const MAX_COMMENT_LENGTH = 2000;

const defaultDeps = {
  getAccessiblePost: getPostByIdService,
  findCommentsByPostId,
  insertPostComment,
  findCommentById,
  deletePostComment,
};

let activeDeps = { ...defaultDeps };

export const _setCommentDepsForTesting = (overrides) => {
  activeDeps = { ...defaultDeps, ...overrides };
};

export const _resetCommentDepsForTesting = () => {
  activeDeps = { ...defaultDeps };
};

const assertValidUUID = (id, label = "ID") => {
  if (!isValidUUID(id)) {
    const err = new Error(`Invalid ${label} format. Must be a valid UUID.`);
    err.statusCode = 400;
    throw err;
  }
};

const validateCommentContent = (content) => {
  if (typeof content !== "string" || !content.trim()) {
    const err = new Error("Comment content is required and cannot be empty.");
    err.statusCode = 400;
    throw err;
  }
  const trimmed = content.trim();
  if (trimmed.length > MAX_COMMENT_LENGTH) {
    const err = new Error(
      `Comment content cannot exceed ${MAX_COMMENT_LENGTH} characters.`
    );
    err.statusCode = 400;
    throw err;
  }
  return trimmed;
};

/**
 * Lists comments for an accessible post.
 * Enforces post visibility & permissions via getPostByIdService.
 */
export const listPostCommentsService = async (
  postId,
  viewerUser = null,
  query = {}
) => {
  assertValidUUID(postId, "post ID");

  await activeDeps.getAccessiblePost(postId, viewerUser);

  const parsedLimit = parseInt(query.limit ?? 50, 10);
  const parsedOffset = parseInt(query.offset ?? 0, 10);
  const limit = Number.isFinite(parsedLimit)
    ? Math.min(Math.max(parsedLimit, 1), 100)
    : 50;
  const offset = Number.isFinite(parsedOffset) ? Math.max(parsedOffset, 0) : 0;

  const { comments, total } = await activeDeps.findCommentsByPostId(postId, {
    limit,
    offset,
  });

  return {
    post_id: postId,
    comments,
    total,
    limit,
    offset,
  };
};

/**
 * Creates a comment on an accessible post for an authenticated user.
 */
export const createPostCommentService = async (postId, user, rawContent) => {
  assertValidUUID(postId, "post ID");
  if (!user || !user.id) {
    const err = new Error("Authentication required to comment on a post.");
    err.statusCode = 401;
    throw err;
  }

  const content = validateCommentContent(rawContent);

  // Enforce post visibility & permissions (404 / 403)
  await activeDeps.getAccessiblePost(postId, user);

  return activeDeps.insertPostComment(postId, user.id, content);
};

/**
 * Deletes a comment if the requester is the comment author, post author, or SYSTEM_ADMIN.
 */
export const deletePostCommentService = async (postId, commentId, user) => {
  assertValidUUID(postId, "post ID");
  assertValidUUID(commentId, "comment ID");

  if (!user || !user.id) {
    const err = new Error("Authentication required to delete a comment.");
    err.statusCode = 401;
    throw err;
  }

  const post = await activeDeps.getAccessiblePost(postId, user);
  const comment = await activeDeps.findCommentById(commentId, postId);

  if (!comment) {
    const err = new Error("Comment not found.");
    err.statusCode = 404;
    throw err;
  }

  const isCommentAuthor = comment.user_id === user.id;
  const isPostAuthor = post?.author_id === user.id;
  const isAdmin =
    user.role === "SYSTEM_ADMIN" || user.role === "SYSTEM ADMIN";

  if (!isCommentAuthor && !isPostAuthor && !isAdmin) {
    const err = new Error(
      "Forbidden. You do not have permission to delete this comment."
    );
    err.statusCode = 403;
    throw err;
  }

  const result = await activeDeps.deletePostComment(postId, commentId);
  return {
    post_id: postId,
    comment_id: commentId,
    ...result,
  };
};
