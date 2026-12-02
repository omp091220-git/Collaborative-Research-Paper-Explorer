import { useState, useEffect, useMemo } from 'react';
import { Sparkles, Check, X, RefreshCw, AlertCircle, FolderTree } from 'lucide-react';
import Button from '../common/Button';
import Badge from '../common/Badge';
import paperTagsService from '../../services/paperTags.service';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';

/**
 * FR-22: AI Suggested Tags (Existing Hierarchical Taxonomy)
 *
 * Displays temporary tag suggestions derived from the paper's title, abstract,
 * keywords, and extracted content. Suggestions are NOT saved until the user
 * explicitly clicks Accept (which delegates to FR-11 POST /api/paper-tags).
 */
export default function AiTagSuggestionsSection({
  paper,
  assignments = [],
  onRefresh,
  canAssign = false,
}) {
  const { addToast } = useToast();
  const [suggestions, setSuggestions] = useState([]);
  const [rejectedIds, setRejectedIds] = useState(() => new Set());
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [acceptingId, setAcceptingId] = useState(null);
  const [error, setError] = useState(null);
  const [source, setSource] = useState(null);

  // Reset temporary suggestions when switching papers
  useEffect(() => {
    setSuggestions([]);
    setRejectedIds(new Set());
    setHasLoaded(false);
    setError(null);
    setSource(null);
  }, [paper?.id]);

  // Exclude tags already saved on the paper and tags rejected in this session
  const assignedTagIds = useMemo(() => {
    return new Set(
      assignments
        .filter((a) => !a.annotation_id)
        .map((a) => a.tag_id)
    );
  }, [assignments]);

  const visibleSuggestions = useMemo(() => {
    const seen = new Set();
    return suggestions.filter((s) => {
      if (!s?.tag_id || seen.has(s.tag_id)) return false;
      if (assignedTagIds.has(s.tag_id)) return false;
      if (rejectedIds.has(s.tag_id)) return false;
      seen.add(s.tag_id);
      return true;
    });
  }, [suggestions, assignedTagIds, rejectedIds]);

  const handleGenerateSuggestions = async () => {
    if (!paper?.id) return;
    setLoading(true);
    setError(null);
    setRejectedIds(new Set());
    try {
      const res = await paperTagsService.suggestTagsForPaper(paper.id);
      setSuggestions(Array.isArray(res?.suggestions) ? res.suggestions : []);
      setSource(res?.source || null);
      setHasLoaded(true);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to generate AI tag suggestions.');
      setError(msg);
      setHasLoaded(true);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (suggestion) => {
    if (!paper?.id || !suggestion?.tag_id) return;
    if (assignedTagIds.has(suggestion.tag_id)) return;

    setAcceptingId(suggestion.tag_id);
    setError(null);
    try {
      await paperTagsService.createAssignment({
        paper_id: paper.id,
        tag_id: suggestion.tag_id,
        annotation_id: null,
      });

      setSuggestions((prev) => prev.filter((item) => item.tag_id !== suggestion.tag_id));
      addToast({
        type: 'success',
        title: 'Suggested Tag Accepted',
        message: `Assigned "${suggestion.name}" to paper.`,
      });
      if (onRefresh) onRefresh();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to accept suggested tag.');
      setError(msg);
      addToast({
        type: 'error',
        title: 'Assignment Failed',
        message: msg,
      });
    } finally {
      setAcceptingId(null);
    }
  };

  const handleReject = (tagId) => {
    setRejectedIds((prev) => {
      const next = new Set(prev);
      next.add(tagId);
      return next;
    });
    setSuggestions((prev) => prev.filter((item) => item.tag_id !== tagId));
  };

  if (!canAssign) {
    return null;
  }

  return (
    <div className="bg-theme-card rounded-2xl border border-theme-subtle p-5 sm:p-6 shadow-sm space-y-4 text-theme-main">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-theme-subtle">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-theme-main flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            <span>AI Suggested Tags</span>
            <Badge variant="indigo" size="xs">
              {visibleSuggestions.length}
            </Badge>
            {source && (
              <span className="text-[11px] font-medium text-theme-muted">
                ({source === 'gemini_ai' ? 'Gemini AI' : 'Semantic Match'})
              </span>
            )}
          </h3>
          <p className="text-xs text-theme-secondary mt-1">
            Temporary suggestions from existing hierarchical taxonomy tags. Accept to save or reject to dismiss.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          loading={loading}
          onClick={handleGenerateSuggestions}
          iconLeft={hasLoaded ? RefreshCw : Sparkles}
          className="self-start sm:self-auto"
        >
          {hasLoaded ? 'Refresh Suggestions' : 'Suggest Tags'}
        </Button>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Body States */}
      {loading ? (
        <div className="py-6 text-center text-xs text-theme-secondary">
          Analyzing paper title, abstract, and extracted content against existing taxonomy tags...
        </div>
      ) : !hasLoaded ? (
        <div className="py-5 text-center border border-dashed border-theme-subtle rounded-xl">
          <p className="text-xs text-theme-secondary">
            Click <strong>Suggest Tags</strong> to analyze this paper and recommend matching existing topic tags.
          </p>
        </div>
      ) : visibleSuggestions.length === 0 ? (
        <div className="py-5 text-center border border-dashed border-theme-subtle rounded-xl">
          <p className="text-xs text-theme-secondary">
            No matching unassigned taxonomy tags found for this paper.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleSuggestions.map((s) => {
            const scorePct =
              typeof s.relevance_score === 'number'
                ? Math.round(s.relevance_score * 100)
                : null;
            const isAccepting = acceptingId === s.tag_id;

            return (
              <div
                key={s.tag_id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-theme-subtle bg-theme-surface/50 hover:border-indigo-400/50 transition"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-theme-main">
                      {s.name}
                    </span>
                    {scorePct !== null && (
                      <Badge variant="indigo" size="xs">
                        {scorePct}% match
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-theme-secondary">
                    <FolderTree className="w-3.5 h-3.5 text-theme-muted shrink-0" />
                    <span className="truncate">
                      {s.parent_name ? `Category: ${s.hierarchy_path}` : `Root Category: ${s.name}`}
                    </span>
                  </div>

                  {s.description && (
                    <p className="text-xs text-theme-muted line-clamp-1">
                      {s.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="primary"
                    size="xs"
                    loading={isAccepting}
                    disabled={Boolean(acceptingId)}
                    onClick={() => handleAccept(s)}
                    iconLeft={Check}
                  >
                    Accept
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={Boolean(acceptingId)}
                    onClick={() => handleReject(s.tag_id)}
                    iconLeft={X}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
