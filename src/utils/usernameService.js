import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { db } from '../firebase';

export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

export function normalizeUsername(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function validateUsernameFormat(raw) {
  const normalized = normalizeUsername(raw);
  if (!normalized) {
    return 'Please choose a username.';
  }
  if (normalized.includes('@')) {
    return 'Usernames cannot contain @.';
  }
  if (normalized.length < 3 || normalized.length > 20) {
    return 'Username must be between 3 and 20 characters.';
  }
  if (!USERNAME_REGEX.test(normalized)) {
    return 'Use only lowercase letters (a-z), numbers (0-9), and underscores (_).';
  }
  return null;
}

export function suggestUsernameFromEmail(email = '', displayName = '') {
  const source = (displayName || email.split('@')[0] || 'cozy_user')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');

  let candidate = source.slice(0, 20);
  if (candidate.length < 3) {
    candidate = `${candidate || 'cozy'}_note`.slice(0, 20);
  }
  if (!USERNAME_REGEX.test(candidate)) {
    return 'cozy_user';
  }
  return candidate;
}

export async function isUsernameAvailable(raw) {
  const username = normalizeUsername(raw);
  if (!USERNAME_REGEX.test(username)) return false;
  const snap = await getDoc(doc(db, 'usernames', username));
  return !snap.exists();
}

export async function lookupEmailByUsername(raw) {
  const username = normalizeUsername(raw);
  if (!USERNAME_REGEX.test(username)) return null;
  const snap = await getDoc(doc(db, 'usernames', username));
  if (!snap.exists()) return null;
  const data = snap.data();
  return typeof data?.email === 'string' && data.email.includes('@') ? data.email : null;
}

export async function fetchUserProfile(uid) {
  if (!uid) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return snap.data() || null;
}

/**
 * Atomically claims a username for a user (creating/merging users/{uid}
 * and deleting usernames/{oldUsername} when renaming).
 */
export async function claimOrUpdateUsername({
  user,
  newUsername,
  oldUsername = null,
  acceptTerms = false,
  markEmailVerified = false,
}) {
  if (!user?.uid) {
    throw new Error('You must be signed in to update your profile.');
  }

  const normalized = normalizeUsername(newUsername);
  const formatErr = validateUsernameFormat(normalized);
  if (formatErr) {
    throw new Error(formatErr);
  }

  const oldNormalized = oldUsername ? normalizeUsername(oldUsername) : null;
  const email = (user.email || '').trim().toLowerCase();
  const userDocRef = doc(db, 'users', user.uid);
  const newUsernameRef = doc(db, 'usernames', normalized);

  await runTransaction(db, async (tx) => {
    // ── 1. ALL reads FIRST ───────────────────────────────────────────────────
    const newSnap = await tx.get(newUsernameRef);
    const userSnap = await tx.get(userDocRef);
    const existingProfile = userSnap.exists() ? userSnap.data() : {};

    const resolvedOld =
      normalizeUsername(existingProfile?.username || '') || oldNormalized;
    let oldUsernameRef = null;
    let oldSnap = null;
    if (resolvedOld && resolvedOld !== normalized) {
      oldUsernameRef = doc(db, 'usernames', resolvedOld);
      oldSnap = await tx.get(oldUsernameRef);
    }

    // ── 2. Validate availability ─────────────────────────────────────────────
    if (newSnap.exists()) {
      const existingUid = newSnap.data()?.uid;
      if (existingUid && existingUid !== user.uid) {
        const err = new Error('That username is already taken.');
        err.code = 'username-taken';
        throw err;
      }
    }

    // ── 3. ALL writes AFTER all reads ────────────────────────────────────────
    const profileUpdate = {
      username: normalized,
      email: email || existingProfile?.email || '',
      updatedAt: serverTimestamp(),
    };
    if (acceptTerms && !existingProfile?.termsAcceptedAt) {
      profileUpdate.termsAcceptedAt = serverTimestamp();
    }
    if (markEmailVerified && !existingProfile?.emailVerifiedAt) {
      profileUpdate.emailVerifiedAt = serverTimestamp();
    }

    if (oldUsernameRef && oldSnap?.exists() && oldSnap.data()?.uid === user.uid) {
      tx.delete(oldUsernameRef);
    }

    tx.set(newUsernameRef, {
      uid: user.uid,
      email: email || existingProfile?.email || '',
      createdAt: serverTimestamp(),
    });
    tx.set(userDocRef, profileUpdate, { merge: true });
  });

  try {
    await updateProfile(user, { displayName: normalized });
  } catch {
    // Non-fatal: Firestore profile is already updated atomically
  }

  return {
    username: normalized,
    email,
    termsAccepted: Boolean(acceptTerms),
  };
}

export async function verifyTurnstileToken(token) {
  const res = await fetch('/api/verify-turnstile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });

  let data;
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Verification failed. Please try again.');
  }

  return true;
}

export async function sendSignupCode({ email, username, turnstileToken, resendToken }) {
  const res = await fetch('/api/send-signup-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, username, turnstileToken, resendToken }),
  });

  let data;
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not send verification code. Please try again.');
  }

  return data;
}

export async function verifySignupCode({ email, code, challengeToken }) {
  const res = await fetch('/api/verify-signup-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code, challengeToken }),
  });

  let data;
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Invalid or expired verification code. Please try again.');
  }

  return true;
}
