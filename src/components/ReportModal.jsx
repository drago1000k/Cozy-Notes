import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MessageSquare, Bug, Send, CheckCircle2, AlertCircle } from 'lucide-react';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const COOLDOWN_SECONDS = 30;
const MIN_MESSAGE_LEN = 10;
const MAX_MESSAGE_LEN = 2000;
const MAX_TITLE_LEN = 120;

export default function ReportModal({ isOpen, onClose, currentUser, currentMood, username = '' }) {
  const defaultEmail = currentUser?.email || '';

  const [type, setType] = useState('feedback');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [replyEmail, setReplyEmail] = useState(defaultEmail);
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [honeypot, setHoneypot] = useState('');

  const [status, setStatus] = useState('idle'); // 'idle' | 'submitting' | 'success'
  const [errorMsg, setErrorMsg] = useState('');
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [shakeFooter, setShakeFooter] = useState(false);

  const backdropDownRef = useRef(false);
  const cooldownTimerRef = useRef(null);
  const shakeTimerRef = useRef(null);

  // Sync contact email when modal opens fresh
  const prevOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setStatus('idle');
      setErrorMsg('');
      setHoneypot('');
      setReplyEmail((prev) => (prev ? prev : currentUser?.email || ''));
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, currentUser?.email]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) clearInterval(cooldownTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const isDirty =
    status !== 'success' &&
    (title.trim().length > 0 ||
      message.trim().length > 0 ||
      replyEmail.trim() !== defaultEmail.trim());

  const resetFormFields = useCallback(() => {
    setTitle('');
    setMessage('');
    setErrorMsg('');
    setHoneypot('');
    setStatus('idle');
    setReplyEmail(currentUser?.email || '');
  }, [currentUser?.email]);

  const handleClose = useCallback(() => {
    if (status === 'success') {
      resetFormFields();
    }
    setErrorMsg('');
    onClose();
  }, [status, resetFormFields, onClose]);

  // Escape key closes modal intentionally
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  const triggerGentleShake = () => {
    setShakeFooter(true);
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = setTimeout(() => setShakeFooter(false), 380);
  };

  const handleBackdropPointerDown = (e) => {
    backdropDownRef.current = e.target === e.currentTarget;
  };

  const handleBackdropPointerUp = (e) => {
    const startedOnBackdrop = backdropDownRef.current;
    backdropDownRef.current = false;
    if (!startedOnBackdrop || e.target !== e.currentTarget) return;
    if (isDirty) {
      triggerGentleShake();
      return;
    }
    handleClose();
  };

  const startCooldown = () => {
    setCooldownLeft(COOLDOWN_SECONDS);
    if (cooldownTimerRef.current) clearInterval(cooldownTimerRef.current);
    cooldownTimerRef.current = setInterval(() => {
      setCooldownLeft((prev) => {
        if (prev <= 1) {
          clearInterval(cooldownTimerRef.current);
          cooldownTimerRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'submitting' || cooldownLeft > 0) return;

    setErrorMsg('');
    const trimmedMessage = message.trim();
    const trimmedTitle = title.trim();
    const trimmedEmail = replyEmail.trim();

    if (trimmedMessage.length < MIN_MESSAGE_LEN) {
      setErrorMsg(`Please write at least ${MIN_MESSAGE_LEN} characters so we have enough detail.`);
      return;
    }
    if (trimmedMessage.length > MAX_MESSAGE_LEN) {
      setErrorMsg(`Details must be ${MAX_MESSAGE_LEN} characters or fewer.`);
      return;
    }
    if (trimmedEmail && !EMAIL_RE.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address or leave it blank.');
      return;
    }

    const payload = {
      type,
      title: trimmedTitle,
      message: trimmedMessage,
      replyEmail: trimmedEmail,
      username: typeof username === 'string' ? username.trim() : '',
      honeypot,
    };

    if (type === 'bug' && includeDiagnostics) {
      payload.diagnostics = {
        viewport:
          typeof window !== 'undefined' ? `${window.innerWidth} x ${window.innerHeight}` : '',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        theme: currentMood || '',
        platform: typeof navigator !== 'undefined' ? navigator.platform || '' : '',
      };
    }

    setStatus('submitting');
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (!res.ok) {
        setStatus('idle');
        setErrorMsg(
          data?.error || 'Could not send your report right now. Please try again in a moment.'
        );
        return;
      }

      setStatus('success');
      setTitle('');
      setMessage('');
      setHoneypot('');
      startCooldown();
    } catch {
      setStatus('idle');
      setErrorMsg('Network error while sending. Please check your connection and try again.');
    }
  };

  if (typeof document === 'undefined') return null;

  const isDarkTheme = currentMood === 'magical';
  const accentBg = '#F4CB78';
  const accentText = '#2B1D0E';
  const activeTabStyle = { background: accentBg, color: accentText };
  const inactiveTabStyle = { background: 'transparent', color: 'var(--color-nav-muted)' };
  const inputBg = isDarkTheme ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.04)';
  const placeholderHint =
    type === 'feedback'
      ? 'Share your idea or suggestion to make Cozy Notes even better...'
      : 'What happened, and what steps can reproduce the issue?';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="report-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onPointerDown={handleBackdropPointerDown}
          onPointerUp={handleBackdropPointerUp}
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4"
          style={{
            background: 'rgba(10, 11, 20, 0.5)',
            backdropFilter: 'blur(4px)',
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
        >
          {/* Flat single-surface modal (no nested inner card boxes, no colored glow shadows) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="w-[calc(100vw-24px)] max-w-[460px] max-h-[85dvh] overflow-y-auto rounded-2xl p-5"
            style={{
              background: 'var(--color-menu-bg)',
              border: '1px solid var(--color-nav-border)',
              color: 'var(--color-nav-text)',
              boxShadow: '0 24px 60px rgba(10, 11, 20, 0.4), 0 6px 18px rgba(10, 11, 20, 0.22)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between gap-2 pb-3 border-b"
              style={{ borderColor: 'var(--color-pill-border)' }}
            >
              <h2
                id="report-modal-title"
                className="m-0 text-base font-bold font-['Nunito']"
                style={{ color: 'var(--color-nav-text)' }}
              >
                Report &amp; Feedback
              </h2>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close report dialog"
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer border-0 touch-manipulation transition-opacity hover:opacity-80"
                style={{
                  background: 'var(--color-pill-bg)',
                  color: 'var(--color-nav-text)',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {status === 'success' ? (
              <div className="py-7 px-2 text-center">
                <div
                  className="mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-3"
                  style={{ background: accentBg, color: accentText }}
                >
                  <CheckCircle2 size={24} strokeWidth={2.4} />
                </div>
                <h3
                  className="m-0 text-base font-bold font-['Nunito']"
                  style={{ color: 'var(--color-nav-text)' }}
                >
                  Thank you for writing to us!
                </h3>
                <p
                  className="mt-2 mb-5 text-sm font-['Nunito'] leading-relaxed"
                  style={{ color: 'var(--color-nav-muted)' }}
                >
                  Your {type === 'bug' ? 'bug report' : 'feedback'} has been sent. We truly
                  appreciate you helping Cozy Notes stay warm and reliable.
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-sm font-bold font-['Nunito'] cursor-pointer border-0 touch-manipulation transition-transform active:scale-95"
                  style={{
                    background: accentBg,
                    color: accentText,
                    boxShadow: '0 2px 6px rgba(10, 11, 20, 0.2)',
                  }}
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="pt-3.5" noValidate>
                {/* Honeypot (hidden from users and assistive tech) */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '-9999px',
                    width: '1px',
                    height: '1px',
                    overflow: 'hidden',
                  }}
                >
                  <label htmlFor="report-website">Website</label>
                  <input
                    id="report-website"
                    type="text"
                    name="website"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                {/* Slim 2-tab segmented switch */}
                <div
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl mb-4"
                  role="tablist"
                  aria-label="Report mode"
                  style={{
                    background: 'var(--color-pill-bg)',
                    border: '1px solid var(--color-pill-border)',
                  }}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={type === 'feedback'}
                    onClick={() => {
                      setType('feedback');
                      setErrorMsg('');
                    }}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold font-['Nunito'] cursor-pointer border-0 transition-colors touch-manipulation"
                    style={type === 'feedback' ? activeTabStyle : inactiveTabStyle}
                  >
                    <MessageSquare size={14} />
                    <span>Feedback (Góp ý)</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={type === 'bug'}
                    onClick={() => {
                      setType('bug');
                      setErrorMsg('');
                    }}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold font-['Nunito'] cursor-pointer border-0 transition-colors touch-manipulation"
                    style={type === 'bug' ? activeTabStyle : inactiveTabStyle}
                  >
                    <Bug size={14} />
                    <span>Bug Report (Báo lỗi)</span>
                  </button>
                </div>

                {/* Optional Summary / Title */}
                <div className="mb-3.5">
                  <label
                    htmlFor="report-title"
                    className="block text-xs font-bold font-['Nunito'] mb-1.5"
                    style={{ color: 'var(--color-nav-text)' }}
                  >
                    Summary <span style={{ color: 'var(--color-nav-muted)' }}>(optional)</span>
                  </label>
                  <input
                    id="report-title"
                    type="text"
                    maxLength={MAX_TITLE_LEN}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      type === 'feedback'
                        ? 'e.g., Add keyboard shortcut hint'
                        : 'e.g., Reminder chime did not play'
                    }
                    className="w-full px-3 py-2 rounded-xl text-base md:text-sm font-['Nunito'] outline-none transition-colors"
                    style={{
                      background: inputBg,
                      color: 'var(--color-nav-text)',
                      border: '1px solid var(--color-pill-border)',
                    }}
                  />
                </div>

                {/* Required Details */}
                <div className="mb-3.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="report-message"
                      className="text-xs font-bold font-['Nunito']"
                      style={{ color: 'var(--color-nav-text)' }}
                    >
                      Details <span style={{ color: 'var(--color-danger-text)' }}>*</span>
                    </label>
                    <span
                      className="text-xs font-semibold font-['Nunito'] tabular-nums"
                      style={{
                        color:
                          message.length > MAX_MESSAGE_LEN
                            ? 'var(--color-danger-text)'
                            : 'var(--color-nav-muted)',
                      }}
                    >
                      {message.length}/{MAX_MESSAGE_LEN}
                    </span>
                  </div>
                  <textarea
                    id="report-message"
                    rows={4}
                    maxLength={MAX_MESSAGE_LEN}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder={placeholderHint}
                    required
                    className="w-full px-3 py-2 rounded-xl text-base md:text-sm font-['Nunito'] leading-relaxed resize-y outline-none transition-colors"
                    style={{
                      background: inputBg,
                      color: 'var(--color-nav-text)',
                      border: '1px solid var(--color-pill-border)',
                    }}
                  />
                </div>

                {/* Optional Contact Email */}
                <div className="mb-3.5">
                  <label
                    htmlFor="report-email"
                    className="block text-xs font-bold font-['Nunito'] mb-1.5"
                    style={{ color: 'var(--color-nav-text)' }}
                  >
                    Contact email <span style={{ color: 'var(--color-nav-muted)' }}>(optional)</span>
                  </label>
                  <input
                    id="report-email"
                    type="email"
                    value={replyEmail}
                    onChange={(e) => {
                      setReplyEmail(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 rounded-xl text-base md:text-sm font-['Nunito'] outline-none transition-colors"
                    style={{
                      background: inputBg,
                      color: 'var(--color-nav-text)',
                      border: '1px solid var(--color-pill-border)',
                    }}
                  />
                </div>

                {/* Bug Report diagnostics opt-in */}
                {type === 'bug' && (
                  <label
                    className="flex items-start gap-2.5 mb-3.5 cursor-pointer select-none text-xs font-['Nunito'] leading-snug"
                    style={{ color: 'var(--color-nav-muted)' }}
                  >
                    <input
                      type="checkbox"
                      checked={includeDiagnostics}
                      onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                      className="mt-0.5 w-4 h-4 cursor-pointer shrink-0 accent-[#B45309]"
                    />
                    <span>Include basic device info (browser, screen size, active theme)</span>
                  </label>
                )}

                {/* Inline Error */}
                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 mb-3.5 text-xs font-semibold font-['Nunito'] leading-snug"
                    style={{ color: 'var(--color-danger-text)' }}
                  >
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Footer */}
                <motion.div
                  animate={shakeFooter ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                  transition={{ duration: 0.35 }}
                  className="flex items-center justify-end gap-2 pt-3.5 border-t"
                  style={{ borderColor: 'var(--color-pill-border)' }}
                >
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold font-['Nunito'] cursor-pointer border-0 touch-manipulation transition-opacity hover:opacity-80"
                    style={{
                      background: 'var(--color-pill-bg)',
                      color: 'var(--color-nav-text)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={status === 'submitting' || cooldownLeft > 0}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold font-['Nunito'] cursor-pointer border-0 touch-manipulation transition-transform active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
                    style={{
                      background: accentBg,
                      color: accentText,
                      boxShadow: '0 2px 6px rgba(10, 11, 20, 0.2)',
                    }}
                  >
                    <Send size={13} />
                    <span>
                      {status === 'submitting'
                        ? 'Sending…'
                        : cooldownLeft > 0
                        ? `Wait ${cooldownLeft}s`
                        : type === 'bug'
                        ? 'Send Bug Report'
                        : 'Send Feedback'}
                    </span>
                  </button>
                </motion.div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
