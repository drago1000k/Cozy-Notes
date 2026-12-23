import { useState, useEffect, useRef, useCallback } from 'react';
import { doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';

const DEFAULT_MOOD_STATE = { current: 'clear', history: ['clear'] };

export function useFirestoreSync() {
  const { currentUser, authLoading } = useAuth();
  const [notes, setNotes] = useState([]);
  const [moodState, setMoodState] = useState(DEFAULT_MOOD_STATE);
  const [hydratedUid, setHydratedUid] = useState(null);
  const [failedUid, setFailedUid] = useState(null);

  // Hydration & latest-state refs so writes never rely on stale closures
  // or run inside React state updaters (which StrictMode double-invokes).
  const hasHydratedRef = useRef(false);
  const hydratedUidRef = useRef(null);
  const notesRef = useRef([]);
  const moodStateRef = useRef(DEFAULT_MOOD_STATE);

  const uid = currentUser?.uid ?? null;
  const isLoaded = !authLoading && Boolean(uid) && hydratedUid === uid;
  const loading = authLoading || (Boolean(uid) && hydratedUid !== uid && failedUid !== uid);

  useEffect(() => {
    // Wait while Firebase Auth is still initializing to avoid auth-flicker resets
    if (authLoading) {
      hasHydratedRef.current = false;
      hydratedUidRef.current = null;
      return;
    }

    // User signed out (or auth briefly resolved to null): clear refs and NEVER write to Firestore.
    if (!uid) {
      hasHydratedRef.current = false;
      hydratedUidRef.current = null;
      notesRef.current = [];
      moodStateRef.current = DEFAULT_MOOD_STATE;
      return;
    }

    // Reset hydration until the initial snapshot for this specific UID arrives
    hasHydratedRef.current = false;
    hydratedUidRef.current = null;

    const userDocRef = doc(db, 'users', uid);

    // Subscribe to real-time updates (includeMetadataChanges so we can tell cache vs server)
    const unsubscribe = onSnapshot(
      userDocRef,
      { includeMetadataChanges: true },
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();

          if (Array.isArray(data.notes)) {
            let mergedNotes = data.notes;
            if (Array.isArray(data.archivedNotes) && data.archivedNotes.length > 0) {
              // Migrate old archived notes into the main notes array without losing them
              const existingIds = new Set(mergedNotes.map((n) => n.id));
              const migrated = data.archivedNotes
                .filter((n) => n && !existingIds.has(n.id))
                .map((n) => ({ ...n, archived: true }));
              mergedNotes = [...mergedNotes, ...migrated];
            }
            notesRef.current = mergedNotes;
            setNotes(mergedNotes);
          }

          if (data.moodState) {
            moodStateRef.current = data.moodState;
            setMoodState(data.moodState);
          } else if (data.mood) {
            const migratedMood = { current: data.mood, history: [data.mood] };
            moodStateRef.current = migratedMood;
            setMoodState(migratedMood);
          }

          hasHydratedRef.current = true;
          hydratedUidRef.current = uid;
          setFailedUid(null);
          setHydratedUid(uid);
        } else {
          // CRITICAL: Never initialize/overwrite a missing doc from a cached snapshot.
          // Wait for an authoritative server response first.
          if (docSnap.metadata?.fromCache) {
            return;
          }

          setDoc(
            userDocRef,
            { notes: [], moodState: DEFAULT_MOOD_STATE },
            { merge: true }
          ).catch(console.error);

          notesRef.current = [];
          moodStateRef.current = DEFAULT_MOOD_STATE;
          setNotes([]);
          setMoodState(DEFAULT_MOOD_STATE);
          hasHydratedRef.current = true;
          hydratedUidRef.current = uid;
          setFailedUid(null);
          setHydratedUid(uid);
        }
      },
      (err) => {
        // On error, keep hasHydratedRef false so subsequent actions cannot overwrite Firestore
        console.error('Firestore sync error:', err);
        setFailedUid(uid);
      }
    );

    return () => {
      hasHydratedRef.current = false;
      hydratedUidRef.current = null;
      unsubscribe();
    };
  }, [uid, authLoading]);

  // Safe notes writer:
  // - Blocks ALL writes until the initial Firestore snapshot for the current UID has completed.
  // - Blocks empty-array writes [] unless the caller explicitly passes { allowEmpty: true }
  //   (e.g. user clicked "Clear" or deleted the last note).
  const updateNotes = useCallback(
    (newNotesOrUpdater, options = {}) => {
      if (authLoading || !uid || !hasHydratedRef.current || hydratedUidRef.current !== uid) {
        console.warn('[useFirestoreSync] Blocked notes write before initial hydration completed.');
        return false;
      }

      const prevNotes = notesRef.current;
      const nextNotes =
        typeof newNotesOrUpdater === 'function'
          ? newNotesOrUpdater(prevNotes)
          : newNotesOrUpdater;

      if (!Array.isArray(nextNotes)) {
        console.warn('[useFirestoreSync] Blocked invalid non-array notes write.');
        return false;
      }

      if (nextNotes === prevNotes) {
        return true;
      }

      const allowEmpty = Boolean(options.allowEmpty);
      if (nextNotes.length === 0 && !allowEmpty) {
        console.warn(
          '[useFirestoreSync] Blocked accidental empty-array [] overwrite. Pass { allowEmpty: true } for intentional clears/deletes.'
        );
        return false;
      }

      notesRef.current = nextNotes;
      setNotes(nextNotes);

      const userDocRef = doc(db, 'users', uid);
      updateDoc(userDocRef, { notes: nextNotes }).catch((err) => {
        console.error('Firestore notes write error:', err);
      });

      return true;
    },
    [uid, authLoading]
  );

  const updateMoodState = useCallback(
    (newMoodOrUpdater) => {
      if (authLoading || !uid || !hasHydratedRef.current || hydratedUidRef.current !== uid) {
        console.warn('[useFirestoreSync] Blocked mood write before initial hydration completed.');
        return false;
      }

      const prevMood = moodStateRef.current;
      const nextMood =
        typeof newMoodOrUpdater === 'function'
          ? newMoodOrUpdater(prevMood)
          : newMoodOrUpdater;

      if (!nextMood || nextMood === prevMood) {
        return true;
      }

      moodStateRef.current = nextMood;
      setMoodState(nextMood);

      const userDocRef = doc(db, 'users', uid);
      updateDoc(userDocRef, { moodState: nextMood }).catch((err) => {
        console.error('Firestore mood write error:', err);
      });

      return true;
    },
    [uid, authLoading]
  );

  return {
    notes: isLoaded ? notes : [],
    moodState: isLoaded ? moodState : DEFAULT_MOOD_STATE,
    setNotes: updateNotes,
    setMoodState: updateMoodState,
    loading,
    isLoaded,
  };
}
