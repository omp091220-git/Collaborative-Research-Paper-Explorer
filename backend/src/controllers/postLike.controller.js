import {
  likePostService,
  unlikePostService,
  getPostLikeStatusService,
} from "../services/postLike.service.js";

export const likePost = async (req, res, next) => {
  try {
    const postId = req.params.postId || req.params.id;
    const result = await likePostService(postId, req.user);
    return res.status(200).json({
      message: result.already_liked
        ? "Post already liked."
        : "Post liked successfully.",
      ...result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
};

export const unlikePost = async (req, res, next) => {
  try {
    const postId = req.params.postId || req.params.id;
    const result = await unlikePostService(postId, req.user);
    return res.status(200).json({
      message: result.already_unliked
        ? "Post was not liked."
        : "Post unliked successfully.",
      ...result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
};

export const getPostLikeStatus = async (req, res, next) => {
  try {
    const postId = req.params.postId || req.params.id;
    const result = await getPostLikeStatusService(postId, req.user || null);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
};
