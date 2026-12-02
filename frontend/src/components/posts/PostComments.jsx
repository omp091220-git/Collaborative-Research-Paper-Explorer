import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Send, Trash2, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import postCommentsService from '../../services/postComments.service';
import { getApiErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/formatters';

/**
 * FR-28: Reusable Social Post Comments component.
 * Separate from FR-17 paper-anchored discussions.
 */
export default function PostComments({ post }) {
  const { user, isAdmin } = useAuth();
  const { addToast } = useToast();

  const [comments, setComments] = useState([]);
  const [total, setTotal] = useState(Number(post?.comment_count) || 0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const postId = post?.id;

  const fetchComments = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await postCommentsService.list(postId);
      setComments(Array.isArray(data?.comments) ? data.comments : []);
      if (typeof data?.total === 'number') {
        setTotal(data.total);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load comments.'));
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!postId || submitting) return;

    const trimmed = content.trim();
    if (!trimmed) {
      setError('Comment cannot be empty.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await postCommentsService.create(postId, trimmed);
      if (res?.comment) {
        setComments((prev) => [...prev, res.comment]);
      } else {
        await fetchComments();
      }
      if (typeof res?.comment_count === 'number') {
        setTotal(res.comment_count);
      } else {
        setTotal((n) => n + 1);
      }
      setContent('');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to post comment.');
      setError(msg);
      addToast({
        type: 'error',
        title: 'Comment Failed',
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId) => {
    if (!postId || !commentId || deletingId) return;
    setDeletingId(commentId);
    setError(null);
    try {
      const res = await postCommentsService.remove(postId, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      if (typeof res?.comment_count === 'number') {
        setTotal(res.comment_count);
      } else {
        setTotal((n) => Math.max(0, n - 1));
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to delete comment.');
      setError(msg);
      addToast({
        type: 'error',
        title: 'Delete Failed',
        message: msg,
      });
    } finally {
      setDeletingId(null);
    }
  };

  const canDeleteComment = (c) => {
    if (!user?.id) return false;
    return (
      isAdmin ||
      c.user_id === user.id ||
      (post?.author_id && post.author_id === user.id)
    );
  };

  if (!postId) return null;

  return (
    <section
      id="comments"
      className="mt-6 rounded-2xl border border-slate-300 bg-white p-5 sm:p-6 dark:border-slate-700 dark:bg-slate-900 space-y-4"
    >
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span>Comments</span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {total}
          </span>
        </h2>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Comment Form */}
      {user ? (
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <label htmlFor="post-comment-input" className="sr-only">
            Add a comment
          </label>
          <textarea
            id="post-comment-input"
            rows={3}
            maxLength={2000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a comment on this post..."
            disabled={submitting}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {content.length}/2000
            </span>
            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Posting...' : 'Post Comment'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
          <Link to="/login" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
            Sign in
          </Link>{' '}
          to join the conversation and post a comment.
        </div>
      )}

      {/* Comments List */}
      {loading ? (
        <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading comments...
        </p>
      ) : comments.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
          No comments yet. Be the first to share your thoughts.
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {comment.author_name || 'Researcher'}
                  </span>
                  {comment.author_role && (
                    <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      {comment.author_role}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatDate(comment.created_at)}
                  </span>
                </div>

                {canDeleteComment(comment) && (
                  <button
                    type="button"
                    onClick={() => handleDelete(comment.id)}
                    disabled={deletingId === comment.id}
                    aria-label="Delete comment"
                    className="text-slate-400 hover:text-rose-600 disabled:opacity-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <p className="mt-1.5 whitespace-pre-line break-words text-sm text-slate-700 dark:text-slate-300">
                {comment.content}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
