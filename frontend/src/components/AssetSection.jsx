import { useState, useEffect, useRef, useCallback } from 'react';
import { Loader2, RefreshCw, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import AssetItem from './AssetItem';
import Button from './common/Button';

const POLL_INTERVAL_MS = 4000;
const IN_FLIGHT = new Set(['queued', 'processing', 'retrying']);

const STATUS_LABELS = {
  not_extracted: 'Not started',
  queued: 'Queued',
  processing: 'Extracting figures and tables',
  retrying: 'Retrying',
  partial: 'Partially completed',
  completed: 'Completed',
  failed: 'Failed',
};

/**
 * Shows the extraction status of a paper's figures/tables and the extracted assets.
 *
 * Statuses come from GET /papers/:id/extraction-status:
 *   not_extracted | queued | processing | retrying | partial | completed | failed
 * "Completed" is only shown when the backend reports a fully successful job.
 *
 * @param {string}  paperId
 * @param {boolean} [canManage=false] Show start/retry controls (the backend enforces
 *                                    permissions independently).
 */
export default function AssetSection({ paperId, canManage = false }) {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [job, setJob] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [error, setError] = useState(null);
  const [requesting, setRequesting] = useState(false);
  const mountedRef = useRef(true);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await api.get(`/papers/${paperId}/extraction-status`);
      if (!mountedRef.current) return;
      setStatus(res.data.status);
      setJob(res.data.job || null);
      setError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getApiErrorMessage(err, 'Failed to load extraction status'));
    } finally {
      if (mountedRef.current) setLoadingStatus(false);
    }
  }, [paperId]);

  const fetchAssets = useCallback(async () => {
    setLoadingAssets(true);
    try {
      const res = await api.get(`/papers/${paperId}/assets`);
      if (!mountedRef.current) return;
      setAssets(res.data.assets || []);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getApiErrorMessage(err, 'Failed to load assets'));
    } finally {
      if (mountedRef.current) setLoadingAssets(false);
    }
  }, [paperId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Initial load whenever the paper changes
  useEffect(() => {
    setLoadingStatus(true);
    setStatus(null);
    setJob(null);
    setAssets([]);
    fetchStatus();
  }, [paperId, fetchStatus]);

  // Poll only while a job is in flight; always clean up the timer.
  useEffect(() => {
    if (!IN_FLIGHT.has(status)) return undefined;
    const timer = setInterval(fetchStatus, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [status, fetchStatus]);

  // Load assets once there is something to show
  useEffect(() => {
    if (status === 'completed' || status === 'partial') fetchAssets();
  }, [status, fetchAssets]);

  const handleRequestExtraction = async () => {
    if (requesting) return; // prevent double submission
    setRequesting(true);
    try {
      const res = await api.post(`/papers/${paperId}/extract`);
      setStatus(res.data?.job?.status || 'queued');
      setJob(res.data?.job || null);
      setError(null);
      toast.success('Extraction started.');
    } catch (err) {
      const message = getApiErrorMessage(err, 'Could not start extraction.');
      toast.error('Extraction failed to start', message);
      setError(message);
    } finally {
      setRequesting(false);
    }
  };

  if (loadingStatus) {
    return (
      <div className="p-4 text-xs text-theme-muted flex items-center gap-2" role="status">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading extraction status...
      </div>
    );
  }

  const label = STATUS_LABELS[status] || status || 'Unknown';
  const attemptText =
    job && job.max_attempts && (status === 'processing' || status === 'retrying') && job.attempts
      ? ` (attempt ${Math.min(job.attempts + (status === 'retrying' ? 1 : 0), job.max_attempts)} of ${job.max_attempts})`
      : '';

  return (
    <section className="asset-section border-t border-theme-subtle pt-4 mt-4" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-bold text-theme-main">
          Figures &amp; Tables: <span className="text-violet-400">{label}{attemptText}</span>
        </h3>
        {canManage && (status === 'failed' || status === 'not_extracted' || status === 'partial') && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleRequestExtraction}
            loading={requesting}
            disabled={requesting}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {status === 'not_extracted' ? 'Extract figures' : 'Retry extraction'}
          </Button>
        )}
      </div>

      {error && (
        <div className="text-xs text-rose-400 mb-2" role="alert">{error}</div>
      )}

      {IN_FLIGHT.has(status) && (
        <div className="text-xs text-theme-muted flex items-center gap-2">
          <Clock className="w-3.5 h-3.5" />
          {status === 'retrying'
            ? 'A previous attempt failed. Retrying automatically...'
            : `Extraction is ${status}. This page updates automatically.`}
        </div>
      )}

      {status === 'failed' && (
        <div className="text-xs text-rose-400 flex items-start gap-2" role="alert">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <div>
            <p>Extraction failed after {job?.attempts ?? 'several'} attempt(s).</p>
            {job?.error && <p className="mt-1 text-theme-muted whitespace-pre-line break-words">{job.error}</p>}
          </div>
        </div>
      )}

      {status === 'partial' && (
        <div className="text-xs text-amber-400 flex items-start gap-2 mb-2">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <p>{job?.error || 'Some images could not be saved. Showing what was extracted.'}</p>
        </div>
      )}

      {(status === 'completed' || status === 'partial') && (
        <>
          {status === 'completed' && (
            <div className="text-xs text-emerald-400 flex items-center gap-2 mb-2">
              <CheckCircle2 className="w-3.5 h-3.5" /> Extraction complete
            </div>
          )}
          {loadingAssets ? (
            <div className="text-xs text-theme-muted">Loading assets...</div>
          ) : assets.length > 0 ? (
            <div className="asset-grid grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {assets.map((asset) => (
                <AssetItem key={asset.id} paperId={paperId} asset={asset} />
              ))}
            </div>
          ) : (
            <div className="text-xs text-theme-muted">No figures or tables were found in this paper.</div>
          )}
        </>
      )}

      {status === 'not_extracted' && !canManage && (
        <div className="text-xs text-theme-muted">Figures have not been extracted for this paper yet.</div>
      )}
    </section>
  );
}
