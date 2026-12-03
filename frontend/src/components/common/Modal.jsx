import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// Number of currently open modals; body scroll is locked while this is > 0 and
// restored to its *original* value only when the last modal closes.
let openModalCount = 0;
let previousBodyOverflow = '';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Accessible, viewport-safe modal dialog.
 *
 * - Never taller than the viewport (uses dvh so mobile browser chrome is respected);
 *   header and footer stay visible and only the body scrolls.
 * - Escape closes, focus is trapped inside, and focus returns to the opener.
 * - Background scroll is locked while open (safe with nested/stacked modals).
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-xl',
  footer,
}) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const opener = document.activeElement;

    if (openModalCount === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    openModalCount += 1;

    const dialog = dialogRef.current;
    // Move focus into the dialog (prefer the first control, fall back to the dialog itself).
    const focusables = dialog ? dialog.querySelectorAll(FOCUSABLE_SELECTOR) : [];
    if (focusables.length > 0) {
      focusables[0].focus();
    } else if (dialog) {
      dialog.focus();
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key !== 'Tab' || !dialog) return;

      const items = Array.from(dialog.querySelectorAll(FOCUSABLE_SELECTOR));
      if (items.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
        opener.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const hasHeader = Boolean(title || description);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-md transition-opacity animate-fadeIn"
        onClick={() => onCloseRef.current?.()}
        aria-hidden="true"
      />

      {/* Dialog surface: capped to the viewport, laid out as header / scrolling body / footer */}
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`relative flex flex-col w-full ${maxWidth} max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] bg-theme-card rounded-2xl shadow-2xl shadow-black/60 border border-theme-strong z-10 overflow-hidden transform transition-all animate-scaleUp text-theme-main outline-none`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
      >
        {/* Header */}
        {hasHeader && (
          <div className="flex items-start justify-between p-4 sm:p-6 border-b border-theme-subtle shrink-0">
            <div className="pr-4 min-w-0">
              {title && (
                <h3 id={titleId} className="text-lg font-bold text-theme-main tracking-tight leading-6 break-words">
                  {title}
                </h3>
              )}
              {description && (
                <p id={descriptionId} className="text-xs sm:text-sm text-theme-secondary mt-1 font-normal leading-relaxed">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onCloseRef.current?.()}
              className="text-theme-muted hover:text-theme-main p-2 -m-1 rounded-xl hover:bg-white/10 transition cursor-pointer shrink-0"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Body: the only scrolling region */}
        <div className="p-4 sm:p-6 flex-1 min-h-0 overflow-y-auto overscroll-contain">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="p-3 sm:px-6 sm:py-4 bg-theme-secondary border-t border-theme-subtle flex flex-wrap items-center justify-end gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
