import { useState, useEffect } from 'react';
import { Heart } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';

/**
 * FR-27: Reusable Like / Unlike button for accessible posts.
 * - Fetches current user's like state and authoritative count on mount.
 * - Prevents duplicate clicks while a request is in flight.
 * - Updates count and liked state strictly from backend responses.
 */
export default function LikeButton({ postId, initialLikeCount = 0, className = '' }) {
  const { addToast } = useToast();
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(Number(initialLikeCount) || 0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!postId) return;
    let active = true;

    api
      .get(`/posts/${encodeURIComponent(postId)}/like`)
      .then((res) => {
        if (!active) return;
        if (typeof res.data?.like_count === 'number') {
          setLikeCount(res.data.like_count);
        }
        if (typeof res.data?.liked === 'boolean') {
          setLiked(res.data.liked);
        }
      })
      .catch(() => {
        // Ignore background status fetch errors (e.g. guest or transient)
      });

    return () => {
      active = false;
    };
  }, [postId]);

  const handleToggleLike = async () => {
    if (!postId || submitting) return;
    setSubmitting(true);
    try {
      const res = liked
        ? await api.delete(`/posts/${encodeURIComponent(postId)}/like`)
        : await api.post(`/posts/${encodeURIComponent(postId)}/like`);

      if (typeof res.data?.like_count === 'number') {
        setLikeCount(res.data.like_count);
      }
      if (typeof res.data?.liked === 'boolean') {
        setLiked(res.data.liked);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to update like.');
      addToast({
        type: 'error',
        title: 'Like Failed',
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggleLike}
      disabled={submitting}
      aria-pressed={liked}
      aria-label={liked ? `Unlike post (${likeCount} likes)` : `Like post (${likeCount} likes)`}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
        liked
          ? 'bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700/60'
      } ${className}`}
    >
      <Heart
        className={`w-3.5 h-3.5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`}
      />
      <span>{liked ? 'Unlike' : 'Like'}</span>
      <span className="tabular-nums font-bold">({likeCount})</span>
    </button>
  );
}
