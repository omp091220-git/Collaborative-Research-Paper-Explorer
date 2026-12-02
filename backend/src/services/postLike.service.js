import { getPostByIdService } from "./post.service.js";
import {
  insertPostLike,
  deletePostLike,
  findPostLikeStatus,
} from "../repositories/postLike.repository.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isValidUUID = (val) => typeof val === "string" && UUID_REGEX.test(val);

const defaultDeps = {
  getAccessiblePost: getPostByIdService,
  insertPostLike,
  deletePostLike,
  findPostLikeStatus,
};

let activeDeps = { ...defaultDeps };

export const _setLikeDepsForTesting = (overrides) => {
  activeDeps = { ...defaultDeps, ...overrides };
};

export const _resetLikeDepsForTesting = () => {
  activeDeps = { ...defaultDeps };
};

const assertValidPostId = (postId) => {
  if (!isValidUUID(postId)) {
    const err = new Error("Invalid post ID format. Must be a valid UUID.");
    err.statusCode = 400;
    throw err;
  }
};

export const likePostService = async (postId, user) => {
  assertValidPostId(postId);
  if (!user || !user.id) {
    const err = new Error("Authentication required to like a post.");
    err.statusCode = 401;
    throw err;
  }

  // Enforce post visibility and access permissions (404 / 403)
  await activeDeps.getAccessiblePost(postId, user);

  return activeDeps.insertPostLike(postId, user.id);
};

export const unlikePostService = async (postId, user) => {
  assertValidPostId(postId);
  if (!user || !user.id) {
    const err = new Error("Authentication required to unlike a post.");
    err.statusCode = 401;
    throw err;
  }

  // Enforce post visibility and access permissions (404 / 403)
  await activeDeps.getAccessiblePost(postId, user);

  return activeDeps.deletePostLike(postId, user.id);
};

export const getPostLikeStatusService = async (postId, user = null) => {
  assertValidPostId(postId);

  // Enforce post visibility and access permissions (404 / 401 / 403)
  await activeDeps.getAccessiblePost(postId, user);

  return activeDeps.findPostLikeStatus(postId, user?.id || null);
};
