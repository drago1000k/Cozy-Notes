import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { AlertCircle, LogOut, AtSign } from 'lucide-react';
import LegalModal from './LegalModal';
import {
  normalizeUsername,
  validateUsernameFormat,
  suggestUsernameFromEmail,
  claimOrUpdateUsername,
} from '../utils/usernameService';

export default function ProfileCompletionModal({
  user,
  profile,
  onComplete,
  onSignOut,
}) {
  const needsUsername = !profile?.username || Boolean(validateUsernameFormat(profile.username));
  const needsTerms = !profile?.termsAcceptedAt;

  const [username, setUsername] = useState(() =>
    needsUsername
      ? suggestUsernameFromEmail(user?.email || '', user?.displayName || '')
      : profile?.username || ''
  );
  const [termsAccepted, setTermsAccepted] = useState(!needsTerms);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [legalDoc, setLegalDoc] = useState(null);

  if (typeof document === 'undefined') return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const normalized = normalizeUsername(username);
    if (needsUsername) {
      const formatErr = validateUsernameFormat(normalized);
      if (formatErr) {
        setError(formatErr);
        return;
      }
    }
    if (needsTerms && !termsAccepted) {
      setError('Please agree to the Terms of Service and Privacy Policy to continue.');
      return;
    }

    setSubmitting(true);
    try {
      await claimOrUpdateUsername({
        user,
        newUsername: normalized,
        oldUsername: profile?.username || null,
        acceptTerms: needsTerms ? true : false,
      });
      await onComplete?.();
    } catch (err) {
      if (err?.code === 'username-taken') {
        setError('That username is already taken.');
      } else {
        setError(err?.message || 'Could not save your profile. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[110] flex items-center justify-center p-4"
        style={{
          background: 'rgba(10, 11, 20, 0.65)',
          backdropFilter: 'blur(5px)',
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="complete-profile-title"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-[calc(100vw-24px)] max-w-[420px] rounded-2xl p-[9px]"
          style={{
            background: 'linear-gradient(180deg, #8A5D41 0%, #7A5138 52%, #66402A 100%)',
            boxShadow: '0 22px 52px rgba(10, 11, 20, 0.45)',
          }}
        >
          <div className="rounded-[12px] p-5 sm:p-6" style={{ background: '#FBF6EC', color: '#2D221E' }}>
            <div className="flex items-center gap-2.5 mb-1">
              <img src="/WebIcon.png" alt="Cozy Notes logo" className="w-7 h-7 object-contain shrink-0" />
              <h2
                id="complete-profile-title"
                className="m-0 font-['Patrick_Hand'] font-bold text-[26px] leading-tight text-[#2D221E]"
              >
                Complete Your Cozy Profile
              </h2>
            </div>
            <p className="m-0 mb-4 text-xs font-semibold font-['Nunito'] text-[#6B5849] leading-relaxed">
              {needsUsername && needsTerms
                ? 'Choose a unique username and accept our terms to enter your workspace.'
                : needsUsername
                ? 'Choose a unique username to personalize your Cozy Notes workspace.'
                : 'Please review and accept our updated Terms of Service and Privacy Policy.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mb-3.5 px-3 py-2.5 rounded-xl flex items-start gap-2 text-xs font-semibold font-['Nunito'] border"
                style={{ background: '#FEF2F2', borderColor: '#FECACA', color: '#991B1B' }}
              >
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              {needsUsername && (
                <div>
                  <label
                    htmlFor="complete-username"
                    className="block text-xs font-bold font-['Nunito'] text-[#2D221E] mb-1.5"
                  >
                    Username
                  </label>
                  <div className="relative">
                    <AtSign
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5849] pointer-events-none"
                    />
                    <input
                      id="complete-username"
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="your_username"
                      autoComplete="username"
                      required
                      className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-[#D6C7B2] rounded-xl outline-none text-base sm:text-sm font-semibold font-['Nunito'] text-[#2D221E] placeholder:text-[#6B5849] focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25"
                    />
                  </div>
                  <p className="m-0 mt-1 text-xs font-['Nunito'] text-[#6B5849]">
                    3–20 chars: a-z, 0-9, _
                  </p>
                </div>
              )}

              {needsTerms && (
                <label className="flex items-start gap-2.5 text-xs font-['Nunito'] text-[#4A3B32] leading-snug cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => {
                      setTermsAccepted(e.target.checked);
                      if (error) setError('');
                    }}
                    className="mt-0.5 w-4 h-4 shrink-0 cursor-pointer accent-[#B45309]"
                  />
                  <span>
                    I agree to the{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setLegalDoc('terms');
                      }}
                      className="font-bold text-[#9A4306] hover:text-[#78350F] underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                      Terms of Service
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setLegalDoc('privacy');
                      }}
                      className="font-bold text-[#9A4306] hover:text-[#78350F] underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 w-full py-2.5 rounded-xl text-sm font-bold font-['Nunito'] text-white bg-[#B45309] hover:bg-[#92400E] border-0 cursor-pointer touch-manipulation disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting ? 'Saving…' : 'Save & Enter Workspace'}
              </button>
            </form>

            <div className="mt-4 pt-3 border-t border-[#DFD2C0] flex items-center justify-between gap-2">
              <span className="text-xs font-['Nunito'] text-[#6B5849] truncate">
                {user?.email || ''}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 text-xs font-bold font-['Nunito'] text-[#6B5849] hover:text-[#2D221E] bg-transparent border-0 p-0 cursor-pointer shrink-0 touch-manipulation"
              >
                <LogOut size={13} />
                Sign Out
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </>,
    document.body
  );
}
