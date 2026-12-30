import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { AnimatePresence, motion, Reorder } from 'framer-motion';
import Whiteboard from './components/Whiteboard';
import StickyNote from './components/StickyNote';
import NewNoteModal from './components/NewNoteModal';
import NewNoteButton from './components/NewNoteButton';
import CozyDesk from './components/CozyDesk';
import RainOverlay from './components/RainOverlay';
import MoodSelector from './components/MoodSelector';
import TimerModal from './components/TimerModal';
import AuthScreen from './components/AuthScreen';
import ArchiveModal from './components/ArchiveModal';
import ReminderAlertModal from './components/ReminderAlertModal';
import ReportModal from './components/ReportModal';
import ImageLightbox from './components/ImageLightbox';
import ProfileCompletionModal from './components/ProfileCompletionModal';
import ProfileModal from './components/ProfileModal';
import { validateUsernameFormat } from './utils/usernameService';
import {
  toggleRainSound,
  playSplash,
  playChime,
  playMoodSound,
  playAlarm,
  playNewNoteSound,
  playReminderChime,
  setLofiDucked,
} from './utils/audio';
import {
  isReminderDue,
  formatReminderLabel,
  getNoteReminderTitle,
} from './utils/reminderUtils';
import {
  extractPublicIds,
  deleteCloudinaryImages,
} from './utils/imageUpload';
import { getAiResponse } from './utils/aiResponse';
import { useAuth } from './context/AuthContext';
import { useFirestoreSync } from './hooks/useFirestoreSync';
import { LogOut, MoreHorizontal, Trash2, Bell, Check, X, MessageSquarePlus, Search, User } from 'lucide-react';

const FILTER_NOTE_COLORS = [
  { index: 0, bg: '#fef3c7', accent: '#B45309', label: 'Amber' },
  { index: 1, bg: '#fce7f3', accent: '#BE185D', label: 'Pink' },
  { index: 2, bg: '#d1fae5', accent: '#047857', label: 'Mint' },
  { index: 3, bg: '#dbeafe', accent: '#1D4ED8', label: 'Sky' },
  { index: 4, bg: '#ede9fe', accent: '#6D28D9', label: 'Lavender' },
  { index: 5, bg: '#fee2e2', accent: '#B91C1C', label: 'Rose' },
  { index: 6, bg: '#fef9c3', accent: '#A16207', label: 'Yellow' },
  { index: 7, bg: '#e0f2fe', accent: '#0369A1', label: 'Cyan' },
];

const ALARM_REPEAT_MS = 2800;
const ALARM_AUTO_STOP_MS = 60000;

function stripHtmlTags(html) {
  return (html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ');
}

function formatDate() {
  return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Calculate a random position within the currently visible viewport area based on scale
function getRandomNotePosition(viewportEl, scale = 1) {
  if (!viewportEl) return { x: 50, y: 50 };
  const PAD = 20;
  const NOTE_W = 162;
  const NOTE_H = 168;

  const viewW = viewportEl.clientWidth;
  const viewH = viewportEl.clientHeight;
  const sLeft = viewportEl.scrollLeft;
  const sTop = viewportEl.scrollTop;

  const minX = (sLeft / scale) + PAD;
  const minY = (sTop / scale) + PAD;
  const maxX = ((sLeft + viewW) / scale) - NOTE_W - PAD;
  const maxY = ((sTop + viewH) / scale) - NOTE_H - PAD;

  const safeMaxX = Math.max(minX, maxX);
  const safeMaxY = Math.max(minY, maxY);

  return {
    x: minX + Math.floor(Math.random() * (safeMaxX - minX + 1)),
    y: minY + Math.floor(Math.random() * (safeMaxY - minY + 1)),
  };
}

export default function App() {
  const { currentUser, profile, profileLoading, refreshProfile, sendPasswordReset, logout } = useAuth();
  const { notes, setNotes, moodState, setMoodState, loading, isLoaded } = useFirestoreSync();

  const [showModal, setShowModal] = useState(false);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showOverflowMenu, setShowOverflowMenu] = useState(false);
  const [showRemindersPopover, setShowRemindersPopover] = useState(false);
  const [showSearchPopover, setShowSearchPopover] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all' | 'reminders' | 'checklist' | 'images'
  const [filterColor, setFilterColor] = useState(null);
  const [lightboxState, setLightboxState] = useState({ isOpen: false, images: [], index: 0 });
  const [alarmMuted, setAlarmMuted] = useState(false);
  const [alarmTimedOut, setAlarmTimedOut] = useState(false);
  const [alertQueue, setAlertQueue] = useState([]);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [noteSpawnPulse, setNoteSpawnPulse] = useState(0);
  const [editingNote, setEditingNote] = useState(null);
  const [mascotState, setMascotState] = useState('idle');
  const [timerState, setTimerState] = useState('idle'); 
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const maxZIndexRef = useRef(20);
  const overflowMenuRef = useRef(null);
  const remindersPopoverRef = useRef(null);
  const searchPopoverRef = useRef(null);
  const searchInputRef = useRef(null);
  const lastAlertNoteIdRef = useRef(null);
  const notifiedKeysRef = useRef(new Set());
  const notesLatestRef = useRef(notes);
  useEffect(() => {
    notesLatestRef.current = notes;
  }, [notes]);
  
  const [boardScale, setBoardScale] = useState(1);
  const [localMobileOrder, setLocalMobileOrder] = useState(null);
  const localMobileOrderRef = useRef(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const whiteboardRef = useRef(null);
  const viewportRef = useRef(null);
  const celebrateTimeoutRef = useRef(null);
  const bottleTimeoutRef = useRef(null);

  // Cancel any pending delayed bottle reply on logout or unmount
  useEffect(() => {
    if (!currentUser && bottleTimeoutRef.current) {
      clearTimeout(bottleTimeoutRef.current);
      bottleTimeoutRef.current = null;
    }
    return () => {
      if (bottleTimeoutRef.current) {
        clearTimeout(bottleTimeoutRef.current);
        bottleTimeoutRef.current = null;
      }
      if (celebrateTimeoutRef.current) {
        clearTimeout(celebrateTimeoutRef.current);
        celebrateTimeoutRef.current = null;
      }
    };
  }, [currentUser]);

  const currentMood = moodState.current;
  const isRaining = currentMood === 'rainy';

  useEffect(() => {
    document.body.className = `theme-${currentMood}`;
    toggleRainSound(currentMood === 'rainy');
  }, [currentMood, moodState]);

  useEffect(() => {
    let interval;
    if (timerState === 'running' && timeLeft > 0) {
      interval = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    } else if (timerState === 'running' && timeLeft === 0) {
      setTimeout(() => setTimerState('complete'), 0);
      playAlarm();
    }
    return () => clearInterval(interval);
  }, [timerState, timeLeft]);

  useEffect(() => {
    const handler = (e) => {
      const tag = document.activeElement?.tagName;
      if (e.key === 'n' && !showModal && !showReportModal && !showProfileModal && tag !== 'TEXTAREA' && tag !== 'INPUT') {
        setShowModal(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [showModal, showReportModal, showProfileModal]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (overflowMenuRef.current && !overflowMenuRef.current.contains(e.target)) {
        setShowOverflowMenu(false);
      }
      if (remindersPopoverRef.current && !remindersPopoverRef.current.contains(e.target)) {
        setShowRemindersPopover(false);
      }
      if (searchPopoverRef.current && !searchPopoverRef.current.contains(e.target)) {
        setShowSearchPopover(false);
      }
    };
    if (showOverflowMenu || showRemindersPopover || showSearchPopover) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showOverflowMenu, showRemindersPopover, showSearchPopover]);

  useEffect(() => {
    if (showSearchPopover) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [showSearchPopover]);

  // ── Batch 3: Reminder Trigger Engine (12s interval + visibilitychange + focus) ──
  useEffect(() => {
    if (!currentUser || !isLoaded) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAlertQueue([]);
      notifiedKeysRef.current.clear();
      return;
    }

    const checkDueReminders = () => {
      const now = Date.now();
      setNowTick(now);

      const dueNotes = (notesLatestRef.current || [])
        .filter((n) => isReminderDue(n, now))
        .sort((a, b) => a.reminderAt - b.reminderAt);

      if (dueNotes.length === 0) return;

      const newlyDue = [];
      for (const n of dueNotes) {
        const key = `${n.id}:${n.reminderAt}`;
        if (!notifiedKeysRef.current.has(key)) {
          notifiedKeysRef.current.add(key);
          newlyDue.push(n);
        }
      }

      if (newlyDue.length > 0) {
        if (
          typeof document !== 'undefined' &&
          document.hidden &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            const firstTitle = getNoteReminderTitle(newlyDue[0]);
            const body =
              newlyDue.length > 1
                ? `${firstTitle} (+${newlyDue.length - 1} more due)`
                : firstTitle;
            const notif = new Notification('Cozy Notes Reminder', { body });
            notif.onclick = () => {
              window.focus();
              notif.close();
            };
          } catch {
            // Silently ignore notification errors
          }
        }
      }

      setAlertQueue((prev) => {
        const existing = new Set(prev);
        let changed = false;
        const next = [...prev];
        for (const n of dueNotes) {
          if (!existing.has(n.id)) {
            next.push(n.id);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    };

    checkDueReminders();
    const intervalId = setInterval(checkDueReminders, 12000);
    const onVisibility = () => {
      if (!document.hidden) checkDueReminders();
    };
    const onFocus = () => checkDueReminders();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [currentUser, isLoaded]);

  useEffect(() => {
    if (mascotState === 'celebrating') return;
    if (showModal) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMascotState('working');
    } else {
      setMascotState('idle');
    }
  }, [showModal, mascotState]);

  const handleSelectMood = useCallback((moodId) => {
    setMoodState((prev) => {
      if (prev.current === moodId) return prev;
      playMoodSound(moodId);
      const newHistory = [...prev.history, moodId].slice(-10);
      return { current: moodId, history: newHistory };
    });
  }, [setMoodState]);

  const toggleTimer = useCallback(() => {
    if (timerState === 'idle') {
      setTimerState('selecting');
    } else if (timerState === 'running') {
      if (window.confirm("Stop the timer?")) {
        setTimerState('idle');
        setTimeLeft(25 * 60);
      }
    }
  }, [timerState]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const bringToFront = useCallback((id) => {
    maxZIndexRef.current += 1;
    const nextZ = maxZIndexRef.current;
    setNotes((notesList) => notesList.map((n) => (n.id === id ? { ...n, zIndex: nextZ } : n)));
  }, [setNotes]);

  const handleAddNote = useCallback((title, text, colorIndex, isAi = false, extra = {}) => {
    if (!isLoaded) {
      console.warn('[App] Ignored addNote before Firestore hydration completed.');
      return;
    }

    const pos = getRandomNotePosition(viewportRef.current, boardScale);
    const rotation = (Math.random() - 0.5) * 6;
    const newNoteId = `note-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    maxZIndexRef.current += 1;
    const nextZ = maxZIndexRef.current;

    setNotes((prev) => {
      if (prev.some((n) => n.id === newNoteId)) return prev;
      const maxOrder = prev.reduce(
        (max, n, i) => Math.max(max, typeof n.mobileOrder === 'number' ? n.mobileOrder : i),
        -1
      );
      const newNote = {
        id: newNoteId,
        title,
        text,
        colorIndex,
        x: pos.x,
        y: pos.y,
        rotation,
        zIndex: nextZ,
        done: false,
        date: formatDate(),
        isAi,
        mobileOrder: maxOrder + 1,
        ...(extra.type ? { type: extra.type } : {}),
        ...(Array.isArray(extra.items) ? { items: extra.items } : {}),
        ...(typeof extra.reminderAt === 'number' && Number.isFinite(extra.reminderAt)
          ? { reminderAt: extra.reminderAt, reminderFired: Boolean(extra.reminderFired) }
          : {}),
        ...(Array.isArray(extra.images) && extra.images.length > 0
          ? { images: extra.images }
          : {}),
      };
      return [...prev, newNote];
    });
    playNewNoteSound();
    setNoteSpawnPulse((p) => p + 1);
  }, [setNotes, boardScale, isLoaded]);

  const handleToggleChecklistItem = useCallback((noteId, itemId) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId || !Array.isArray(n.items)) return n;
        return {
          ...n,
          items: n.items.map((item) =>
            item.id === itemId ? { ...item, checked: !item.checked } : item
          ),
        };
      })
    );
  }, [setNotes]);

  const handleReminderDone = useCallback((noteId) => {
    if (!isLoaded) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, done: true, reminderFired: true } : n
      )
    );
    setAlertQueue((prev) => prev.filter((id) => id !== noteId));
    setMascotState('celebrating');
    if (celebrateTimeoutRef.current) clearTimeout(celebrateTimeoutRef.current);
    celebrateTimeoutRef.current = setTimeout(() => setMascotState('idle'), 2000);
  }, [isLoaded, setNotes]);

  const handleReminderSnooze = useCallback((noteId, deltaMs) => {
    if (!isLoaded) return;
    const nextTime = Date.now() + deltaMs;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, reminderAt: nextTime, reminderFired: false } : n
      )
    );
    setAlertQueue((prev) => prev.filter((id) => id !== noteId));
  }, [isLoaded, setNotes]);

  const handleReminderDismiss = useCallback((noteId) => {
    if (!isLoaded) return;
    setNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, reminderFired: true } : n))
    );
    setAlertQueue((prev) => prev.filter((id) => id !== noteId));
  }, [isLoaded, setNotes]);

  const handleReminderOpen = useCallback((note) => {
    if (!isLoaded || !note) return;
    setNotes((prev) =>
      prev.map((n) => (n.id === note.id ? { ...n, reminderFired: true } : n))
    );
    setAlertQueue((prev) => prev.filter((id) => id !== note.id));
    setShowRemindersPopover(false);
    setEditingNote(note);
    setShowModal(true);
  }, [isLoaded, setNotes]);

  const handleClearReminder = useCallback((noteId) => {
    if (!isLoaded) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, reminderAt: null, reminderFired: false } : n
      )
    );
    setAlertQueue((prev) => prev.filter((id) => id !== noteId));
  }, [isLoaded, setNotes]);

  const handleCommitMobileOrder = useCallback((orderedIds) => {
    if (!isLoaded || !Array.isArray(orderedIds) || orderedIds.length === 0) return;
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));

    setNotes((prev) => {
      let changed = false;
      const next = prev.map((n) => {
        if (!orderMap.has(n.id)) return n;
        const nextOrder = orderMap.get(n.id);
        if (n.mobileOrder === nextOrder) return n;
        changed = true;
        // STRICTLY update mobileOrder only — never touch desktop x, y coordinates
        return { ...n, mobileOrder: nextOrder };
      });
      return changed ? next : prev;
    });
  }, [isLoaded, setNotes]);

  const cleanupCloudinaryIds = useCallback((publicIds) => {
    const ids = Array.isArray(publicIds) ? publicIds.filter(Boolean) : [];
    if (ids.length === 0 || !currentUser?.getIdToken) return;
    currentUser
      .getIdToken()
      .then((token) => deleteCloudinaryImages(ids, token))
      .catch(() => {
        // Silently ignore auth token errors so note actions never break
      });
  }, [currentUser]);

  const handleUpdateNote = useCallback((id, updatedData) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...updatedData } : n)));
    playNewNoteSound();
  }, [setNotes]);

  const handleDelete = useCallback((id) => {
    const target = notesLatestRef.current.find((n) => n.id === id);
    const publicIds = target ? extractPublicIds(target.images) : [];
    setNotes((prev) => prev.filter((n) => n.id !== id), { allowEmpty: true });
    if (publicIds.length > 0) cleanupCloudinaryIds(publicIds);
  }, [setNotes, cleanupCloudinaryIds]);

  const handleClearAll = useCallback(() => {
    if (window.confirm('Are you sure you want to delete all notes?')) {
      const allIds = notesLatestRef.current.flatMap((n) => extractPublicIds(n.images));
      setNotes([], { allowEmpty: true });
      if (allIds.length > 0) cleanupCloudinaryIds(allIds);
    }
  }, [setNotes, cleanupCloudinaryIds]);

  const handleToggleDone = useCallback((id) => {
    setNotes((prev) => {
      const note = prev.find((n) => n.id === id);
      if (note && !note.done) {
        setMascotState('celebrating');
        if (celebrateTimeoutRef.current) clearTimeout(celebrateTimeoutRef.current);
        celebrateTimeoutRef.current = setTimeout(() => { setMascotState('idle'); }, 2000);
      }
      return prev.map((n) => (n.id === id ? { ...n, done: !n.done } : n));
    });
  }, [setNotes]);

  const handleArchive = useCallback((id) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, archived: true, archivedAt: formatDate() } : n)));
  }, [setNotes]);

  const handleRestoreNote = useCallback((id) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, archived: false, done: false } : n)));
  }, [setNotes]);

  const handleDeleteArchived = useCallback((id) => {
    const target = notesLatestRef.current.find((n) => n.id === id);
    const publicIds = target ? extractPublicIds(target.images) : [];
    setNotes((prev) => prev.filter((n) => n.id !== id), { allowEmpty: true });
    if (publicIds.length > 0) cleanupCloudinaryIds(publicIds);
  }, [setNotes, cleanupCloudinaryIds]);

  const handleEditRequest = useCallback((note) => {
    setEditingNote(note);
    setShowModal(true);
  }, []);

  const handlePositionChange = useCallback((id, pos) => {
    setNotes((prev) => prev.map((n) => {
      if (n.id !== id) return n;
      let newX = Math.max(0, Math.min(pos.x, 2500 - 162));
      let newY = Math.max(0, Math.min(pos.y, 1500 - 168));
      return { ...n, x: newX, y: newY };
    }));
  }, [setNotes]);

  const handleSendBottle = useCallback((message) => {
    playSplash();
    if (bottleTimeoutRef.current) clearTimeout(bottleTimeoutRef.current);
    bottleTimeoutRef.current = setTimeout(() => {
      playChime();
      const response = getAiResponse(currentMood, message);
      handleAddNote('', response, 0, true);
    }, 10000);
  }, [currentMood, handleAddNote]);

  const activeNotes = useMemo(() => notes.filter((n) => !n.archived), [notes]);
  const archivedNotes = useMemo(() => notes.filter((n) => n.archived), [notes]);
  const doneCount = activeNotes.filter((n) => n.done).length;

  const activeReminders = useMemo(() => {
    return activeNotes
      .filter((n) => !n.done && typeof n.reminderAt === 'number' && Number.isFinite(n.reminderAt))
      .sort((a, b) => a.reminderAt - b.reminderAt);
  }, [activeNotes]);

  const validAlertQueueNotes = useMemo(() => {
    const byId = new Map(activeNotes.map((n) => [n.id, n]));
    return alertQueue
      .map((id) => byId.get(id))
      .filter((n) => n && !n.done && n.reminderAt && !n.reminderFired);
  }, [activeNotes, alertQueue]);

  const needsProfileCompletion = Boolean(
    currentUser &&
      !profileLoading &&
      (!profile?.username || Boolean(validateUsernameFormat(profile.username)) || !profile?.termsAcceptedAt)
  );

  const greetingText = useMemo(() => {
    const username = profile?.username;
    if (!username) return '';
    const hour = new Date(nowTick).getHours();
    const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    return `${part}, ${username}`;
  }, [profile?.username, nowTick]);

  const currentAlertNote = validAlertQueueNotes[0] || null;
  const currentAlertNoteId = currentAlertNote?.id || null;

  // Reset mute & 60s timeout cleanly when a different reminder enters the head of the queue
  useEffect(() => {
    if (currentAlertNoteId !== lastAlertNoteIdRef.current) {
      lastAlertNoteIdRef.current = currentAlertNoteId;
      setAlarmMuted(false);
      setAlarmTimedOut(false);
    }
  }, [currentAlertNoteId]);

  // Continuous looping reminder alarm (~2.8s) + 60s auto-stop + Lofi audio ducking
  useEffect(() => {
    const shouldRing = Boolean(currentUser && currentAlertNoteId && !alarmMuted && !alarmTimedOut);
    if (!shouldRing) {
      setLofiDucked(false);
      return;
    }

    setLofiDucked(true);
    playReminderChime();
    const repeatId = setInterval(() => {
      playReminderChime();
    }, ALARM_REPEAT_MS);

    const stopTimeoutId = setTimeout(() => {
      clearInterval(repeatId);
      setLofiDucked(false);
      setAlarmTimedOut(true);
    }, ALARM_AUTO_STOP_MS);

    return () => {
      clearInterval(repeatId);
      clearTimeout(stopTimeoutId);
      setLofiDucked(false);
    };
  }, [currentUser, currentAlertNoteId, alarmMuted, alarmTimedOut]);

  const hasActiveFilter = Boolean(
    searchQuery.trim() || filterType !== 'all' || filterColor !== null
  );

  const filteredActiveNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return activeNotes.filter((n) => {
      if (filterType === 'reminders') {
        const hasRem = !n.done && typeof n.reminderAt === 'number' && Number.isFinite(n.reminderAt);
        if (!hasRem) return false;
      } else if (filterType === 'checklist') {
        if (n.type !== 'checklist') return false;
      } else if (filterType === 'images') {
        if (!Array.isArray(n.images) || n.images.length === 0) return false;
      }

      if (filterColor !== null && n.colorIndex !== filterColor) {
        return false;
      }

      if (query) {
        const titleMatch = (n.title || '').toLowerCase().includes(query);
        const bodyMatch = stripHtmlTags(n.text).toLowerCase().includes(query);
        const checklistMatch = Array.isArray(n.items)
          ? n.items.some((it) => (it.text || '').toLowerCase().includes(query))
          : false;
        if (!titleMatch && !bodyMatch && !checklistMatch) return false;
      }

      return true;
    });
  }, [activeNotes, searchQuery, filterType, filterColor]);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setFilterType('all');
    setFilterColor(null);
  }, []);

  const handleOpenLightbox = useCallback((images, index = 0) => {
    if (!Array.isArray(images) || images.length === 0) return;
    setLightboxState({ isOpen: true, images, index });
  }, []);

  // Sort active notes for mobile view by mobileOrder (falling back to array index)
  const mobileBaseNotes = useMemo(() => {
    return filteredActiveNotes
      .map((note, idx) => ({
        note,
        order: typeof note.mobileOrder === 'number' ? note.mobileOrder : idx,
        idx,
      }))
      .sort((a, b) => (a.order !== b.order ? a.order - b.order : a.idx - b.idx))
      .map((entry) => entry.note);
  }, [filteredActiveNotes]);

  const mobileOrderedNotes = useMemo(() => {
    if (!localMobileOrder) return mobileBaseNotes;
    const byId = new Map(mobileBaseNotes.map((n) => [n.id, n]));
    const ordered = localMobileOrder.map((id) => byId.get(id)).filter(Boolean);
    // Append any newly added note not yet in local draft
    for (const n of mobileBaseNotes) {
      if (!localMobileOrder.includes(n.id)) ordered.push(n);
    }
    return ordered;
  }, [localMobileOrder, mobileBaseNotes]);

  const mobileOrderedIds = useMemo(
    () => mobileOrderedNotes.map((n) => n.id),
    [mobileOrderedNotes]
  );

  const handleMobileReorderPreview = useCallback((nextIds) => {
    localMobileOrderRef.current = nextIds;
    setLocalMobileOrder(nextIds);
  }, []);

  const handleMobileReorderEnd = useCallback(() => {
    if (hasActiveFilter) {
      localMobileOrderRef.current = null;
      setLocalMobileOrder(null);
      return;
    }
    const finalIds = localMobileOrderRef.current;
    localMobileOrderRef.current = null;
    setLocalMobileOrder(null);
    if (finalIds) {
      handleCommitMobileOrder(finalIds);
    }
  }, [handleCommitMobileOrder, hasActiveFilter]);

  const [magicalParticles, setMagicalParticles] = useState([]);
  useEffect(() => {
    if (currentMood === 'magical') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMagicalParticles([...Array(20)].map(() => ({
        width: Math.random() * 4 + 2, height: Math.random() * 4 + 2,
        top: `${Math.random() * 100}%`, left: `${Math.random() * 100}%`,
        duration: Math.random() * 3 + 2, delay: Math.random() * 5,
      })));
    }
  }, [currentMood]);

  return (
    <div className={`wallpaper w-full h-full relative overflow-hidden transition-colors duration-1000 theme-${currentMood}`}>
      <RainOverlay active={isRaining} />

      {currentMood === 'magical' && (
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
          {magicalParticles.map((p, i) => (
            <motion.div
              key={i} className="absolute bg-white rounded-full"
              style={{ width: p.width, height: p.height, top: p.top, left: p.left, boxShadow: '0 0 10px rgba(255,255,255,0.8)' }}
              animate={{ y: [0, -30, 0], opacity: [0, 0.8, 0] }}
              transition={{ duration: p.duration, repeat: Infinity, delay: p.delay }}
            />
          ))}
        </div>
      )}

      <div
        className="absolute inset-0 pointer-events-none z-0 transition-all duration-1000"
        style={{
          background: currentMood === 'rainy' ? 'radial-gradient(ellipse at 50% 10%, rgba(134,156,224,0.05) 0%, transparent 60%)' : currentMood === 'magical' ? 'radial-gradient(ellipse at 50% 50%, rgba(167,139,250,0.1) 0%, transparent 70%)' : 'radial-gradient(ellipse at 20% 15%, rgba(255,220,150,0.12) 0%, transparent 50%)',
          opacity: currentMood === 'cloudy' ? 0 : 1,
        }}
      />

      {!currentUser && !loading && <AuthScreen setMascotState={setMascotState} />}

      {/* ── RESPONSIVE Top Navigation Bar (Theme-Matched Frosted Surface) ── */}
      {currentUser && (
        <motion.nav
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 25 }}
          className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-3 py-2 md:px-6 md:py-2.5 backdrop-blur-md transition-colors duration-300"
          style={{
            background: 'var(--color-nav-bg)',
            borderBottom: '1px solid var(--color-nav-border)',
            color: 'var(--color-nav-text)',
            boxShadow: currentMood === 'magical'
              ? '0 4px 24px rgba(8, 9, 18, 0.35)'
              : '0 4px 18px rgba(45, 35, 25, 0.08)',
          }}
        >
          {/* Official Cozy Notes logo, wordmark, greeting & 4 pastel dots */}
          <div className="flex items-center gap-2 md:gap-2.5 min-w-0">
            <img
              src="/WebIcon.png"
              alt="Cozy Notes logo"
              className="h-8 w-8 object-contain rounded-lg shrink-0 select-none"
              style={{ filter: currentMood === 'magical' ? 'drop-shadow(0 2px 6px rgba(0,0,0,0.4))' : 'drop-shadow(0 2px 4px rgba(0,0,0,0.14))' }}
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2.5">
                <h1
                  className="m-0 leading-none font-['Patrick_Hand'] font-bold text-[18px] md:text-[23px] truncate max-w-[100px] md:max-w-none tracking-wide transition-colors duration-300"
                  style={{
                    color: 'var(--color-nav-text)',
                    textShadow: currentMood === 'magical' ? '0 2px 8px rgba(0,0,0,0.35)' : 'none',
                  }}
                >
                  Cozy Notes
                </h1>
                {greetingText && (
                  <span
                    className="hidden lg:inline text-xs font-semibold font-['Nunito'] truncate max-w-[200px]"
                    style={{ color: 'var(--color-nav-muted)' }}
                  >
                    {greetingText}
                  </span>
                )}
              </div>
              <div className="hidden md:flex gap-1.5 mt-1">
                {moodState.history.slice(-4).map((m, i, arr) => (
                  <div
                    key={i}
                    className={`w-1.5 h-1.5 rounded-full transition-opacity ${
                      m === 'clear'
                        ? 'bg-[#E5A93C]'
                        : m === 'rainy'
                        ? 'bg-sky-400'
                        : m === 'magical'
                        ? 'bg-pink-400'
                        : 'bg-emerald-400'
                    } ${i === arr.length - 1 ? 'opacity-100' : 'opacity-50'}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 md:gap-2.5">
            <MoodSelector currentMood={currentMood} onSelectMood={handleSelectMood} />

            {/* Clean note count aligned with board header's X/Y done progress indicator (desktop) */}
            <div
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 md:px-3 md:py-1.5 rounded-full transition-colors duration-300"
              style={{
                background: 'var(--color-pill-bg)',
                border: '1px solid var(--color-pill-border)',
                color: 'var(--color-nav-text)',
              }}
            >
              <span className="text-xs font-semibold font-['Nunito'] tabular-nums">
                {doneCount}/{activeNotes.length} done
              </span>
            </div>

            {/* Search & Filter Toggle + Compact Popover (Desktop & Mobile) */}
            <div className="relative" ref={searchPopoverRef}>
              <button
                type="button"
                onClick={() => setShowSearchPopover((v) => !v)}
                className="relative flex items-center justify-center w-8 h-8 rounded-full cursor-pointer transition-colors duration-300 touch-manipulation"
                style={{
                  background: hasActiveFilter ? '#F4CB78' : 'var(--color-pill-bg)',
                  border: hasActiveFilter
                    ? '1px solid #B45309'
                    : '1px solid var(--color-pill-border)',
                  color: hasActiveFilter ? '#2B1D0E' : 'var(--color-nav-text)',
                }}
                title="Search & filter notes"
                aria-label="Search and filter notes"
                aria-expanded={showSearchPopover}
              >
                <Search size={14} />
              </button>

              <AnimatePresence>
                {showSearchPopover && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="fixed md:absolute left-3 right-3 md:left-auto md:right-0 top-[56px] md:top-auto md:mt-2 md:w-[336px] max-w-[calc(100vw-24px)] rounded-xl backdrop-blur-md p-3 z-50"
                    style={{
                      background: 'var(--color-menu-bg)',
                      border: '1px solid var(--color-nav-border)',
                      color: 'var(--color-nav-text)',
                      boxShadow: '0 16px 36px rgba(10, 11, 20, 0.32)',
                    }}
                  >
                    {/* Search Input (text-base on mobile prevents iOS Safari auto-zoom) */}
                    <div className="relative mb-2.5">
                      <Search
                        size={14}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        style={{ color: 'var(--color-nav-muted)' }}
                      />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search notes…"
                        aria-label="Search notes"
                        className="w-full pl-8 pr-7 py-1.5 rounded-lg text-base md:text-xs font-semibold font-['Nunito'] outline-none"
                        style={{
                          background: 'var(--color-pill-bg)',
                          border: '1px solid var(--color-pill-border)',
                          color: 'var(--color-nav-text)',
                        }}
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center bg-transparent border-0 cursor-pointer"
                          style={{ color: 'var(--color-nav-muted)' }}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>

                    {/* Quick filter chips — single balanced horizontal row (no orphan wrapping) */}
                    <div className="flex items-center gap-1.5 mb-2.5">
                      {[
                        { id: 'all', label: 'All' },
                        { id: 'reminders', label: 'Reminders' },
                        { id: 'checklist', label: 'Checklist' },
                        { id: 'images', label: 'Images' },
                      ].map((chip) => {
                        const active = filterType === chip.id;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => setFilterType(chip.id)}
                            aria-pressed={active}
                            className="flex-1 text-center text-xs font-bold font-['Nunito'] px-2.5 py-1.5 rounded-full cursor-pointer border-0 touch-manipulation transition-colors whitespace-nowrap"
                            style={{
                              background: active ? '#F4CB78' : 'var(--color-pill-bg)',
                              color: active ? '#2B1D0E' : 'var(--color-nav-text)',
                            }}
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Note Color row: Color label left, 8 dots evenly spaced, Clear link right when active */}
                    <div
                      className="flex items-center gap-2 pt-2.5 border-t"
                      style={{ borderColor: 'var(--color-pill-border)' }}
                    >
                      <span
                        className="text-xs font-semibold font-['Nunito'] shrink-0"
                        style={{ color: 'var(--color-nav-muted)' }}
                      >
                        Color
                      </span>
                      <div className="flex-1 flex items-center justify-between gap-1">
                        {FILTER_NOTE_COLORS.map((c) => {
                          const active = filterColor === c.index;
                          return (
                            <button
                              key={c.index}
                              type="button"
                              onClick={() => setFilterColor((prev) => (prev === c.index ? null : c.index))}
                              title={c.label}
                              aria-label={`Filter by ${c.label}`}
                              aria-pressed={active}
                              className="w-5 h-5 rounded-full flex items-center justify-center cursor-pointer touch-manipulation p-0 shrink-0 transition-transform active:scale-90"
                              style={{
                                background: c.bg,
                                border: active ? `2px solid ${c.accent}` : `1px solid ${c.accent}70`,
                                boxShadow: active ? `0 0 0 2px ${c.bg}` : 'none',
                              }}
                            >
                              {active && (
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ background: c.accent }}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {hasActiveFilter && (
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="text-xs font-bold font-['Nunito'] bg-transparent border-0 p-0 cursor-pointer underline touch-manipulation shrink-0 whitespace-nowrap"
                          style={{ color: 'var(--color-nav-text)' }}
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {/* Active filter count line when filtering */}
                    {hasActiveFilter && (
                      <div
                        className="mt-2 text-xs font-semibold font-['Nunito'] tabular-nums text-center"
                        style={{ color: 'var(--color-nav-muted)' }}
                      >
                        Showing {filteredActiveNotes.length} of {activeNotes.length} notes
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Reminders Bell (desktop Top Bar) & shared popover */}
            <div className="relative" ref={remindersPopoverRef}>
              <button
                type="button"
                onClick={() => setShowRemindersPopover((v) => !v)}
                className="hidden md:flex relative items-center justify-center w-8 h-8 rounded-full cursor-pointer transition-colors duration-300"
                style={{
                  background: 'var(--color-pill-bg)',
                  border: '1px solid var(--color-pill-border)',
                  color: 'var(--color-nav-text)',
                }}
                title="Reminders"
                aria-label={`Reminders (${activeReminders.length} active)`}
                aria-expanded={showRemindersPopover}
              >
                <Bell size={15} />
                {activeReminders.length > 0 && (
                  <span
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-xs font-bold font-['Nunito'] tabular-nums leading-none"
                    style={{
                      background: activeReminders.some((n) => n.reminderAt <= nowTick)
                        ? '#B91C1C'
                        : '#F4CB78',
                      color: activeReminders.some((n) => n.reminderAt <= nowTick)
                        ? '#FFFFFF'
                        : '#2B1D0E',
                    }}
                  >
                    {activeReminders.length > 9 ? '9+' : activeReminders.length}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {showRemindersPopover && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-[min(320px,calc(100vw-24px))] max-h-[60vh] overflow-y-auto rounded-xl backdrop-blur-md p-2 z-50"
                    style={{
                      background: 'var(--color-menu-bg)',
                      border: '1px solid var(--color-nav-border)',
                      color: 'var(--color-nav-text)',
                      boxShadow: '0 16px 36px rgba(10, 11, 20, 0.32)',
                    }}
                  >
                    <div
                      className="flex items-center justify-between px-2 py-1.5 mb-1 border-b"
                      style={{ borderColor: 'var(--color-pill-border)' }}
                    >
                      <span className="text-xs font-bold font-['Nunito']">
                        Reminders ({activeReminders.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRemindersPopover(false)}
                        aria-label="Close reminders"
                        className="w-6 h-6 rounded-full flex items-center justify-center bg-transparent border-0 cursor-pointer"
                        style={{ color: 'var(--color-nav-muted)' }}
                      >
                        <X size={13} />
                      </button>
                    </div>

                    {activeReminders.length === 0 ? (
                      <p
                        className="text-xs font-['Nunito'] px-2 py-4 text-center m-0"
                        style={{ color: 'var(--color-nav-muted)' }}
                      >
                        No upcoming reminders.
                      </p>
                    ) : (
                      <div className="flex flex-col divide-y" style={{ borderColor: 'var(--color-pill-border)' }}>
                        {activeReminders.map((rem) => {
                          const info = formatReminderLabel(rem.reminderAt, nowTick);
                          return (
                            <div
                              key={rem.id}
                              className="flex items-start justify-between gap-2 px-2 py-2.5"
                              style={{ borderColor: 'var(--color-pill-border)' }}
                            >
                              <button
                                type="button"
                                onClick={() => handleReminderOpen(rem)}
                                className="flex-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer touch-manipulation"
                              >
                                <div
                                  className="text-xs font-bold font-['Nunito'] truncate"
                                  style={{ color: 'var(--color-nav-text)' }}
                                >
                                  {getNoteReminderTitle(rem)}
                                </div>
                                <div
                                  className="text-xs font-semibold font-['Nunito'] mt-0.5 tabular-nums"
                                  style={{
                                    color: info.isOverdue
                                      ? 'var(--color-danger-text)'
                                      : 'var(--color-nav-muted)',
                                  }}
                                >
                                  {info.label}
                                </div>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleReminderDone(rem.id)}
                                  title="Mark done"
                                  aria-label="Mark reminder done"
                                  className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer border-0 touch-manipulation"
                                  style={{
                                    background: 'var(--color-pill-bg)',
                                    color: 'var(--color-nav-text)',
                                  }}
                                >
                                  <Check size={13} strokeWidth={2.5} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleClearReminder(rem.id)}
                                  title="Clear reminder"
                                  aria-label="Clear reminder"
                                  className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer border-0 touch-manipulation"
                                  style={{
                                    background: 'var(--color-pill-bg)',
                                    color: 'var(--color-nav-muted)',
                                  }}
                                >
                                  <X size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Secondary overflow menu (desktop & mobile: Report / Feedback, Clear, Exit) */}
            <div className="relative block" ref={overflowMenuRef}>
              <button
                onClick={() => setShowOverflowMenu((v) => !v)}
                className="flex items-center justify-center w-8 h-8 rounded-full cursor-pointer transition-colors duration-300 touch-manipulation"
                style={{
                  background: 'var(--color-pill-bg)',
                  border: '1px solid var(--color-pill-border)',
                  color: 'var(--color-nav-text)',
                }}
                title="More options"
                aria-label="More options"
                aria-expanded={showOverflowMenu}
              >
                <MoreHorizontal size={15} />
              </button>
              <AnimatePresence>
                {showOverflowMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-52 rounded-xl backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.28)] p-1.5 z-50 transition-colors duration-300"
                    style={{
                      background: 'var(--color-menu-bg)',
                      border: '1px solid var(--color-nav-border)',
                      color: 'var(--color-nav-text)',
                    }}
                  >
                    {/* Mobile-only note count & Reminders entry inside ... menu */}
                    <div className="md:hidden">
                      <div
                        className="px-3 py-1.5 text-xs font-semibold font-['Nunito'] tabular-nums mb-1"
                        style={{
                          color: 'var(--color-nav-muted)',
                          borderBottom: '1px solid var(--color-pill-border)',
                        }}
                      >
                        {doneCount}/{activeNotes.length} notes done
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowOverflowMenu(false);
                          setShowRemindersPopover(true);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold font-['Nunito'] cursor-pointer border-0 bg-transparent transition-colors touch-manipulation"
                        style={{ color: 'var(--color-nav-text)' }}
                      >
                        <span className="flex items-center gap-2">
                          <Bell size={13} />
                          Reminders
                        </span>
                        {activeReminders.length > 0 && (
                          <span
                            className="text-xs font-bold px-1.5 py-0.5 rounded-full tabular-nums leading-none"
                            style={{
                              background: activeReminders.some((n) => n.reminderAt <= nowTick)
                                ? '#B91C1C'
                                : '#F4CB78',
                              color: activeReminders.some((n) => n.reminderAt <= nowTick)
                                ? '#FFFFFF'
                                : '#2B1D0E',
                            }}
                          >
                            {activeReminders.length}
                          </span>
                        )}
                      </button>
                    </div>

                    {/* Compact greeting for mobile/tablet inside ... menu */}
                    {greetingText && (
                      <div
                        className="lg:hidden px-3 py-1.5 text-xs font-bold font-['Nunito'] truncate mb-1"
                        style={{
                          color: 'var(--color-nav-text)',
                          borderBottom: '1px solid var(--color-pill-border)',
                        }}
                      >
                        {greetingText}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowOverflowMenu(false);
                        setShowProfileModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold font-['Nunito'] cursor-pointer border-0 bg-transparent transition-colors touch-manipulation"
                      style={{ color: 'var(--color-nav-text)' }}
                    >
                      <User size={13} />
                      Profile
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowOverflowMenu(false);
                        setShowReportModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold font-['Nunito'] cursor-pointer border-0 bg-transparent transition-colors touch-manipulation"
                      style={{ color: 'var(--color-nav-text)' }}
                    >
                      <MessageSquarePlus size={13} />
                      Report / Feedback
                    </button>

                    {activeNotes.length > 0 && (
                      <button
                        onClick={() => {
                          setShowOverflowMenu(false);
                          handleClearAll();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold font-['Nunito'] hover:bg-rose-500/15 cursor-pointer border-0 bg-transparent transition-colors touch-manipulation"
                        style={{ color: 'var(--color-danger-text)' }}
                      >
                        <Trash2 size={13} />
                        Clear all notes…
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setShowOverflowMenu(false);
                        logout();
                      }}
                      className="md:hidden w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold font-['Nunito'] cursor-pointer border-0 bg-transparent transition-colors touch-manipulation"
                      style={{ color: 'var(--color-nav-muted)' }}
                    >
                      <LogOut size={13} />
                      Exit
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Visually muted Exit button (desktop inline) */}
            <button
              onClick={logout}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 md:px-3 md:py-1.5 rounded-full cursor-pointer transition-all duration-300"
              style={{
                background: 'var(--color-pill-bg)',
                border: '1px solid var(--color-pill-border)',
                color: 'var(--color-nav-muted)',
              }}
              title="Sign out"
            >
              <LogOut size={13} />
              <span className="hidden md:inline text-xs font-semibold font-['Nunito']">Exit</span>
            </button>
          </div>
        </motion.nav>
      )}

      {/* ── Whiteboard ── */}
      {currentUser && (
        <div className="absolute inset-0" style={{ zIndex: 10 }}>
          <Whiteboard
            boardRef={whiteboardRef}
            viewportRef={viewportRef}
            scale={boardScale}
            setScale={setBoardScale}
            totalNotes={activeNotes.length}
            doneNotes={doneCount}
            isMobile={isMobile}
          >
            {/* Subtle active filter indicator chip above board when filtering */}
            {hasActiveFilter && (
              <div
                className="fixed left-1/2 -translate-x-1/2 top-[56px] md:top-[64px] z-30 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold font-['Nunito'] backdrop-blur-md"
                style={{
                  background: 'var(--color-menu-bg)',
                  border: '1px solid var(--color-nav-border)',
                  color: 'var(--color-nav-text)',
                  boxShadow: '0 4px 14px rgba(10, 11, 20, 0.2)',
                }}
              >
                <span className="tabular-nums">
                  Showing {filteredActiveNotes.length} of {activeNotes.length} notes
                </span>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="text-xs font-bold font-['Nunito'] bg-transparent border-0 p-0 cursor-pointer underline touch-manipulation"
                  style={{ color: 'var(--color-nav-text)' }}
                >
                  Clear
                </button>
              </div>
            )}

            {isMobile ? (
              <Reorder.Group
                axis="y"
                values={mobileOrderedIds}
                onReorder={hasActiveFilter ? () => {} : handleMobileReorderPreview}
                className="flex flex-col gap-3 list-none m-0 p-0"
              >
                <AnimatePresence>
                  {mobileOrderedNotes.map((note) => (
                    <StickyNote
                      key={note.id}
                      note={note}
                      whiteboardRef={whiteboardRef}
                      boardScale={boardScale}
                      isMobile={true}
                      disableReorder={hasActiveFilter}
                      onDelete={handleDelete}
                      onToggleDone={handleToggleDone}
                      onToggleChecklistItem={handleToggleChecklistItem}
                      onPositionChange={handlePositionChange}
                      onInteract={bringToFront}
                      onArchive={handleArchive}
                      onEditRequest={handleEditRequest}
                      onMobileDragEnd={handleMobileReorderEnd}
                      onOpenLightbox={handleOpenLightbox}
                    />
                  ))}
                </AnimatePresence>
              </Reorder.Group>
            ) : (
              <AnimatePresence>
                {filteredActiveNotes.map((note) => (
                  <StickyNote
                    key={note.id}
                    note={note}
                    whiteboardRef={whiteboardRef}
                    boardScale={boardScale}
                    isMobile={false}
                    onDelete={handleDelete}
                    onToggleDone={handleToggleDone}
                    onToggleChecklistItem={handleToggleChecklistItem}
                    onPositionChange={handlePositionChange}
                    onInteract={bringToFront}
                    onArchive={handleArchive}
                    onEditRequest={handleEditRequest}
                    onOpenLightbox={handleOpenLightbox}
                  />
                ))}
              </AnimatePresence>
            )}
          </Whiteboard>
        </div>
      )}

      {/* ── Desk Scene ── */}
      <CozyDesk
        mascotState={mascotState} mood={currentMood}
        timerMode={timerState === 'running'} timeLeft={formatTime(timeLeft)}
        onToggleTimer={toggleTimer} onSendBottle={handleSendBottle}
        archivedCount={archivedNotes.length} onOpenArchive={() => setShowArchiveModal(true)}
      />

      {/* ── New Note FAB ── */}
      {currentUser && (
        <div style={{ position: 'relative', zIndex: 35 }}>
          <NewNoteButton
            spawnPulse={noteSpawnPulse}
            onClick={() => {
              setEditingNote(null);
              setShowModal(true);
              playNewNoteSound();
            }}
          />
        </div>
      )}

      {/* ── Modals ── */}
      <AnimatePresence>
        {showModal && <NewNoteModal editNote={editingNote} onClose={() => { setShowModal(false); setEditingNote(null); }} onAdd={handleAddNote} onUpdate={handleUpdateNote} onCleanupImages={cleanupCloudinaryIds} />}
      </AnimatePresence>

      <AnimatePresence>
        {(timerState === 'selecting' || timerState === 'complete') && (
          <TimerModal mode={timerState} onClose={() => setTimerState('idle')} onStart={(seconds) => { setTimeLeft(seconds); setTimerState('running'); }} onAcknowledge={() => { setTimerState('idle'); setTimeLeft(25 * 60); }} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showArchiveModal && <ArchiveModal archivedNotes={archivedNotes} onClose={() => setShowArchiveModal(false)} onRestore={handleRestoreNote} onDeleteForever={handleDeleteArchived} />}
      </AnimatePresence>

      <ReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        currentUser={currentUser}
        currentMood={currentMood}
        username={profile?.username || ''}
      />

      {showProfileModal && (
        <ProfileModal
          key={profile?.username || 'profile'}
          isOpen={showProfileModal}
          onClose={() => setShowProfileModal(false)}
          user={currentUser}
          profile={profile}
          onProfileUpdated={refreshProfile}
          onSendPasswordReset={sendPasswordReset}
        />
      )}

      {needsProfileCompletion && (
        <ProfileCompletionModal
          user={currentUser}
          profile={profile}
          onComplete={refreshProfile}
          onSignOut={logout}
        />
      )}

      <ImageLightbox
        isOpen={lightboxState.isOpen}
        images={lightboxState.images}
        index={lightboxState.index}
        onClose={() => setLightboxState((prev) => ({ ...prev, isOpen: false }))}
        onChangeIndex={(nextIdx) => setLightboxState((prev) => ({ ...prev, index: nextIdx }))}
      />

      {/* Single Queued React Portal Reminder Alert Modal */}
      <ReminderAlertModal
        note={currentAlertNote}
        nowMs={nowTick}
        queueIndex={0}
        queueTotal={validAlertQueueNotes.length}
        isMuted={alarmMuted}
        onToggleMute={() => setAlarmMuted((m) => !m)}
        onDone={handleReminderDone}
        onSnooze={handleReminderSnooze}
        onDismiss={handleReminderDismiss}
        onOpenNote={handleReminderOpen}
      />
    </div>
  );
}