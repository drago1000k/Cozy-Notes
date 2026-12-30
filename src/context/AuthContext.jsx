import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import { fetchUserProfile, claimOrUpdateUsername } from '../utils/usernameService';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [profile, setProfile] = useState(null);
  const [profileUidLoaded, setProfileUidLoaded] = useState(null);
  const [isCompletingSignup, setIsCompletingSignup] = useState(false);

  const loadProfileForUid = useCallback(async (uid) => {
    if (!uid) {
      setProfile(null);
      setProfileUidLoaded(null);
      return null;
    }
    try {
      const data = await fetchUserProfile(uid);
      setProfile(data || null);
      setProfileUidLoaded(uid);
      return data || null;
    } catch {
      setProfile(null);
      setProfileUidLoaded(uid);
      return null;
    }
  }, []);

  const refreshProfile = useCallback(() => {
    if (!currentUser?.uid) return Promise.resolve(null);
    return loadProfileForUid(currentUser.uid);
  }, [currentUser, loadProfileForUid]);

  async function registerWithProfile({ email, password, username, markEmailVerified = false }) {
    // Keep profileLoading true across account creation + Firestore profile transaction
    // so the Profile Completion Modal never flashes during a normal Sign-Up.
    setIsCompletingSignup(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const claimed = await claimOrUpdateUsername({
        user: cred.user,
        newUsername: username,
        oldUsername: null,
        acceptTerms: true,
        markEmailVerified,
      });
      setProfile({
        username: claimed.username,
        email: claimed.email,
        termsAcceptedAt: new Date(),
        ...(markEmailVerified ? { emailVerifiedAt: new Date() } : {}),
      });
      setProfileUidLoaded(cred.user.uid);
      return cred;
    } finally {
      setIsCompletingSignup(false);
    }
  }

  function sendPasswordReset(email) {
    return sendPasswordResetEmail(auth, email);
  }

  function register(email, password) {
    return createUserWithEmailAndPassword(auth, email, password);
  }

  function login(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  function loginWithGoogle() {
    // Call signInWithPopup synchronously so the browser preserves the user gesture
    return signInWithPopup(auth, googleProvider).catch((err) => {
      if (err?.code === 'auth/popup-blocked') {
        return signInWithRedirect(auth, googleProvider);
      }
      throw err;
    });
  }

  function logout() {
    return signOut(auth);
  }

  useEffect(() => {
    let active = true;
    let authStateReady = false;
    let redirectReady = false;

    const finishLoadingIfReady = () => {
      if (active && authStateReady && redirectReady) {
        setLoading(false);
      }
    };

    // Wait for both getRedirectResult and initial onAuthStateChanged before
    // clearing authLoading so Login never intercepts a returning redirect.
    async function resolveRedirect() {
      try {
        const result = await getRedirectResult(auth);
        if (active && result?.user) {
          setCurrentUser(result.user);
        }
      } catch (err) {
        if (active && err) {
          if (err.code === 'auth/popup-closed-by-user') {
            setAuthError('Google sign-in was canceled before finishing.');
          } else if (err.code === 'auth/unauthorized-domain') {
            setAuthError(
              'This domain is not authorized in Firebase Authentication. Add it under Authorized domains in the Firebase Console.'
            );
          } else {
            setAuthError(
              err.message || 'Unable to complete Google sign-in. Please try again.'
            );
          }
        }
      } finally {
        redirectReady = true;
        finishLoadingIfReady();
      }
    }

    resolveRedirect();

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (active) {
        setCurrentUser(user);
      }
      authStateReady = true;
      finishLoadingIfReady();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Real-time Firestore listener for users/{uid} so sign-up & edits sync immediately
  useEffect(() => {
    if (!currentUser?.uid) {
      return;
    }
    const uid = currentUser.uid;
    const unsubscribe = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        setProfile(snap.exists() ? snap.data() || null : null);
        setProfileUidLoaded(uid);
      },
      () => {
        setProfile(null);
        setProfileUidLoaded(uid);
      }
    );

    return () => unsubscribe();
  }, [currentUser?.uid]);

  const effectiveProfile = currentUser?.uid && profileUidLoaded === currentUser.uid ? profile : null;
  const profileLoading = Boolean(
    currentUser?.uid && (isCompletingSignup || profileUidLoaded !== currentUser.uid)
  );

  const value = {
    currentUser,
    authLoading: loading,
    profile: effectiveProfile,
    profileLoading,
    refreshProfile,
    setProfile,
    authError,
    clearAuthError: () => setAuthError(''),
    login,
    register,
    registerWithProfile,
    loginWithGoogle,
    sendPasswordReset,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
