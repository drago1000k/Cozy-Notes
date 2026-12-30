import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  Lock,
  LogIn,
  UserPlus,
  AlertCircle,
  StickyNote,
  Bell,
  Mic,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import InteractiveFoxAvatar from './InteractiveFoxAvatar';

const ADBLOCK_POPUP_MESSAGE =
  "Google Login popup was blocked by your browser's Adblock or popup blocker (e.g. Cốc Cốc Adblock). Please pause Adblock for this site, reload, and try again.";

function isPopupBlockedByAdblock(err) {
  if (typeof window !== 'undefined' && typeof window.open !== 'function') {
    return true;
  }
  const msg = String(err?.message || '').toLowerCase();
  if (msg.includes('window.open')) {
    return true;
  }
  if (err?.code === 'auth/popup-blocked') {
    return true;
  }
  return false;
}

function formatAuthError(err) {
  if (isPopupBlockedByAdblock(err)) {
    return ADBLOCK_POPUP_MESSAGE;
  }
  const code = err?.code;
  const map = {
    'auth/invalid-credential':
      'Invalid email or password. If you signed up with Google, please use Google Login below.',
    'auth/wrong-password':
      'Incorrect password. Please try again or use Google Login below.',
    'auth/user-not-found':
      'No account found with this email. Try creating one or using Google Login.',
    'auth/invalid-email':
      'Please enter a valid email address.',
    'auth/email-already-in-use':
      'This email is already registered. Try signing in instead.',
    'auth/weak-password':
      'Password is too weak. Please use at least 6 characters.',
    'auth/too-many-requests':
      'Too many failed attempts. Please wait a moment and try again.',
    'auth/network-request-failed':
      'Network error. Please check your internet connection and try again.',
    'auth/popup-closed-by-user':
      'Google sign-in was canceled. You can try again whenever you are ready.',
    'auth/cancelled-popup-request':
      'Another sign-in pop-up is already open. Please close it and try again.',
    'auth/unauthorized-domain':
      'This domain is not authorized for Google Sign-In. Please add it in Firebase Console → Authentication → Settings → Authorized domains.',
    'auth/internal-error':
      'Firebase encountered an internal sign-in error. Please try again in a moment.',
    'auth/operation-not-allowed':
      'This sign-in method is not enabled in Firebase Authentication settings.',
    'auth/operation-not-supported-in-this-environment':
      'This sign-in method is not supported in your current browser environment.',
    'auth/account-exists-with-different-credential':
      'An account already exists with this email using a different sign-in method.',
  };
  if (code && map[code]) return map[code];
  return 'Something went wrong while signing in. Please try again.';
}

const HIGHLIGHTS = [
  {
    icon: StickyNote,
    title: 'Sticky Notes & Checklists',
    desc: 'Pin tasks, format text, and tick off items right on the board.',
  },
  {
    icon: Bell,
    title: 'Gentle Reminders',
    desc: 'Schedule alerts with a soft cozy chime so nothing slips away.',
  },
  {
    icon: Mic,
    title: 'Voice Dictation & Lofi Desk',
    desc: 'Speak in VI/EN directly into notes while ambient Lofi plays.',
  },
];

export default function AuthScreen({ setMascotState }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [activeField, setActiveField] = useState('none'); // 'none' | 'email' | 'password'
  const [caretProgress, setCaretProgress] = useState(0);
  const [caretTick, setCaretTick] = useState(0);
  const passwordInputRef = useRef(null);
  const { login, register, loginWithGoogle, authError, clearAuthError } = useAuth();

  const updateCaretGaze = (inputEl) => {
    if (!inputEl) return;
    const pos = typeof inputEl.selectionStart === 'number'
      ? inputEl.selectionStart
      : (inputEl.value || '').length;
    setCaretProgress(Math.min(pos / 28, 1));
    setCaretTick((t) => t + 1);
  };

  const handleEmailFocus = (e) => {
    setActiveField('email');
    updateCaretGaze(e.target);
    setMascotState('curious');
  };

  const handlePasswordFocus = (e) => {
    setActiveField('password');
    updateCaretGaze(e.target);
    setMascotState('curious');
  };

  const handleFieldBlur = () => {
    setActiveField('none');
    setMascotState('idle');
  };

  const handleTogglePassword = () => {
    setShowPassword((prev) => !prev);
    // Keep focus on the password input so the fox transitions smoothly between cover <-> peek
    if (passwordInputRef.current && document.activeElement !== passwordInputRef.current) {
      passwordInputRef.current.focus();
      setActiveField('password');
    }
  };

  const foxMode =
    activeField === 'email'
      ? 'email'
      : activeField === 'password'
      ? showPassword
        ? 'peek'
        : 'cover'
      : 'idle';

  const displayError = error || authError;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setShowPassword(false);
    clearAuthError?.();
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(email, password);
      }
      setMascotState('wave');
    } catch (err) {
      setError(formatAuthError(err));
      setMascotState('shake');
      setTimeout(() => setMascotState('idle'), 1500);
    }
    setLoading(false);
  };

  const handleGoogle = () => {
    if (typeof window !== 'undefined' && typeof window.open !== 'function') {
      setError(ADBLOCK_POPUP_MESSAGE);
      setMascotState('shake');
      setTimeout(() => setMascotState('idle'), 1500);
      return;
    }

    // Invoke signInWithPopup synchronously as the VERY FIRST action inside the
    // click handler (zero awaits or React state updates before it).
    const popupPromise = loginWithGoogle();

    setError('');
    clearAuthError?.();
    setLoading(true);

    popupPromise
      .then(() => {
        setMascotState('wave');
        setLoading(false);
      })
      .catch((err) => {
        setError(formatAuthError(err));
        setMascotState('shake');
        setTimeout(() => setMascotState('idle'), 1500);
        setLoading(false);
      });
  };

  const toggleMode = () => {
    setIsLogin(!isLogin);
    setError('');
    setShowPassword(false);
    setActiveField('none');
    clearAuthError?.();
    setEmail('');
    setPassword('');
  };

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center px-4 pt-5 pb-48 sm:pb-56 overflow-y-auto pointer-events-auto"
      style={{
        // Subtle non-repeating ambient wall depth & vignette behind the board
        background:
          'radial-gradient(ellipse 70% 55% at 50% 28%, rgba(255, 224, 178, 0.09) 0%, rgba(255, 224, 178, 0) 68%), radial-gradient(ellipse 100% 95% at 50% 50%, rgba(10, 11, 20, 0) 52%, rgba(10, 11, 20, 0.34) 100%)',
      }}
    >
      {/* Wooden-framed Cozy Board outer shell (matches My Cozy Board aesthetic) */}
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[760px] mx-auto rounded-[20px] p-[9px] sm:p-[11px]"
        style={{
          background: 'linear-gradient(180deg, #8A5D41 0%, #7A5138 52%, #66402A 100%)',
          boxShadow:
            '0 22px 52px rgba(10, 11, 20, 0.44), 0 6px 16px rgba(10, 11, 20, 0.28), inset 0 1px 0 rgba(255, 232, 205, 0.28), inset 0 -2px 0 rgba(45, 25, 14, 0.35)',
        }}
      >
        {/* Single flat warm cream surface shared across both columns (zero nested cards) */}
        <div
          className="w-full rounded-[12px] grid grid-cols-1 md:grid-cols-[1fr_1.05fr] overflow-hidden"
          style={{
            background: '#FBF6EC',
            boxShadow: 'inset 0 1px 4px rgba(45, 34, 30, 0.14)',
          }}
        >
          {/* ── Left Column: Brand Identity & Feature Preview ── */}
          <div className="px-5 py-4 md:px-7 md:py-7 flex flex-col justify-center border-b md:border-b-0 md:border-r border-[#DFD2C0]">
            {/* Brand Header (compact horizontal on mobile, prominent on desktop) */}
            <div className="flex items-center gap-3 md:mb-3">
              <img
                src="/WebIcon.png"
                alt="Cozy Notes logo"
                className="h-9 w-9 md:h-11 md:w-11 object-contain shrink-0"
              />
              <div className="min-w-0">
                <h1 className="m-0 font-['Patrick_Hand'] font-bold text-[28px] md:text-[34px] leading-none text-[#2D221E]">
                  Cozy Notes
                </h1>
                <p className="m-0 mt-1 text-xs font-semibold font-['Nunito'] text-[#6B5849]">
                  Your calm wooden desk for daily notes.
                </p>
              </div>
            </div>

            {/* 4 subtle brand dots (matching navbar identity) */}
            <div className="hidden md:flex items-center gap-1.5 mt-1 mb-5" aria-hidden="true">
              <span className="w-2 h-2 rounded-full bg-[#F4CB78]" />
              <span className="w-2 h-2 rounded-full bg-[#F5B7B1]" />
              <span className="w-2 h-2 rounded-full bg-[#A9DFBF]" />
              <span className="w-2 h-2 rounded-full bg-[#AED6F1]" />
            </div>

            {/* 3 inline-icon feature highlights (desktop only, no boxed mini-cards) */}
            <ul className="hidden md:flex flex-col gap-3.5 m-0 p-0 list-none">
              {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
                <li key={title} className="flex items-start gap-2.5">
                  <Icon
                    size={16}
                    strokeWidth={2.2}
                    className="shrink-0 mt-0.5 text-[#9A4306]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="m-0 text-xs font-bold font-['Nunito'] text-[#2D221E] leading-snug">
                      {title}
                    </p>
                    <p className="m-0 mt-0.5 text-xs font-['Nunito'] text-[#6B5849] leading-relaxed">
                      {desc}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* ── Right Column: High-Contrast Auth Form + Interactive Fox Avatar ── */}
          <div className="px-5 py-4 md:px-7 md:py-5 flex flex-col justify-center">
            <InteractiveFoxAvatar
              mode={foxMode}
              caretProgress={caretProgress}
              caretTick={caretTick}
            />

            <AnimatePresence mode="wait">
              <motion.div
                key={isLogin ? 'login' : 'register'}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                <div className="mb-3 text-center md:text-left">
                  <h2 className="m-0 font-['Patrick_Hand'] font-bold text-[24px] md:text-[26px] leading-tight text-[#2D221E]">
                    {isLogin ? 'Welcome Back' : 'Create Account'}
                  </h2>
                  <p className="m-0 mt-0.5 text-xs font-bold font-['Nunito'] uppercase tracking-wider text-[#6B5849]">
                    Cozy Productivity Space
                  </p>
                </div>

                {displayError && (
                  <div
                    role="alert"
                    className="mb-3.5 px-3 py-2.5 rounded-xl flex items-start gap-2 text-xs font-semibold font-['Nunito'] leading-snug border"
                    style={{
                      background: '#FEF2F2',
                      borderColor: '#FECACA',
                      color: '#991B1B',
                    }}
                  >
                    <AlertCircle size={15} className="mt-0.5 shrink-0" />
                    <span>{displayError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
                  <div className="relative">
                    <Mail
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5849] pointer-events-none"
                      size={16}
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      placeholder="Email address"
                      aria-label="Email address"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        updateCaretGaze(e.target);
                      }}
                      onKeyUp={(e) => updateCaretGaze(e.target)}
                      onClick={(e) => updateCaretGaze(e.target)}
                      onSelect={(e) => updateCaretGaze(e.target)}
                      onFocus={handleEmailFocus}
                      onBlur={handleFieldBlur}
                      className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-[#D6C7B2] rounded-xl outline-none text-base sm:text-sm font-semibold font-['Nunito'] text-[#2D221E] placeholder:text-[#6B5849] placeholder:font-normal focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25 transition-colors"
                    />
                  </div>

                  <div className="relative">
                    <Lock
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5849] pointer-events-none"
                      size={16}
                      aria-hidden="true"
                    />
                    <input
                      ref={passwordInputRef}
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Password"
                      aria-label="Password"
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        updateCaretGaze(e.target);
                      }}
                      onKeyUp={(e) => updateCaretGaze(e.target)}
                      onClick={(e) => updateCaretGaze(e.target)}
                      onSelect={(e) => updateCaretGaze(e.target)}
                      onFocus={handlePasswordFocus}
                      onBlur={handleFieldBlur}
                      className="w-full pl-9 pr-11 py-2.5 bg-white border border-[#D6C7B2] rounded-xl outline-none text-base sm:text-sm font-semibold font-['Nunito'] text-[#2D221E] placeholder:text-[#6B5849] placeholder:font-normal focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25 transition-colors"
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleTogglePassword}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center bg-transparent border-0 text-[#6B5849] hover:text-[#2D221E] cursor-pointer touch-manipulation transition-colors"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>

                  <button
                    disabled={loading}
                    type="submit"
                    className="mt-0.5 w-full py-2.5 rounded-xl text-sm font-bold font-['Nunito'] text-white bg-[#B45309] hover:bg-[#92400E] active:scale-[0.99] transition-colors flex items-center justify-center gap-2 cursor-pointer border-0 disabled:opacity-60 disabled:cursor-not-allowed touch-manipulation"
                    style={{ boxShadow: '0 2px 6px rgba(45, 34, 30, 0.2)' }}
                  >
                    {isLogin ? <LogIn size={16} /> : <UserPlus size={16} />}
                    <span>{isLogin ? 'Sign In' : 'Create Account'}</span>
                  </button>
                </form>

                <div className="my-3.5 flex items-center gap-3">
                  <div className="flex-1 h-px bg-[#DFD2C0]" />
                  <span className="text-xs font-bold font-['Nunito'] uppercase tracking-wide text-[#6B5849]">
                    Or continue with
                  </span>
                  <div className="flex-1 h-px bg-[#DFD2C0]" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={loading}
                  className="w-full py-2.5 bg-white border border-[#D6C7B2] rounded-xl text-sm font-bold font-['Nunito'] text-[#2D221E] hover:bg-[#F3ECE1] hover:border-[#B45309] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed touch-manipulation"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  <span>Google Login</span>
                </button>

                <p className="mt-4 mb-0 text-center text-xs font-semibold font-['Nunito'] text-[#6B5849]">
                  {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
                  <button
                    type="button"
                    onClick={toggleMode}
                    className="font-bold text-[#9A4306] hover:text-[#78350F] underline-offset-2 hover:underline bg-transparent border-0 p-0 cursor-pointer transition-colors"
                  >
                    {isLogin ? 'Create one' : 'Sign in'}
                  </button>
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
