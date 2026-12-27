import { initializeApp } from 'firebase/app';
import { getAnalytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

function sanitizeEnvValue(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

function sanitizeAuthDomain(value) {
  const cleaned = sanitizeEnvValue(value);
  if (!cleaned) return '';
  return cleaned.replace(/^https?:\/\//i, '').replace(/\/+$/, '').trim();
}

const REQUIRED_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

const missingEnvKeys = REQUIRED_ENV_KEYS.filter((key) => !sanitizeEnvValue(import.meta.env[key]));
if (missingEnvKeys.length > 0 && typeof console !== 'undefined') {
  console.warn(
    `[Firebase] Missing env vars (${missingEnvKeys.join(', ')}). Falling back to built-in project config.`
  );
}

const PRODUCTION_AUTH_DOMAIN = 'cozy-notes-alos.vercel.app';
const envAuthDomain =
  sanitizeAuthDomain(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) || 'todolist-alos.firebaseapp.com';
const isProductionHost =
  typeof window !== 'undefined' && window.location.hostname === PRODUCTION_AUTH_DOMAIN;

const firebaseConfig = {
  apiKey: sanitizeEnvValue(import.meta.env.VITE_FIREBASE_API_KEY) || "AIzaSyCegsrJJDryMoXgNB3r7F_ywtUzJAGjwU0",
  authDomain: isProductionHost ? PRODUCTION_AUTH_DOMAIN : envAuthDomain,
  projectId: sanitizeEnvValue(import.meta.env.VITE_FIREBASE_PROJECT_ID) || "todolist-alos",
  storageBucket: sanitizeEnvValue(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) || "todolist-alos.firebasestorage.app",
  messagingSenderId: sanitizeEnvValue(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID) || "1030535580845",
  appId: sanitizeEnvValue(import.meta.env.VITE_FIREBASE_APP_ID) || "1:1030535580845:web:fe6e93468f53b231ac8a24",
  measurementId: sanitizeEnvValue(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) || "G-0T7SYPQT6P"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = typeof window !== 'undefined' ? getAnalytics(app) : null;

// Export Auth and Firestore instances
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
export { analytics };
