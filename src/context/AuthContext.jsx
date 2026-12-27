import { createContext, useContext, useEffect, useState } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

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

  const value = {
    currentUser,
    authLoading: loading,
    authError,
    clearAuthError: () => setAuthError(''),
    login,
    register,
    loginWithGoogle,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
