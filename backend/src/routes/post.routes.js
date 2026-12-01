import { Router } from "express";
import jwt from "jsonwebtoken";
import { authenticateToken } from "../middleware/authenticate.js";
import { getValidatedJwtSecret } from "../utils/jwt.js";
import {
  createPost,
  getPostById,
  getPublicPost,
  listPublicPosts,
  listPostsByAuthor,
  updatePost,
  deletePost,
} from "../controllers/post.controller.js";

import {
  listAccessiblePosts,
  getAccessiblePost,
  editAccessiblePost,
  listPostPermissions,
  grantPostPermission,
  revokePostPermission,
} from "../controllers/privatePost.controller.js";
import {
  getShareLink,
  resolveShareLink,
  shareToPlatform,
  getPostPreview,
} from "../controllers/postShare.controller.js";
import {
  likePost,
  unlikePost,
  getPostLikeStatus,
} from "../controllers/postLike.controller.js";
import {
  listPostComments,
  createPostComment,
  removePostComment,
} from "../controllers/postComment.controller.js";
import { validateSessionSync } from "../services/session.service.js";

const router = Router();
router.get("/workspace", authenticateToken, listAccessiblePosts);
router.get("/workspace/:id", authenticateToken, getAccessiblePost);
router.patch("/workspace/:id", authenticateToken, editAccessiblePost);
router.get("/:id/permissions", authenticateToken, listPostPermissions);
router.put("/:id/permissions", authenticateToken, grantPostPermission);
router.delete(
  "/:id/permissions/:userId",
  authenticateToken,
  revokePostPermission,
);

/**
 * Optional authentication middleware for public/hybrid endpoints.
 * Populates req.user if a valid token is supplied, but does not reject anonymous traffic.
 */
export const optionalAuthenticate = (req, res, next) => {
  let token = req.cookies?.token;

  if (!token && req.headers?.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.substring(7).trim();
  }

  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const secret = getValidatedJwtSecret();
    const decoded = jwt.verify(token, secret);
    if (
      decoded &&
      typeof decoded === "object" &&
      (decoded.id || decoded._id) &&
      validateSessionSync(token, decoded).valid
    ) {
      req.user = decoded;
      if (!req.user.id && req.user._id) req.user.id = req.user._id;
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }

  return next();
};

// --------------------------------------------------------------------------
// FR-29: Share Posts & References (must precede /:id to prevent route collision)
// --------------------------------------------------------------------------
router.get("/share/:token", optionalAuthenticate, resolveShareLink);
router.get("/:id/preview", optionalAuthenticate, getPostPreview);
router.get("/:id/share", optionalAuthenticate, getShareLink);
router.post("/:id/share", optionalAuthenticate, getShareLink);
router.post("/:id/repost", authenticateToken, shareToPlatform);

// --------------------------------------------------------------------------
// FR-27: Post Likes & Unlikes
// --------------------------------------------------------------------------
router.get("/:postId/like", optionalAuthenticate, getPostLikeStatus);
router.post("/:postId/like", authenticateToken, likePost);
router.delete("/:postId/like", authenticateToken, unlikePost);

// --------------------------------------------------------------------------
// FR-28: Social Post Comments
// --------------------------------------------------------------------------
router.get("/:postId/comments", optionalAuthenticate, listPostComments);
router.post("/:postId/comments", authenticateToken, createPostComment);
router.delete(
  "/:postId/comments/:commentId",
  authenticateToken,
  removePostComment
);

// 1. Create Post (Protected - FR-25 enforcement)
router.post("/", authenticateToken, createPost);

// 2. Public Feed / Discovery (Open - FR-26)
router.get("/", optionalAuthenticate, listPublicPosts);

router.get("/public/:id", getPublicPost);

// 3. Posts by Author (Hybrid: author/admin sees private posts, others see public only)
router.get("/author/:authorId", optionalAuthenticate, listPostsByAuthor);

// 4. Single Post by ID (Hybrid: public viewable by all, private checked against author/admin/permissions)
router.get("/:id", optionalAuthenticate, getPostById);

// 5. Update Post (Protected - Author/Admin only)
router.patch("/:id", authenticateToken, updatePost);

// 6. Delete Post (Protected - Author/Admin only)
router.delete("/:id", authenticateToken, deletePost);

export default router;
