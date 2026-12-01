import api from './api';

export const postCommentsService = {
  async list(postId, params = {}) {
    const { data } = await api.get(
      `/posts/${encodeURIComponent(postId)}/comments`,
      { params }
    );
    return data;
  },

  async create(postId, content) {
    const { data } = await api.post(
      `/posts/${encodeURIComponent(postId)}/comments`,
      { content }
    );
    return data;
  },

  async remove(postId, commentId) {
    const { data } = await api.delete(
      `/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`
    );
    return data;
  },
};

export default postCommentsService;
