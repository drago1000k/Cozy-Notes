import { useState, useRef, useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
import { toggleRainSound, playSplash, playChime, playMoodSound, playAlarm, playNewNoteSound } from './utils/audio';
import { getAiResponse } from './utils/aiResponse';
import { bulkOrganizeNotes, categorizeSingleNote } from './utils/aiAssistant';
import { useAuth } from './context/AuthContext';
import { useFirestoreSync } from './hooks/useFirestoreSync';
import { LogOut, Sparkles, MoreHorizontal, Trash2 } from 'lucide-react';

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
  const { currentUser, logout } = useAuth();
  const { notes, setNotes, moodState, setMoodState, loading, isLoaded } = useFirestoreSync();

  const [showModal, setShowModal] = useState(false);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showOverflowMenu, setShowOverflowMenu] = useState(false);
  const [noteSpawnPulse, setNoteSpawnPulse] = useState(0);
  const [editingNote, setEditingNote] = useState(null);
  const [mascotState, setMascotState] = useState('idle');
  const [timerState, setTimerState] = useState('idle'); 
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const maxZIndexRef = useRef(20);
  const overflowMenuRef = useRef(null);
  
  const [boardScale, setBoardScale] = useState(1);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // ── Feature 2: Auto-Organize toggle state ──────────────────────────────────
  const [isAutoOrganize, setIsAutoOrganize] = useState(false);
  // Tracks whether a bulk-organize AI call is currently in flight
  const [isOrganizing, setIsOrganizing] = useState(false);

  const whiteboardRef = useRef(null);
  const viewportRef = useRef(null);
  const celebrateTimeoutRef = useRef(null);
  const aiTimeoutRef = useRef(null);

  // Cancel any pending delayed AI bottle reply on logout or unmount
  useEffect(() => {
    if (!currentUser && aiTimeoutRef.current) {
      clearTimeout(aiTimeoutRef.current);
      aiTimeoutRef.current = null;
    }
    return () => {
      if (aiTimeoutRef.current) {
        clearTimeout(aiTimeoutRef.current);
        aiTimeoutRef.current = null;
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
      if (e.key === 'n' && !showModal && tag !== 'TEXTAREA' && tag !== 'INPUT') {
        setShowModal(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [showModal]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (overflowMenuRef.current && !overflowMenuRef.current.contains(e.target)) {
        setShowOverflowMenu(false);
      }
    };
    if (showOverflowMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showOverflowMenu]);

  useEffect(() => {
    if (mascotState === 'celebrating') return;
    if (showModal) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMascotState('working');
    } else {
      setMascotState('idle');
    }
  }, [showModal, mascotState]);

  // ── Feature 2: Bulk-organize effect ────────────────────────────────────────
  // Fires whenever the Auto-Organize toggle is switched ON (only after Firestore hydration).
  // Safely merges only valid finite coordinates/colorIndex back into prevNotes.
  useEffect(() => {
    if (!isAutoOrganize || !isLoaded) return;

    const activeNotes = notes.filter((n) => !n.archived);
    if (activeNotes.length < 2) return; // Nothing meaningful to organize with < 2 notes

    let cancelled = false;
    setTimeout(() => setIsOrganizing(true), 0);

    bulkOrganizeNotes(activeNotes)
      .then((updates) => {
        if (cancelled) return;
        if (!Array.isArray(updates) || updates.length === 0) return;

        const validUpdates = new Map();
        for (const u of updates) {
          if (
            u &&
            typeof u.id === 'string' &&
            Number.isFinite(u.newX) &&
            Number.isFinite(u.newY) &&
            Number.isFinite(u.newColorIndex)
          ) {
            validUpdates.set(u.id, u);
          }
        }
        if (validUpdates.size === 0) return;

        setNotes((prev) => {
          let changed = false;
          const next = prev.map((n) => {
            const update = validUpdates.get(n.id);
            if (!update) return n;
            changed = true;
            return {
              ...n,
              x: update.newX,
              y: update.newY,
              colorIndex: update.newColorIndex,
            };
          });
          return changed ? next : prev;
        });
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('[Auto-Organize] bulkOrganizeNotes failed:', err);
        }
      })
      .finally(() => {
        if (!cancelled) setIsOrganizing(false);
      });

    return () => {
      cancelled = true;
    };
  // We intentionally only re-run when `isAutoOrganize` flips to true (or finishes hydrating),
  // not on every notes change, to avoid an infinite update loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAutoOrganize, isLoaded]);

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

  // ── Feature 2: Smart Insertion for New Notes ───────────────────────────────
  // When Auto-Organize is ON, the note is placed at a random position first
  // (immediate feedback), then the AI figures out where it really belongs and
  // flies the note to its correct cluster via a follow-up state update.
  const handleAddNote = useCallback((title, text, colorIndex, isAi = false) => {
    if (!isLoaded) {
      console.warn('[App] Ignored addNote before Firestore hydration completed.');
      return;
    }

    const pos = getRandomNotePosition(viewportRef.current, boardScale);
    const rotation = (Math.random() - 0.5) * 6;
    const newNoteId = `note-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    maxZIndexRef.current += 1;
    const nextZ = maxZIndexRef.current;

    const newNote = {
      id: newNoteId, title, text, colorIndex,
      x: pos.x, y: pos.y, rotation, zIndex: nextZ,
      done: false, date: formatDate(), isAi,
    };

    const existingActiveNotes = notes.filter((n) => !n.archived);

    setNotes((prev) => {
      if (prev.some((n) => n.id === newNoteId)) return prev;
      return [...prev, newNote];
    });
    playNewNoteSound();
    setNoteSpawnPulse((p) => p + 1);

    // Side effect kept outside the state updater so StrictMode won't invoke Gemini twice
    if (isAutoOrganize) {
      categorizeSingleNote(newNote, existingActiveNotes)
        .then(({ newX, newY, newColorIndex }) => {
          if (
            !Number.isFinite(newX) ||
            !Number.isFinite(newY) ||
            !Number.isFinite(newColorIndex)
          ) {
            return;
          }
          setNotes((current) => {
            if (!current.some((n) => n.id === newNoteId)) return current;
            return current.map((n) =>
              n.id === newNoteId
                ? { ...n, x: newX, y: newY, colorIndex: newColorIndex }
                : n
            );
          });
        })
        .catch((err) => {
          console.error('[Auto-Organize] categorizeSingleNote failed:', err);
        });
    }
  }, [setNotes, boardScale, isAutoOrganize, isLoaded, notes]);

  const handleUpdateNote = useCallback((id, updatedData) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...updatedData } : n)));
    playNewNoteSound();
  }, [setNotes]);

  const handleDelete = useCallback((id) => {
    setNotes((prev) => prev.filter((n) => n.id !== id), { allowEmpty: true });
  }, [setNotes]);

  const handleClearAll = useCallback(() => {
    if (window.confirm('Are you sure you want to delete all notes?')) {
      setNotes([], { allowEmpty: true });
    }
  }, [setNotes]);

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
    setNotes((prev) => prev.filter((n) => n.id !== id), { allowEmpty: true });
  }, [setNotes]);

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
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    aiTimeoutRef.current = setTimeout(() => {
      playChime();
      const response = getAiResponse(currentMood, message);
      handleAddNote('', response, 0, true);
    }, 10000);
  }, [currentMood, handleAddNote]);

  const activeNotes = notes.filter((n) => !n.archived);
  const archivedNotes = notes.filter((n) => n.archived);
  const doneCount = activeNotes.filter((n) => n.done).length;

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
          {/* Official Cozy Notes logo, wordmark & 4 pastel dots */}
          <div className="flex items-center gap-2 md:gap-2.5">
            <img
              src="/WebIcon.png"
              alt="Cozy Notes logo"
              className="h-8 w-8 object-contain rounded-lg shrink-0 select-none"
              style={{ filter: currentMood === 'magical' ? 'drop-shadow(0 2px 6px rgba(0,0,0,0.4))' : 'drop-shadow(0 2px 4px rgba(0,0,0,0.14))' }}
            />
            <div>
              <h1
                className="m-0 leading-none font-['Patrick_Hand'] font-bold text-[18px] md:text-[23px] truncate max-w-[100px] md:max-w-none tracking-wide transition-colors duration-300"
                style={{
                  color: 'var(--color-nav-text)',
                  textShadow: currentMood === 'magical' ? '0 2px 8px rgba(0,0,0,0.35)' : 'none',
                }}
              >
                Cozy Notes
              </h1>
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

            {/* ── Feature 2: Auto-Organize Toggle (desktop inline; mobile inside ... menu) ── */}
            <div
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 md:px-3 md:py-1.5 rounded-full transition-colors duration-300"
              style={{
                background: 'var(--color-pill-bg)',
                border: '1px solid var(--color-pill-border)',
              }}
            >
              <Sparkles
                size={14}
                color={isAutoOrganize ? '#D99B26' : 'var(--color-nav-muted)'}
                style={{ flexShrink: 0 }}
              />
              <span
                className="hidden md:inline text-xs font-semibold font-['Nunito'] whitespace-nowrap transition-colors duration-300"
                style={{ color: 'var(--color-nav-text)' }}
              >
                Auto-Organize
              </span>
              <button
                id="auto-organize-toggle"
                onClick={() => setIsAutoOrganize((v) => !v)}
                disabled={isOrganizing}
                title={isAutoOrganize ? 'Turn off Auto-Organize' : 'Turn on Auto-Organize (AI clusters notes semantically)'}
                aria-pressed={isAutoOrganize}
                className="relative inline-flex items-center rounded-full transition-all duration-300 focus:outline-none border-0"
                style={{
                  width: 36,
                  height: 20,
                  background: isAutoOrganize
                    ? 'linear-gradient(135deg, #F4CB78 0%, #E5A93C 100%)'
                    : 'rgba(128, 128, 128, 0.28)',
                  cursor: isOrganizing ? 'wait' : 'pointer',
                  boxShadow: isAutoOrganize
                    ? '0 0 12px rgba(244, 203, 120, 0.45), inset 0 1px 0 rgba(255,255,255,0.4)'
                    : 'inset 0 1px 2px rgba(0,0,0,0.18)',
                }}
              >
                <motion.span
                  layout
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  className="absolute rounded-full bg-[#FFFDF8] shadow"
                  style={{
                    width: 14,
                    height: 14,
                    left: isAutoOrganize ? 19 : 3,
                    top: 3,
                  }}
                />
                {isOrganizing && (
                  <motion.span
                    className="absolute inset-0 flex items-center justify-center"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  >
                    <span
                      className="rounded-full border-2 border-[#2B1D0E]/40 border-t-[#2B1D0E]"
                      style={{ width: 10, height: 10, display: 'block' }}
                    />
                  </motion.span>
                )}
              </button>
            </div>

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

            {/* Secondary overflow menu (desktop: Clear; mobile: Auto-Organize, note count, Clear, Exit) */}
            <div className={`relative ${activeNotes.length > 0 ? 'block' : 'block md:hidden'}`} ref={overflowMenuRef}>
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
                    {/* Mobile-only controls inside ... menu */}
                    <div className="md:hidden">
                      <div
                        className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold font-['Nunito']"
                        style={{ color: 'var(--color-nav-text)' }}
                      >
                        <span className="flex items-center gap-2">
                          <Sparkles size={13} color={isAutoOrganize ? '#D99B26' : 'var(--color-nav-muted)'} />
                          Auto-Organize
                        </span>
                        <button
                          onClick={() => setIsAutoOrganize((v) => !v)}
                          disabled={isOrganizing}
                          aria-pressed={isAutoOrganize}
                          className="relative inline-flex items-center rounded-full border-0 cursor-pointer"
                          style={{
                            width: 34,
                            height: 18,
                            background: isAutoOrganize
                              ? 'linear-gradient(135deg, #F4CB78 0%, #E5A93C 100%)'
                              : 'rgba(128, 128, 128, 0.28)',
                          }}
                        >
                          <span
                            className="absolute rounded-full bg-[#FFFDF8] shadow transition-all duration-200"
                            style={{ width: 12, height: 12, left: isAutoOrganize ? 19 : 3, top: 3 }}
                          />
                        </button>
                      </div>
                      <div
                        className="px-3 py-1.5 text-[11px] font-semibold font-['Nunito'] tabular-nums mb-1"
                        style={{
                          color: 'var(--color-nav-muted)',
                          borderBottom: '1px solid var(--color-pill-border)',
                        }}
                      >
                        {doneCount}/{activeNotes.length} notes done
                      </div>
                    </div>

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

      {/* ── Auto-Organize status banner ── */}
      <AnimatePresence>
        {isOrganizing && (
          <motion.div
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            className="fixed top-[58px] md:top-[64px] left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-4 py-1.5 rounded-full shadow-lg"
            style={{
              background: 'linear-gradient(135deg, #F4CB78 0%, #E5A93C 100%)',
              color: '#2B1D0E',
              fontSize: 13,
              fontWeight: 700,
              fontFamily: 'Nunito, sans-serif',
              boxShadow: '0 6px 22px rgba(244, 203, 120, 0.35)',
            }}
          >
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
            >
              ✨
            </motion.span>
            AI is organizing your notes…
          </motion.div>
        )}
      </AnimatePresence>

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
            <AnimatePresence>
              {activeNotes.map((note) => (
                <StickyNote
                  key={note.id} note={note} whiteboardRef={whiteboardRef}
                  boardScale={boardScale}
                  isMobile={isMobile}
                  onDelete={handleDelete} onToggleDone={handleToggleDone}
                  onPositionChange={handlePositionChange} onInteract={bringToFront}
                  onArchive={handleArchive} onEditRequest={handleEditRequest}
                />
              ))}
            </AnimatePresence>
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
        {showModal && <NewNoteModal editNote={editingNote} onClose={() => { setShowModal(false); setEditingNote(null); }} onAdd={handleAddNote} onUpdate={handleUpdateNote} />}
      </AnimatePresence>

      <AnimatePresence>
        {(timerState === 'selecting' || timerState === 'complete') && (
          <TimerModal mode={timerState} onClose={() => setTimerState('idle')} onStart={(seconds) => { setTimeLeft(seconds); setTimerState('running'); }} onAcknowledge={() => { setTimerState('idle'); setTimeLeft(25 * 60); }} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showArchiveModal && <ArchiveModal archivedNotes={archivedNotes} onClose={() => setShowArchiveModal(false)} onRestore={handleRestoreNote} onDeleteForever={handleDeleteArchived} />}
      </AnimatePresence>
    </div>
  );
}