import {
  listPostCommentsService,
  createPostCommentService,
  deletePostCommentService,
} from "../services/postComment.service.js";

export const listPostComments = async (req, res, next) => {
  try {
    const postId = req.params.postId || req.params.id;
    const result = await listPostCommentsService(
      postId,
      req.user || null,
      req.query || {}
    );
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
};

export const createPostComment = async (req, res, next) => {
  try {
    const postId = req.params.postId || req.params.id;
    const result = await createPostCommentService(
      postId,
      req.user,
      req.body?.content
    );
    return res.status(201).json({
      message: "Comment added successfully.",
      ...result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
};

export const removePostComment = async (req, res, next) => {
  try {
    const postId = req.params.postId || req.params.id;
    const { commentId } = req.params;
    const result = await deletePostCommentService(postId, commentId, req.user);
    return res.status(200).json({
      message: "Comment deleted successfully.",
      ...result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
};
