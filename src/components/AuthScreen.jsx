import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  Lock,
  User,
  LogIn,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  StickyNote,
  Bell,
  Mic,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import InteractiveFoxAvatar from './InteractiveFoxAvatar';
import TurnstileWidget from './TurnstileWidget';
import LegalModal from './LegalModal';
import {
  normalizeUsername,
  validateUsernameFormat,
  isUsernameAvailable,
  lookupEmailByUsername,
  sendSignupCode,
  verifySignupCode,
} from '../utils/usernameService';

const INVALID_CREDENTIALS_MSG =
  'Invalid username/email or password. If you signed up with Google, please use Google Login below.';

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
    'auth/invalid-credential': INVALID_CREDENTIALS_MSG,
    'auth/wrong-password': INVALID_CREDENTIALS_MSG,
    'auth/user-not-found': INVALID_CREDENTIALS_MSG,
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/email-already-in-use':
      'This email is already registered. Try signing in instead.',
    'auth/weak-password': 'Password is too weak. Please use at least 6 characters.',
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

function PawPrintSvg({ className = '' }) {
  return (
    <svg
      viewBox="0 0 40 36"
      className={className}
      fill="#B89B7A"
      aria-hidden="true"
    >
      <ellipse cx="20" cy="24" rx="8.5" ry="7" />
      <circle cx="9.5" cy="14" r="4" />
      <circle cx="16.5" cy="8.5" r="4" />
      <circle cx="24" cy="8.5" r="4" />
      <circle cx="30.5" cy="14" r="4" />
    </svg>
  );
}

export default function AuthScreen({ setMascotState }) {
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [signupStep, setSignupStep] = useState(1); // 1 = details, 2 = 6-digit OTP verification
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [forgotInput, setForgotInput] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [legalDoc, setLegalDoc] = useState(null);

  // OTP Step 2 states
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [challengeToken, setChallengeToken] = useState('');
  const [resendToken, setResendToken] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);
  const [resending, setResending] = useState(false);
  const otpRefs = useRef([]);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUsernameFocused, setIsUsernameFocused] = useState(false);
  const [activeField, setActiveField] = useState('none'); // 'none' | 'text' | 'password' | 'confirm'
  const [caretProgress, setCaretProgress] = useState(0);
  const [caretTick, setCaretTick] = useState(0);

  const passwordInputRef = useRef(null);
  const confirmPasswordInputRef = useRef(null);

  const {
    login,
    registerWithProfile,
    loginWithGoogle,
    sendPasswordReset,
    authError,
    clearAuthError,
  } = useAuth();

  // Live 60s countdown for Resend code button
  useEffect(() => {
    if (resendCountdown <= 0) return;
    const id = setInterval(() => {
      setResendCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [resendCountdown]);

  const updateCaretGaze = (inputEl) => {
    if (!inputEl) return;
    const pos =
      typeof inputEl.selectionStart === 'number'
        ? inputEl.selectionStart
        : (inputEl.value || '').length;
    setCaretProgress(Math.min(pos / 28, 1));
    setCaretTick((t) => t + 1);
  };

  const handleTextFocus = (e) => {
    setActiveField('text');
    updateCaretGaze(e.target);
    setMascotState('curious');
  };

  const handlePasswordFocus = (e) => {
    setActiveField('password');
    updateCaretGaze(e.target);
    setMascotState('curious');
  };

  const handleConfirmFocus = (e) => {
    setActiveField('confirm');
    updateCaretGaze(e.target);
    setMascotState('curious');
  };

  const handleFieldBlur = () => {
    setActiveField('none');
    setMascotState('idle');
  };

  const handleTogglePassword = () => {
    setShowPassword((prev) => !prev);
    if (passwordInputRef.current && document.activeElement !== passwordInputRef.current) {
      passwordInputRef.current.focus();
      setActiveField('password');
    }
  };

  const handleToggleConfirmPassword = () => {
    setShowConfirmPassword((prev) => !prev);
    if (
      confirmPasswordInputRef.current &&
      document.activeElement !== confirmPasswordInputRef.current
    ) {
      confirmPasswordInputRef.current.focus();
      setActiveField('confirm');
    }
  };

  const foxMode =
    activeField === 'text'
      ? 'email'
      : activeField === 'password'
      ? showPassword
        ? 'peek'
        : 'cover'
      : activeField === 'confirm'
      ? showConfirmPassword
        ? 'peek'
        : 'cover'
      : 'idle';

  const displayError = error || authError;

  const usernameTrimmed = username.trim();
  const usernameFormatError =
    authMode === 'register' && usernameTrimmed.length > 0
      ? validateUsernameFormat(usernameTrimmed)
      : null;

  const passwordMismatch =
    authMode === 'register' &&
    confirmPassword.length > 0 &&
    password !== confirmPassword;

  const switchMode = (nextMode) => {
    setAuthMode(nextMode);
    setSignupStep(1);
    setError('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setActiveField('none');
    setForgotSent(false);
    setOtpDigits(['', '', '', '', '', '']);
    setTurnstileToken('');
    setTurnstileResetKey((k) => k + 1);
    clearAuthError?.();
    if (nextMode === 'forgot') {
      setForgotInput(identifier.trim());
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setShowPassword(false);
    clearAuthError?.();

    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      setError(INVALID_CREDENTIALS_MSG);
      return;
    }

    setLoading(true);
    try {
      let targetEmail = trimmed;
      if (!trimmed.includes('@')) {
        const resolved = await lookupEmailByUsername(trimmed);
        if (!resolved) {
          setError(INVALID_CREDENTIALS_MSG);
          setMascotState('shake');
          setTimeout(() => setMascotState('idle'), 1500);
          setLoading(false);
          return;
        }
        targetEmail = resolved;
      }

      await login(targetEmail, password);
      setMascotState('wave');
    } catch (err) {
      setError(formatAuthError(err));
      setMascotState('shake');
      setTimeout(() => setMascotState('idle'), 1500);
    }
    setLoading(false);
  };

  // Step 1: validate fields, check username availability, send 6-digit OTP
  const handleRegisterStep1Submit = async (e) => {
    e.preventDefault();
    setError('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    clearAuthError?.();

    const normalizedUsername = normalizeUsername(username);
    const fmtErr = validateUsernameFormat(normalizedUsername);
    if (fmtErr) {
      setError(fmtErr);
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!termsAccepted) {
      setError('Please agree to the Terms of Service and Privacy Policy.');
      return;
    }
    if (!turnstileToken) {
      setError('Please complete the human verification check.');
      return;
    }

    setLoading(true);
    try {
      const available = await isUsernameAvailable(normalizedUsername);
      if (!available) {
        setError('That username is already taken.');
        setTurnstileResetKey((k) => k + 1);
        setLoading(false);
        return;
      }

      const data = await sendSignupCode({
        email: normalizedEmail,
        username: normalizedUsername,
        turnstileToken,
      });

      setChallengeToken(data.challengeToken);
      setResendToken(data.resendToken);
      setOtpDigits(['', '', '', '', '', '']);
      setResendCountdown(60);
      setSignupStep(2);
      setTurnstileToken('');
      requestAnimationFrame(() => otpRefs.current[0]?.focus());
    } catch (err) {
      setError(err?.message || 'Could not send verification code. Please try again.');
      setTurnstileResetKey((k) => k + 1);
      setMascotState('shake');
      setTimeout(() => setMascotState('idle'), 1500);
    }
    setLoading(false);
  };

  // Step 2: verify 6-digit OTP first, THEN create Firebase Auth user + Firestore profile
  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    clearAuthError?.();

    const code = otpDigits.join('');
    if (!/^\d{6}$/.test(code)) {
      setError('Please enter the full 6-digit verification code.');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = normalizeUsername(username);

    setLoading(true);
    try {
      await verifySignupCode({
        email: normalizedEmail,
        code,
        challengeToken,
      });

      await registerWithProfile({
        email: normalizedEmail,
        password,
        username: normalizedUsername,
        markEmailVerified: true,
      });
      setMascotState('wave');
    } catch (err) {
      if (err?.code === 'auth/email-already-in-use') {
        setSignupStep(1);
        setTurnstileResetKey((k) => k + 1);
        setError(formatAuthError(err));
      } else if (err?.code === 'username-taken') {
        setSignupStep(1);
        setTurnstileResetKey((k) => k + 1);
        setError('That username is already taken.');
      } else if (err?.code) {
        setError(formatAuthError(err));
      } else {
        setError(err?.message || 'Invalid or expired verification code. Please try again.');
      }
      setMascotState('shake');
      setTimeout(() => setMascotState('idle'), 1500);
    }
    setLoading(false);
  };

  const handleResendOtp = async () => {
    if (resendCountdown > 0 || resending || !resendToken) return;
    setError('');
    setResending(true);
    try {
      const data = await sendSignupCode({
        email: email.trim().toLowerCase(),
        username: normalizeUsername(username),
        resendToken,
      });
      setChallengeToken(data.challengeToken);
      setResendToken(data.resendToken);
      setOtpDigits(['', '', '', '', '', '']);
      setResendCountdown(60);
      otpRefs.current[0]?.focus();
    } catch (err) {
      setError(err?.message || 'Could not resend verification code. Please try again.');
    }
    setResending(false);
  };

  const handleOtpChange = (index, rawValue) => {
    const digitsOnly = rawValue.replace(/\D/g, '');
    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      setCaretProgress(index / 5);
      setCaretTick((t) => t + 1);
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      const chars = digitsOnly.slice(0, 6 - index).split('');
      chars.forEach((ch, offset) => {
        next[index + offset] = ch;
      });
      return next;
    });

    const nextIndex = Math.min(5, index + digitsOnly.length);
    setCaretProgress(nextIndex / 5);
    setCaretTick((t) => t + 1);
    otpRefs.current[nextIndex]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      e.preventDefault();
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index - 1] = '';
        return next;
      });
      setCaretProgress((index - 1) / 5);
      setCaretTick((t) => t + 1);
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((ch, idx) => {
      next[idx] = ch;
    });
    setOtpDigits(next);
    const focusIdx = Math.min(5, pasted.length - 1);
    setCaretProgress(focusIdx / 5);
    setCaretTick((t) => t + 1);
    otpRefs.current[focusIdx]?.focus();
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setForgotSent(false);
    clearAuthError?.();

    const trimmed = forgotInput.trim();
    if (!trimmed) {
      setError('Please enter your username or email address.');
      return;
    }

    setLoading(true);
    try {
      let targetEmail = trimmed;
      if (!trimmed.includes('@')) {
        targetEmail = await lookupEmailByUsername(trimmed);
      }
      if (targetEmail && targetEmail.includes('@')) {
        await sendPasswordReset(targetEmail);
      }
      setForgotSent(true);
    } catch {
      setForgotSent(true);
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

  const isLogin = authMode === 'login';
  const isRegister = authMode === 'register';
  const isForgot = authMode === 'forgot';

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center px-4 pt-3 pb-40 sm:pb-48 overflow-y-auto pointer-events-auto"
      style={{
        background:
          'radial-gradient(ellipse 70% 55% at 50% 28%, rgba(255, 224, 178, 0.09) 0%, rgba(255, 224, 178, 0) 68%), radial-gradient(ellipse 100% 95% at 50% 50%, rgba(10, 11, 20, 0) 52%, rgba(10, 11, 20, 0.34) 100%)',
      }}
    >
      {/* Wooden-framed Cozy Board outer shell */}
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[920px] mx-auto rounded-[20px] p-[9px] sm:p-[11px]"
        style={{
          background: 'linear-gradient(180deg, #8A5D41 0%, #7A5138 52%, #66402A 100%)',
          boxShadow:
            '0 22px 52px rgba(10, 11, 20, 0.44), 0 6px 16px rgba(10, 11, 20, 0.28), inset 0 1px 0 rgba(255, 232, 205, 0.28), inset 0 -2px 0 rgba(45, 25, 14, 0.35)',
        }}
      >
        {/* Single flat warm cream surface shared across both columns (zero nested cards) */}
        <div
          className="w-full rounded-[12px] grid grid-cols-1 md:grid-cols-[1.08fr_1fr] overflow-hidden"
          style={{
            background: '#FBF6EC',
            boxShadow: 'inset 0 1px 4px rgba(45, 34, 30, 0.14)',
          }}
        >
          {/* ── Left Column: Cozy Notes Brand Panel ── */}
          <div className="relative px-6 py-4 md:px-9 md:pt-8 lg:pt-10 md:pb-16 flex flex-col justify-center md:justify-between border-b md:border-b-0 md:border-r border-[#DFD2C0] overflow-hidden">
            {/* Decorative soft cream/peach cloud waves & tiny pale-brown paw prints (desktop, pointer-events-none) */}
            <div className="hidden md:block absolute inset-x-0 bottom-0 pointer-events-none select-none" aria-hidden="true">
              <svg
                viewBox="0 0 500 92"
                className="w-full h-[76px] block opacity-55"
                preserveAspectRatio="none"
              >
                <path
                  d="M0,48 Q65,14 140,44 T300,40 T440,36 L500,46 L500,92 L0,92 Z"
                  fill="#F5E5CF"
                />
                <path
                  d="M0,62 Q90,34 195,58 T395,54 T500,58 L500,92 L0,92 Z"
                  fill="#EED8BE"
                />
              </svg>
              <PawPrintSvg className="absolute bottom-3 left-5 w-6 h-6 -rotate-12 opacity-30" />
              <PawPrintSvg className="absolute bottom-3.5 right-6 w-6 h-6 rotate-12 opacity-30" />
            </div>

            <div className="relative z-10 flex flex-col">
              {/* Brand header with /auth-logo.png (aligned horizontally with avatar on desktop) */}
              <div className="flex items-center gap-3.5 md:gap-4">
                <img
                  src="/auth-logo.png"
                  alt="Cozy Notes logo"
                  className="h-12 w-12 md:h-[72px] md:w-[72px] object-contain shrink-0 select-none"
                />
                <div className="min-w-0">
                  <h1 className="m-0 font-['Patrick_Hand'] font-bold text-[30px] md:text-[38px] leading-none text-[#2D221E]">
                    Cozy Notes
                  </h1>
                  <p className="m-0 mt-1 text-xs md:text-[15px] font-semibold font-['Nunito'] text-[#5C4A3C]">
                    Your calm wooden desk for daily notes.
                  </p>
                  {/* Subtle curved golden-amber underline accent */}
                  <svg
                    viewBox="0 0 210 10"
                    className="hidden md:block w-[195px] h-2.5 mt-1"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 7.5 Q105 1 208 6.5"
                      stroke="#E2B25E"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>

              {/* Larger 4 pastel dots row */}
              <div className="hidden md:flex items-center gap-2.5 mt-5 mb-4" aria-hidden="true">
                <span className="w-3 h-3 rounded-full bg-[#F5B7B1]" />
                <span className="w-3 h-3 rounded-full bg-[#F4CB78]" />
                <span className="w-3 h-3 rounded-full bg-[#A9DFBF]" />
                <span className="w-3 h-3 rounded-full bg-[#AED6F1]" />
              </div>

              {/* Thin warm horizontal divider */}
              <div className="hidden md:block h-px w-full bg-[#DFD2C0] mb-6" />

              {/* 3 upgraded feature items with generous vertical breathing room */}
              <ul className="hidden md:flex flex-col space-y-6 m-0 p-0 list-none">
                {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
                  <li key={title} className="flex items-start gap-3.5">
                    <span
                      className="w-[42px] h-[42px] rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: '#FBE8C2', color: '#5A3418' }}
                      aria-hidden="true"
                    >
                      <Icon size={20} strokeWidth={2.1} />
                    </span>
                    <div className="min-w-0 max-w-[300px]">
                      <p className="m-0 text-[15.5px] font-bold font-['Nunito'] text-[#2D221E] leading-snug">
                        {title}
                      </p>
                      <p className="m-0 mt-0.5 text-[13.5px] font-['Nunito'] text-[#5C4A3C] leading-relaxed">
                        {desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Subtle anchored bottom caption above cloud waves */}
            <p className="hidden md:block relative z-10 m-0 pt-6 text-xs font-semibold font-['Nunito'] text-[#6B5849]">
              Synced securely across your devices.
            </p>
          </div>

          {/* ── Right Column: High-Contrast Auth Form + Interactive Fox Avatar ── */}
          <div className="px-5 py-4 md:px-7 md:pt-8 lg:pt-10 md:pb-6 flex flex-col justify-start max-h-[calc(100dvh-185px)] overflow-y-auto board-scroll">
            <InteractiveFoxAvatar
              mode={foxMode}
              caretProgress={caretProgress}
              caretTick={caretTick}
              compact={isRegister}
            />

            <AnimatePresence mode="wait">
              <motion.div
                key={`${authMode}-${signupStep}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                <div className="mb-2.5 text-center md:text-left">
                  <h2 className="m-0 font-['Patrick_Hand'] font-bold text-[24px] md:text-[26px] leading-tight text-[#2D221E]">
                    {isLogin
                      ? 'Welcome Back'
                      : isForgot
                      ? 'Reset Password'
                      : signupStep === 2
                      ? 'Verify Your Email'
                      : 'Create Account'}
                  </h2>
                  <p className="m-0 mt-0.5 text-xs font-bold font-['Nunito'] uppercase tracking-wider text-[#6B5849]">
                    {isForgot
                      ? 'We will send a reset link'
                      : isRegister && signupStep === 2
                      ? 'One quick step left'
                      : 'Cozy Productivity Space'}
                  </p>
                </div>

                {displayError && (
                  <div
                    role="alert"
                    className="mb-2.5 px-3 py-2 rounded-xl flex items-start gap-2 text-xs font-semibold font-['Nunito'] leading-snug border"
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

                {isForgot ? (
                  <form onSubmit={handleForgotSubmit} className="flex flex-col gap-2.5">
                    {forgotSent ? (
                      <div
                        className="px-3 py-3 rounded-xl flex items-start gap-2 text-xs font-semibold font-['Nunito'] leading-relaxed border"
                        style={{
                          background: 'rgba(4, 120, 87, 0.08)',
                          borderColor: 'rgba(4, 120, 87, 0.28)',
                          color: '#065F46',
                        }}
                      >
                        <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                        <span>
                          If an Email/Password account matches, a reset link has been sent (check Spam/All Mail). Note: accounts created via Google Login don&apos;t have a separate password—please use Google Login instead.
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="relative">
                          <Mail
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5849] pointer-events-none"
                            size={16}
                            aria-hidden="true"
                          />
                          <input
                            type="text"
                            placeholder="Username or email"
                            aria-label="Username or email"
                            required
                            value={forgotInput}
                            onChange={(e) => {
                              setForgotInput(e.target.value);
                              updateCaretGaze(e.target);
                            }}
                            onKeyUp={(e) => updateCaretGaze(e.target)}
                            onClick={(e) => updateCaretGaze(e.target)}
                            onSelect={(e) => updateCaretGaze(e.target)}
                            onFocus={handleTextFocus}
                            onBlur={handleFieldBlur}
                            className="w-full pl-9 pr-3.5 py-2 bg-white border border-[#D6C7B2] rounded-xl outline-none text-base sm:text-sm font-semibold font-['Nunito'] text-[#2D221E] placeholder:text-[#6B5849] placeholder:font-normal focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25 transition-colors"
                          />
                        </div>

                        <button
                          disabled={loading}
                          type="submit"
                          className="w-full py-2.5 rounded-xl text-sm font-bold font-['Nunito'] text-white bg-[#B45309] hover:bg-[#92400E] border-0 cursor-pointer disabled:opacity-60 touch-manipulation"
                        >
                          {loading ? 'Sending…' : 'Send Reset Link'}
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="mt-1 inline-flex items-center justify-center gap-1 text-xs font-bold font-['Nunito'] text-[#9A4306] hover:text-[#78350F] bg-transparent border-0 p-1 cursor-pointer touch-manipulation"
                    >
                      <ArrowLeft size={13} />
                      Back to Sign In
                    </button>
                  </form>
                ) : isLogin ? (
                  <>
                    <form onSubmit={handleLoginSubmit} className="flex flex-col gap-2.5">
                      <div className="relative">
                        <Mail
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5849] pointer-events-none"
                          size={16}
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          placeholder="Username or email"
                          aria-label="Username or email"
                          autoComplete="username"
                          required
                          value={identifier}
                          onChange={(e) => {
                            setIdentifier(e.target.value);
                            updateCaretGaze(e.target);
                          }}
                          onKeyUp={(e) => updateCaretGaze(e.target)}
                          onClick={(e) => updateCaretGaze(e.target)}
                          onSelect={(e) => updateCaretGaze(e.target)}
                          onFocus={handleTextFocus}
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
                          autoComplete="current-password"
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

                      <div className="flex justify-end -mt-1">
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-bold font-['Nunito'] text-[#9A4306] hover:text-[#78350F] bg-transparent border-0 p-0 cursor-pointer hover:underline underline-offset-2 touch-manipulation"
                        >
                          Forgot password?
                        </button>
                      </div>

                      <button
                        disabled={loading}
                        type="submit"
                        className="mt-0.5 w-full py-2.5 rounded-xl text-sm font-bold font-['Nunito'] text-white bg-[#B45309] hover:bg-[#92400E] active:scale-[0.99] transition-colors flex items-center justify-center gap-2 cursor-pointer border-0 disabled:opacity-60 disabled:cursor-not-allowed touch-manipulation"
                        style={{ boxShadow: '0 2px 6px rgba(45, 34, 30, 0.2)' }}
                      >
                        <LogIn size={16} />
                        <span>Sign In</span>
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

                    <p className="mt-3.5 mb-0 text-center text-xs font-semibold font-['Nunito'] text-[#6B5849]">
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-bold text-[#9A4306] hover:text-[#78350F] underline-offset-2 hover:underline bg-transparent border-0 p-0 cursor-pointer transition-colors"
                      >
                        Create one
                      </button>
                    </p>
                  </>
                ) : signupStep === 1 ? (
                  <>
                    <form onSubmit={handleRegisterStep1Submit} className="flex flex-col gap-2">
                      <div>
                        <div className="relative">
                          <User
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5849] pointer-events-none"
                            size={15}
                            aria-hidden="true"
                          />
                          <input
                            type="text"
                            placeholder="Username (a-z, 0-9, _)"
                            aria-label="Username"
                            autoComplete="username"
                            required
                            value={username}
                            onChange={(e) => {
                              setUsername(e.target.value);
                              updateCaretGaze(e.target);
                            }}
                            onKeyUp={(e) => updateCaretGaze(e.target)}
                            onClick={(e) => updateCaretGaze(e.target)}
                            onSelect={(e) => updateCaretGaze(e.target)}
                            onFocus={(e) => {
                              setIsUsernameFocused(true);
                              handleTextFocus(e);
                            }}
                            onBlur={() => {
                              setIsUsernameFocused(false);
                              handleFieldBlur();
                            }}
                            className="w-full pl-9 pr-3.5 py-2 bg-white border border-[#D6C7B2] rounded-xl outline-none text-base sm:text-sm font-semibold font-['Nunito'] text-[#2D221E] placeholder:text-[#6B5849] placeholder:font-normal focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25 transition-colors"
                          />
                        </div>
                        {(usernameFormatError || isUsernameFocused) && (
                          <p
                            className="m-0 mt-0.5 text-xs font-['Nunito']"
                            style={{ color: usernameFormatError ? '#991B1B' : '#6B5849' }}
                          >
                            {usernameFormatError || '3–20 chars: a-z, 0-9, _'}
                          </p>
                        )}
                      </div>

                      <div className="relative">
                        <Mail
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5849] pointer-events-none"
                          size={15}
                          aria-hidden="true"
                        />
                        <input
                          type="email"
                          placeholder="Email address"
                          aria-label="Email address"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            updateCaretGaze(e.target);
                          }}
                          onKeyUp={(e) => updateCaretGaze(e.target)}
                          onClick={(e) => updateCaretGaze(e.target)}
                          onSelect={(e) => updateCaretGaze(e.target)}
                          onFocus={handleTextFocus}
                          onBlur={handleFieldBlur}
                          className="w-full pl-9 pr-3.5 py-2 bg-white border border-[#D6C7B2] rounded-xl outline-none text-base sm:text-sm font-semibold font-['Nunito'] text-[#2D221E] placeholder:text-[#6B5849] placeholder:font-normal focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25 transition-colors"
                        />
                      </div>

                      {/* Full-width stacked Password row */}
                      <div className="relative">
                        <Lock
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5849] pointer-events-none"
                          size={15}
                          aria-hidden="true"
                        />
                        <input
                          ref={passwordInputRef}
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Password (min 6 chars)"
                          aria-label="Password (minimum 6 characters)"
                          autoComplete="new-password"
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
                          className="w-full pl-9 pr-11 py-2 bg-white border border-[#D6C7B2] rounded-xl outline-none text-base sm:text-sm font-semibold font-['Nunito'] text-[#2D221E] placeholder:text-[#6B5849] placeholder:font-normal focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25 transition-colors"
                        />
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={handleTogglePassword}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showPassword}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center bg-transparent border-0 text-[#6B5849] hover:text-[#2D221E] cursor-pointer touch-manipulation"
                        >
                          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>

                      {/* Full-width stacked Confirm password row */}
                      <div>
                        <div className="relative">
                          <Lock
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5849] pointer-events-none"
                            size={15}
                            aria-hidden="true"
                          />
                          <input
                            ref={confirmPasswordInputRef}
                            type={showConfirmPassword ? 'text' : 'password'}
                            placeholder="Confirm password"
                            aria-label="Confirm password"
                            autoComplete="new-password"
                            required
                            value={confirmPassword}
                            onChange={(e) => {
                              setConfirmPassword(e.target.value);
                              updateCaretGaze(e.target);
                            }}
                            onKeyUp={(e) => updateCaretGaze(e.target)}
                            onClick={(e) => updateCaretGaze(e.target)}
                            onSelect={(e) => updateCaretGaze(e.target)}
                            onFocus={handleConfirmFocus}
                            onBlur={handleFieldBlur}
                            className="w-full pl-9 pr-11 py-2 bg-white border border-[#D6C7B2] rounded-xl outline-none text-base sm:text-sm font-semibold font-['Nunito'] text-[#2D221E] placeholder:text-[#6B5849] placeholder:font-normal focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25 transition-colors"
                          />
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={handleToggleConfirmPassword}
                            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                            aria-pressed={showConfirmPassword}
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center bg-transparent border-0 text-[#6B5849] hover:text-[#2D221E] cursor-pointer touch-manipulation"
                          >
                            {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                        {passwordMismatch && (
                          <p className="m-0 mt-0.5 text-xs font-semibold font-['Nunito'] text-[#991B1B]">
                            Passwords do not match.
                          </p>
                        )}
                      </div>

                      <label className="flex items-start gap-2 pt-0.5 text-xs font-['Nunito'] text-[#4A3B32] leading-snug cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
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

                      <TurnstileWidget
                        onTokenChange={setTurnstileToken}
                        resetKey={turnstileResetKey}
                      />

                      <button
                        disabled={loading || Boolean(usernameFormatError) || passwordMismatch}
                        type="submit"
                        className="w-full py-2.5 rounded-xl text-sm font-bold font-['Nunito'] text-white bg-[#B45309] hover:bg-[#92400E] border-0 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed touch-manipulation"
                        style={{ boxShadow: '0 2px 6px rgba(45, 34, 30, 0.2)' }}
                      >
                        <UserPlus size={16} />
                        <span>{loading ? 'Sending code…' : 'Create Account'}</span>
                      </button>
                    </form>

                    <p className="mt-2.5 mb-0 text-center text-xs font-semibold font-['Nunito'] text-[#6B5849]">
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="font-bold text-[#9A4306] hover:text-[#78350F] underline-offset-2 hover:underline bg-transparent border-0 p-0 cursor-pointer transition-colors"
                      >
                        Sign in
                      </button>
                    </p>
                  </>
                ) : (
                  /* ── Sign-Up Step 2: 6-Digit Email OTP Verification ── */
                  <form onSubmit={handleVerifyOtpSubmit} className="flex flex-col gap-3">
                    <p className="m-0 text-xs font-['Nunito'] text-[#5C4A3C] leading-relaxed text-center md:text-left">
                      Enter the 6-digit code sent to{' '}
                      <strong className="text-[#2D221E]">{email.trim().toLowerCase()}</strong>.
                      <br />
                      <span className="text-[#6B5849]">Check your Spam/All Mail folder if needed.</span>
                    </p>

                    <div
                      className="grid grid-cols-6 gap-2"
                      onPaste={handleOtpPaste}
                    >
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={1}
                          value={digit}
                          aria-label={`Verification digit ${idx + 1}`}
                          onChange={(e) => handleOtpChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          onFocus={() => {
                            setActiveField('text');
                            setCaretProgress(idx / 5);
                            setCaretTick((t) => t + 1);
                            setMascotState('curious');
                          }}
                          onBlur={handleFieldBlur}
                          className="w-full h-11 sm:h-12 text-center text-lg font-bold font-['Nunito'] tabular-nums bg-white border border-[#D6C7B2] rounded-xl outline-none text-[#2D221E] focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25 transition-colors"
                        />
                      ))}
                    </div>

                    <button
                      disabled={loading || otpDigits.some((d) => !d)}
                      type="submit"
                      className="w-full py-2.5 rounded-xl text-sm font-bold font-['Nunito'] text-white bg-[#B45309] hover:bg-[#92400E] border-0 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed touch-manipulation"
                      style={{ boxShadow: '0 2px 6px rgba(45, 34, 30, 0.2)' }}
                    >
                      <ShieldCheck size={16} />
                      <span>{loading ? 'Verifying…' : 'Verify & Create Account'}</span>
                    </button>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSignupStep(1);
                          setError('');
                          setTurnstileResetKey((k) => k + 1);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold font-['Nunito'] text-[#6B5849] hover:text-[#2D221E] bg-transparent border-0 p-0 cursor-pointer touch-manipulation"
                      >
                        <ArrowLeft size={13} />
                        Edit email / details
                      </button>

                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={resendCountdown > 0 || resending}
                        className="text-xs font-bold font-['Nunito'] text-[#9A4306] hover:text-[#78350F] bg-transparent border-0 p-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed touch-manipulation"
                      >
                        {resending
                          ? 'Sending…'
                          : resendCountdown > 0
                          ? `Resend code (${resendCountdown}s)`
                          : 'Resend code'}
                      </button>
                    </div>
                  </form>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.div>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
}
