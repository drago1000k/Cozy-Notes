import { useState } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function formatAuthError(err) {
  const code = err?.code;
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in was canceled. You can try again whenever you are ready.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized for Google Sign-In. Please add it in Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the sign-in pop-up. Redirecting to Google Sign-In…';
  }
  return err?.message || 'Failed to authenticate. Please try again.';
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
  const { login, register, loginWithGoogle, authError, clearAuthError } = useAuth();

  const handleFocus = () => setMascotState('curious');
  const handleBlur = () => setMascotState('idle');

  const displayError = error || authError;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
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

          {/* ── Right Column: High-Contrast Auth Form ── */}
          <div className="px-5 py-5 md:px-7 md:py-6 flex flex-col justify-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={isLogin ? 'login' : 'register'}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                <div className="mb-3.5">
                  <h2 className="m-0 font-['Patrick_Hand'] font-bold text-[26px] md:text-[28px] leading-tight text-[#2D221E]">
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

                <form onSubmit={handleSubmit} className="flex flex-col gap-3">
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
                      onChange={(e) => setEmail(e.target.value)}
                      onFocus={handleFocus}
                      onBlur={handleBlur}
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
                      type="password"
                      placeholder="Password"
                      aria-label="Password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onFocus={handleFocus}
                      onBlur={handleBlur}
                      className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-[#D6C7B2] rounded-xl outline-none text-base sm:text-sm font-semibold font-['Nunito'] text-[#2D221E] placeholder:text-[#6B5849] placeholder:font-normal focus:border-[#B45309] focus:ring-2 focus:ring-[#B45309]/25 transition-colors"
                    />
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
