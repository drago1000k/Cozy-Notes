import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, Mail, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  normalizeUsername,
  validateUsernameFormat,
  claimOrUpdateUsername,
} from '../utils/usernameService';

export default function ProfileModal({
  isOpen,
  onClose,
  user,
  profile,
  onProfileUpdated,
  onSendPasswordReset,
}) {
  const [username, setUsername] = useState(profile?.username || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [resetSending, setResetSending] = useState(false);
  const [resetMessage, setResetMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  const providerIds = Array.isArray(user?.providerData)
    ? user.providerData.map((p) => p?.providerId).filter(Boolean)
    : [];
  const hasPasswordProvider = providerIds.includes('password');
  const hasGoogleProvider = providerIds.includes('google.com');
  const providerLabel =
    hasGoogleProvider && hasPasswordProvider
      ? 'Google & Email/Password'
      : hasGoogleProvider
      ? 'Google Account'
      : 'Email & Password';

  const handleSaveUsername = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSuccess('');

    const normalized = normalizeUsername(username);
    if (normalized === normalizeUsername(profile?.username || '')) {
      setSuccess('Username is already up to date.');
      return;
    }

    const formatErr = validateUsernameFormat(normalized);
    if (formatErr) {
      setError(formatErr);
      return;
    }

    setSaving(true);
    try {
      await claimOrUpdateUsername({
        user,
        newUsername: normalized,
        oldUsername: profile?.username || null,
        acceptTerms: false,
      });
      await onProfileUpdated?.();
      setSuccess('Username updated!');
    } catch (err) {
      if (err?.code === 'username-taken') {
        setError('That username is already taken.');
      } else {
        setError(err?.message || 'Could not update username. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async () => {
    if (!user?.email || resetSending || !onSendPasswordReset) return;
    setResetSending(true);
    setResetMessage('');
    setError('');
    try {
      await onSendPasswordReset(user.email);
      setResetMessage('Password reset email sent. Please check your inbox.');
    } catch {
      setError('Could not send password reset email right now. Please try again.');
    } finally {
      setResetSending(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="profile-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[105] flex items-center justify-center p-4"
          style={{
            background: 'rgba(10, 11, 20, 0.52)',
            backdropFilter: 'blur(4px)',
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-[calc(100vw-24px)] max-w-[420px] max-h-[85dvh] overflow-y-auto rounded-2xl p-5"
            style={{
              background: 'var(--color-menu-bg)',
              border: '1px solid var(--color-nav-border)',
              color: 'var(--color-nav-text)',
              boxShadow: '0 22px 52px rgba(10, 11, 20, 0.38)',
            }}
          >
            <div
              className="flex items-center justify-between gap-2 pb-3 border-b"
              style={{ borderColor: 'var(--color-pill-border)' }}
            >
              <h2
                id="profile-modal-title"
                className="m-0 font-['Patrick_Hand'] font-bold text-[24px] leading-tight"
              >
                Your Profile
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile dialog"
                className="w-8 h-8 rounded-full flex items-center justify-center border-0 cursor-pointer touch-manipulation"
                style={{
                  background: 'var(--color-pill-bg)',
                  color: 'var(--color-nav-text)',
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="py-3.5 border-b flex flex-col gap-1.5" style={{ borderColor: 'var(--color-pill-border)' }}>
              <div className="flex items-center gap-2 text-xs font-semibold font-['Nunito']">
                <Mail size={14} style={{ color: 'var(--color-nav-muted)' }} />
                <span className="truncate">{user?.email || 'No email'}</span>
              </div>
              <div className="text-xs font-['Nunito']" style={{ color: 'var(--color-nav-muted)' }}>
                Sign-in method: <strong style={{ color: 'var(--color-nav-text)' }}>{providerLabel}</strong>
              </div>
            </div>

            <form onSubmit={handleSaveUsername} className="pt-3.5 flex flex-col gap-2.5">
              <label
                htmlFor="profile-username-input"
                className="text-xs font-bold font-['Nunito']"
              >
                Username
              </label>
              <div className="relative">
                <User
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--color-nav-muted)' }}
                />
                <input
                  id="profile-username-input"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError('');
                    setSuccess('');
                  }}
                  placeholder="your_username"
                  className="w-full pl-8 pr-3 py-2 rounded-xl text-base md:text-sm font-semibold font-['Nunito'] outline-none"
                  style={{
                    background: 'var(--color-pill-bg)',
                    border: '1px solid var(--color-pill-border)',
                    color: 'var(--color-nav-text)',
                  }}
                />
              </div>
              <p className="m-0 text-xs font-['Nunito']" style={{ color: 'var(--color-nav-muted)' }}>
                3–20 chars: a-z, 0-9, _
              </p>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-xs font-semibold font-['Nunito']"
                  style={{ color: 'var(--color-danger-text)' }}
                >
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div
                  className="flex items-center gap-1.5 text-xs font-semibold font-['Nunito']"
                  style={{ color: '#047857' }}
                >
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="mt-1 py-2 px-4 rounded-xl text-xs font-bold font-['Nunito'] border-0 cursor-pointer touch-manipulation disabled:opacity-60"
                style={{ background: '#F4CB78', color: '#2B1D0E' }}
              >
                {saving ? 'Saving…' : 'Save Username'}
              </button>
            </form>

            <div className="mt-4 pt-3.5 border-t" style={{ borderColor: 'var(--color-pill-border)' }}>
              {hasPasswordProvider ? (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleResetPassword}
                    disabled={resetSending}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold font-['Nunito'] cursor-pointer touch-manipulation disabled:opacity-60"
                    style={{
                      background: 'var(--color-pill-bg)',
                      border: '1px solid var(--color-pill-border)',
                      color: 'var(--color-nav-text)',
                    }}
                  >
                    <KeyRound size={14} />
                    {resetSending ? 'Sending…' : 'Send Password Reset Email'}
                  </button>
                  {resetMessage && (
                    <p className="m-0 text-xs font-semibold font-['Nunito']" style={{ color: '#047857' }}>
                      {resetMessage}
                    </p>
                  )}
                </div>
              ) : (
                <p className="m-0 text-xs font-['Nunito'] leading-relaxed" style={{ color: 'var(--color-nav-muted)' }}>
                  You signed in with Google, so password management is handled through your Google Account.
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
