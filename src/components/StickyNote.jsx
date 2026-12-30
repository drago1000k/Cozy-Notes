import { motion, useMotionValue, animate, Reorder, useDragControls } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';
import { X, Check, Archive, Pencil, GripVertical, Clock } from 'lucide-react';
import { playCrinkle, playPop, playScribble } from '../utils/audio';
import { renderCleanNoteHtml, writeCleanSelectionToClipboard } from '../utils/sanitizeNoteHtml';
import { formatReminderLabel } from '../utils/reminderUtils';

const BOARD_MAX_X = 2500 - 162;
const BOARD_MAX_Y = 1500 - 168;
const DRAG_THRESHOLD_PX = 6;
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_DIST_PX = 20;
const EDIT_COOLDOWN_MS = 350;
const DESKTOP_CHECKLIST_PREVIEW = 5;

const NOTE_COLORS = [
  { bg: '#fef3c7', border: '#f59e0b', accent: '#92400E', pillBg: 'rgba(180, 83, 9, 0.13)', shadow: 'rgba(245,158,11,0.28)' },
  { bg: '#fce7f3', border: '#ec4899', accent: '#BE185D', pillBg: 'rgba(190, 24, 93, 0.12)', shadow: 'rgba(236,72,153,0.28)' },
  { bg: '#d1fae5', border: '#34d399', accent: '#047857', pillBg: 'rgba(4, 120, 87, 0.12)', shadow: 'rgba(52,211,153,0.28)' },
  { bg: '#dbeafe', border: '#60a5fa', accent: '#1D4ED8', pillBg: 'rgba(29, 78, 216, 0.12)', shadow: 'rgba(96,165,250,0.28)' },
  { bg: '#ede9fe', border: '#a78bfa', accent: '#6D28D9', pillBg: 'rgba(109, 40, 217, 0.12)', shadow: 'rgba(167,139,250,0.28)' },
  { bg: '#fee2e2', border: '#f87171', accent: '#B91C1C', pillBg: 'rgba(185, 28, 28, 0.12)', shadow: 'rgba(248,113,113,0.28)' },
  { bg: '#fef9c3', border: '#facc15', accent: '#92400E', pillBg: 'rgba(161, 98, 7, 0.14)', shadow: 'rgba(250,204,21,0.28)' },
  { bg: '#e0f2fe', border: '#38bdf8', accent: '#0369A1', pillBg: 'rgba(3, 105, 161, 0.12)', shadow: 'rgba(56,189,248,0.28)' },
];

export default function StickyNote({ note, boardScale = 1, isMobile = false, disableReorder = false, onDelete, onToggleDone, onToggleChecklistItem, onPositionChange, onInteract, onArchive, onEditRequest, onMobileDragEnd, onOpenLightbox }) {
  const color = NOTE_COLORS[note.colorIndex % NOTE_COLORS.length];
  const dragControls = useDragControls();
  const [isDragging, setIsDragging] = useState(false);
  const [isMobileReordering, setIsMobileReordering] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const lastTapRef = useRef({ noteId: null, time: 0, x: 0, y: 0 });
  const lastEditOpenRef = useRef(0);
  const hasDraggedRef = useRef(false);
  const isPointerDownRef = useRef(false);
  const dragStartRef = useRef({ clientX: 0, clientY: 0, startX: 0, startY: 0, scale: 1 });
  const latestPosRef = useRef({ x: note.x, y: note.y });

  // GPU-composited motion values for silky 60fps dragging with zero React re-renders per frame
  const x = useMotionValue(note.x);
  const y = useMotionValue(note.y);

  // Sync external position changes (e.g., Firestore updates) when not dragging
  useEffect(() => {
    if (isPointerDownRef.current) return;
    if (Math.abs(x.get() - note.x) < 0.5 && Math.abs(y.get() - note.y) < 0.5) return;
    latestPosRef.current = { x: note.x, y: note.y };
    const ctrlX = animate(x, note.x, { duration: 0.35, ease: 'easeOut' });
    const ctrlY = animate(y, note.y, { duration: 0.35, ease: 'easeOut' });
    return () => {
      ctrlX.stop();
      ctrlY.stop();
    };
  }, [note.x, note.y, x, y]);

  // Teal sea-glass styling for AI notes
  const isAi = note.isAi;
  const noteStyle = isAi ? {
    bg: 'rgba(204, 251, 241, 0.85)', // translucent teal
    border: '#14b8a6',
    accent: '#0F625B',
    pillBg: 'rgba(15, 98, 91, 0.13)',
    shadow: 'rgba(20, 184, 166, 0.4)'
  } : color;

  // Cooldown-guarded edit opener so native dblclick and custom double-tap never double-fire
  const openEdit = (e) => {
    if (isDragging || hasDraggedRef.current || isArchiving) return;
    const now = Date.now();
    if (now - lastEditOpenRef.current < EDIT_COOLDOWN_MS) return;
    lastEditOpenRef.current = now;
    lastTapRef.current = { noteId: null, time: 0, x: 0, y: 0 };
    if (e) e.stopPropagation();
    if (onEditRequest) onEditRequest(note);
  };

  // Unified single-source double-click / double-tap detector (NEVER opens on a single click/tap)
  const handleCardClick = (e) => {
    if (isDragging || hasDraggedRef.current || isArchiving) return;
    e.stopPropagation();

    const now = Date.now();
    const clickX = e.clientX ?? 0;
    const clickY = e.clientY ?? 0;
    const prev = lastTapRef.current;

    const isSameNote = prev.noteId === note.id;
    const isWithinTime = now - prev.time <= DOUBLE_TAP_MS;
    const isWithinDist = Math.hypot(clickX - prev.x, clickY - prev.y) <= DOUBLE_TAP_DIST_PX;

    if (isSameNote && isWithinTime && isWithinDist) {
      openEdit(e);
      return;
    }

    lastTapRef.current = { noteId: note.id, time: now, x: clickX, y: clickY };
    if (!isMobile && onInteract) onInteract(note.id);
  };

  const handleDoubleClick = (e) => {
    openEdit(e);
  };

  // Pointer-based drag accounting for board zoom scale so the note tracks the cursor 1:1.
  // IMPORTANT: Do NOT call setPointerCapture or setIsDragging on initial pointerdown,
  // otherwise clicks/dblclicks get retargeted away from the note body and swallowed.
  const handlePointerDown = (e) => {
    if (isArchiving || e.button !== 0) return;
    isPointerDownRef.current = true;
    hasDraggedRef.current = false;
    dragStartRef.current = {
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      startX: x.get(),
      startY: y.get(),
      scale: boardScale || 1,
    };
    latestPosRef.current = { x: x.get(), y: y.get() };
  };

  const handlePointerMove = (e) => {
    if (!isPointerDownRef.current) return;
    const { pointerId, clientX, clientY, startX, startY, scale } = dragStartRef.current;
    const rawDx = e.clientX - clientX;
    const rawDy = e.clientY - clientY;

    if (!hasDraggedRef.current) {
      if (Math.hypot(rawDx, rawDy) < DRAG_THRESHOLD_PX) return;
      hasDraggedRef.current = true;
      e.currentTarget.setPointerCapture?.(pointerId);
      setIsDragging(true);
      if (onInteract) onInteract(note.id);
      playCrinkle();
    }

    const nextX = Math.round(Math.max(0, Math.min(startX + rawDx / scale, BOARD_MAX_X)));
    const nextY = Math.round(Math.max(0, Math.min(startY + rawDy / scale, BOARD_MAX_Y)));
    x.set(nextX);
    y.set(nextY);
    latestPosRef.current = { x: nextX, y: nextY };
  };

  const handlePointerEnd = (e) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!hasDraggedRef.current) {
      setIsDragging(false);
      return;
    }

    setIsDragging(false);

    // Check for archive drop
    const chestZone = document.getElementById('archive-chest-zone');
    if (chestZone && note.done) {
      const rect = chestZone.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        setIsArchiving(true);
        setTimeout(() => {
          if (onArchive) onArchive(note.id);
        }, 300);
        return;
      }
    }

    // Commit final clamped coordinates ONCE on drag end
    onPositionChange(note.id, latestPosRef.current);
  };

  const BTN_SIZE = 20; // visual size; click area via padding
  const trimmedTitle = (note.title || '').trim();
  const hasTitle = Boolean(trimmedTitle || isAi);
  const isChecklist = note.type === 'checklist' && Array.isArray(note.items);
  const checklistItems = isChecklist ? note.items : [];
  const checkedCount = checklistItems.filter((it) => it.checked).length;
  const mutedTextColor = isAi ? '#0F625B' : '#5C544E';
  const bodyTextColor = isAi ? '#115e59' : '#2C1E14';
  const hasActiveReminder =
    !note.done && typeof note.reminderAt === 'number' && Number.isFinite(note.reminderAt);
  const reminderInfo = hasActiveReminder ? formatReminderLabel(note.reminderAt) : null;
  const noteImages = Array.isArray(note.images) ? note.images.filter((img) => img?.url) : [];

  const renderThumbnails = (mobile = false) => {
    if (noteImages.length === 0) return null;
    const count = noteImages.length;
    const visible = noteImages.slice(0, 3);
    const overflowCount = Math.max(0, count - 3);

    const gridClass =
      count === 1
        ? 'w-full'
        : count === 2
        ? 'grid grid-cols-2 gap-1.5 w-full'
        : 'grid grid-cols-3 gap-1.5 w-full';

    const thumbClass =
      count === 1
        ? mobile
          ? 'w-full h-32 rounded-lg'
          : 'w-full h-24 rounded-lg'
        : count === 2
        ? 'w-full aspect-[4/3] rounded-md'
        : 'w-full aspect-square rounded-md';

    return (
      <div
        className={`${gridClass} overflow-hidden ${mobile ? 'mt-2 mb-1' : 'mb-2'}`}
        style={{ position: 'relative', zIndex: 3 }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        {visible.map((img, idx) => {
          const showOverflowBadge = overflowCount > 0 && idx === 2;
          return (
            <button
              key={img.id || img.url}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                if (onOpenLightbox) onOpenLightbox(noteImages, idx);
              }}
              onDoubleClick={(e) => e.stopPropagation()}
              aria-label={
                showOverflowBadge
                  ? `View attachment ${idx + 1} and ${overflowCount} more`
                  : `View attachment ${idx + 1}`
              }
              title="View image"
              className={`relative block overflow-hidden p-0 cursor-pointer border border-black/10 touch-manipulation bg-white/40 ${thumbClass}`}
            >
              <img
                src={img.url}
                alt="Note attachment"
                loading="lazy"
                className="w-full h-full object-cover block pointer-events-none"
              />
              {showOverflowBadge && (
                <span
                  className="absolute inset-0 flex items-center justify-center text-xs font-bold font-['Nunito'] text-white pointer-events-none"
                  style={{ background: 'rgba(15, 16, 28, 0.58)' }}
                >
                  +{overflowCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const renderReminderBadge = () => {
    if (!reminderInfo) return null;
    return (
      <span
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        title={`Reminder: ${reminderInfo.fullLabel}`}
        className="inline-flex items-center gap-1 text-xs font-bold font-['Nunito'] px-2 py-0.5 rounded-full tabular-nums select-none mb-1.5 self-start"
        style={{
          color: reminderInfo.isOverdue ? '#991B1B' : noteStyle.accent,
          background: reminderInfo.isOverdue ? '#FEF2F2' : noteStyle.pillBg,
          border: reminderInfo.isOverdue
            ? '1px solid rgba(153, 27, 27, 0.28)'
            : `1px solid ${noteStyle.accent}28`,
        }}
      >
        <Clock size={12} strokeWidth={2.4} />
        {reminderInfo.label}
      </span>
    );
  };

  const renderChecklist = (maxItems = null) => {
    const visibleItems = maxItems ? checklistItems.slice(0, maxItems) : checklistItems;
    const remaining = maxItems ? Math.max(0, checklistItems.length - maxItems) : 0;

    return (
      <div className="flex flex-col gap-1.5 w-full" style={{ position: 'relative', zIndex: 2 }}>
        {visibleItems.map((item) => (
          <div
            key={item.id}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (onToggleChecklistItem) onToggleChecklistItem(note.id, item.id);
              playScribble();
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            role="checkbox"
            aria-checked={Boolean(item.checked)}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                if (onToggleChecklistItem) onToggleChecklistItem(note.id, item.id);
                playScribble();
              }
            }}
            className="flex items-start gap-2 cursor-pointer touch-manipulation select-none"
          >
            <span
              className="mt-0.5 shrink-0 flex items-center justify-center rounded-[4px]"
              style={{
                width: isMobile ? 18 : 15,
                height: isMobile ? 18 : 15,
                border: `1.5px solid ${item.checked ? mutedTextColor : noteStyle.border}`,
                background: item.checked ? mutedTextColor : 'rgba(255,255,255,0.85)',
                color: '#FFFFFF',
              }}
            >
              {item.checked && <Check size={isMobile ? 12 : 10} strokeWidth={3} />}
            </span>
            <span
              className={`font-['Patrick_Hand'] leading-snug break-words ${isMobile ? 'text-[16.5px]' : 'text-[15.5px]'}`}
              style={{
                color: item.checked ? mutedTextColor : bodyTextColor,
                textDecoration: item.checked ? 'line-through' : 'none',
              }}
            >
              {item.text}
            </span>
          </div>
        ))}
        {remaining > 0 && (
          <span
            className="text-xs font-semibold font-['Nunito'] pt-0.5"
            style={{ color: mutedTextColor }}
          >
            +{remaining} more
          </span>
        )}
      </div>
    );
  };

  // Mobile (< 768px): Reorder.Item with dedicated ⋮⋮ grip handle (never modifies desktop x, y coords)
  if (isMobile) {
    return (
      <Reorder.Item
        value={note.id}
        dragListener={false}
        dragControls={dragControls}
        onDragStart={() => setIsMobileReordering(true)}
        onDragEnd={() => {
          setIsMobileReordering(false);
          if (onMobileDragEnd) onMobileDragEnd();
        }}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="relative w-full rounded-xl overflow-hidden list-none touch-manipulation"
        style={{
          background: noteStyle.bg,
          border: `1.5px solid ${noteStyle.border}66`,
          boxShadow: isMobileReordering
            ? '0 12px 28px rgba(10, 11, 20, 0.24), 0 4px 10px rgba(10, 11, 20, 0.14)'
            : '0 4px 12px rgba(45, 30, 18, 0.1), inset 0 1px 0 rgba(255,255,255,0.85)',
          zIndex: isMobileReordering ? 50 : 1,
        }}
      >
        <div className="flex items-start">
          {/* Dedicated drag-reorder grip handle: touch-action: none + stopPropagation strictly here */}
          {disableReorder ? (
            <div className="w-3 shrink-0" aria-hidden="true" />
          ) : (
            <button
              type="button"
              aria-label="Drag to reorder note"
              title="Drag to reorder"
              onPointerDown={(e) => {
                e.stopPropagation();
                dragControls.start(e);
              }}
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              style={{
                touchAction: 'none',
                color: mutedTextColor,
              }}
              className="w-9 min-h-[44px] self-stretch shrink-0 flex items-center justify-center bg-transparent border-0 cursor-grab active:cursor-grabbing select-none p-0"
            >
              <GripVertical size={17} />
            </button>
          )}

          {/* Note body: scrolls list naturally; clean double-tap opens edit mode */}
          <div
            onClick={handleCardClick}
            onDoubleClick={handleDoubleClick}
            className="flex-1 min-w-0 pr-4 pl-0.5 pt-3.5 pb-2 cursor-pointer touch-manipulation"
          >
            {hasTitle && (
              <div
                className="font-['Patrick_Hand'] font-bold text-[19px] leading-snug mb-1.5"
                style={{
                  color: isAi ? '#0f766e' : '#2C1E14',
                  borderBottom: `1px dashed ${noteStyle.border}45`,
                  paddingBottom: 4,
                }}
              >
                {trimmedTitle || (isAi && '✨ Stranger')}
              </div>
            )}

            {renderReminderBadge()}

            {isChecklist ? (
              renderChecklist(null)
            ) : (
              <div
                onCopy={writeCleanSelectionToClipboard}
                dangerouslySetInnerHTML={{
                  __html: renderCleanNoteHtml(note.text),
                }}
                className="font-['Patrick_Hand'] text-[17px] leading-relaxed break-words whitespace-pre-wrap"
                style={{
                  color: isAi ? '#115e59' : '#342419',
                  textDecoration: note.done ? 'line-through' : 'none',
                  opacity: note.done ? 0.52 : 1,
                }}
              />
            )}

            {renderThumbnails(true)}
          </div>
        </div>

        <div className="flex items-center justify-between pl-9 pr-4 pb-2.5 pt-1">
          <div className="flex items-center gap-2">
            <span
              className="text-xs font-semibold font-['Nunito']"
              style={{ color: mutedTextColor }}
            >
              {note.date}
              {note.done ? ' · Done ✓' : ''}
            </span>
            {isChecklist && checklistItems.length > 0 && (
              <span
                className="text-xs font-bold font-['Nunito'] px-1.5 py-0.5 rounded-full tabular-nums"
                style={{
                  color: mutedTextColor,
                  background: 'rgba(255,255,255,0.68)',
                  border: `1px solid ${noteStyle.border}45`,
                }}
              >
                {checkedCount}/{checklistItems.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {note.done && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (onArchive) onArchive(note.id);
                }}
                title="Move to Archive"
                aria-label="Move to archive"
                className="w-9 h-9 rounded-full flex items-center justify-center bg-white/85 border border-amber-600/70 text-amber-700 cursor-pointer touch-manipulation"
              >
                <Archive size={15} />
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onEditRequest) onEditRequest(note);
              }}
              title="Edit note"
              aria-label="Edit note"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-white/85 cursor-pointer touch-manipulation"
              style={{ border: `1.5px solid ${noteStyle.border}88`, color: '#4A3222' }}
            >
              <Pencil size={14} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleDone(note.id);
                playScribble();
              }}
              title={note.done ? 'Unmark' : 'Mark done'}
              aria-label={note.done ? 'Unmark done' : 'Mark done'}
              className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer touch-manipulation"
              style={{
                border: `1.5px solid ${noteStyle.border}`,
                background: note.done ? noteStyle.border : 'rgba(255,255,255,0.85)',
                color: note.done ? '#FFFFFF' : noteStyle.border,
              }}
            >
              <Check size={15} strokeWidth={2.8} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(note.id);
                playPop();
              }}
              title="Delete note"
              aria-label="Delete note"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-white/85 border border-red-400 text-red-500 cursor-pointer touch-manipulation"
            >
              <X size={15} strokeWidth={2.8} />
            </button>
          </div>
        </div>
      </Reorder.Item>
    );
  }

  return (
    /* OUTER WRAPPER: strictly handles ONLY position (x/y), zIndex, and dragging.
       No whileHover, no rotate, no layout, and no CSS transitions here. */
    <motion.div
      className="touch-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onDoubleClick={handleDoubleClick}
      exit={{ scale: 0.3, opacity: 0, transition: { duration: 0.18 } }}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        x,
        y,
        width: 162,
        minHeight: 168,
        cursor: isDragging ? 'grabbing' : 'grab',
        zIndex: isDragging ? 9999 : (note.zIndex || 10),
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'none',
        willChange: isDragging ? 'transform' : 'auto',
        transition: 'none',
      }}
    >
      {/* INNER CARD WRAPPER: handles subtle resting tilt, hover lift, and shadow only. */}
      <motion.div
        initial={{ scale: 0.6, opacity: 0, rotate: note.rotation }}
        animate={
          isArchiving
            ? { scale: 0, opacity: 0, y: 0, rotate: 0 }
            : isDragging
            ? { scale: 1.04, opacity: 1, y: 0, rotate: 0 }
            : { scale: 1, opacity: 1, y: 0, rotate: note.rotation }
        }
        whileHover={!isDragging && !isArchiving ? { y: -3, scale: 1.02, rotate: 0 } : undefined}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        style={{ position: 'relative', width: '100%' }}
      >
      {/* Tape strip (pointer-events-none so clicks/dblclicks pass cleanly to the note) */}
      <div
        style={{
          position: 'absolute',
          top: -12,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 40,
          height: 16,
          background: `${noteStyle.border}30`,
          border: `1px solid ${noteStyle.border}35`,
          backdropFilter: 'blur(2px)',
          borderRadius: 3,
          zIndex: 2,
          pointerEvents: 'none',
          transition: 'none',
        }}
      />

      {/* Paper body — SINGLE click/dblclick listener so events never bubble & double-count */}
      <div
        className="paper-texture"
        onClick={handleCardClick}
        title={isAi ? "A message from afar" : "Double-click to edit"}
        style={{
          position: 'relative',
          width: '100%',
          minHeight: 168,
          borderRadius: 10,
          display: 'flex',
          flexDirection: 'column',
          padding: '18px 14px 12px',
          background: noteStyle.bg,
          border: `1.5px solid ${noteStyle.border}66`,
          boxShadow: isAi
            ? `0 0 18px ${noteStyle.shadow}, inset 0 1px 0 rgba(255,255,255,0.65), 0 8px 20px rgba(15, 40, 38, 0.16)`
            : isDragging
            ? `0 16px 32px rgba(45, 30, 18, 0.22), 0 4px 12px ${noteStyle.shadow}, inset 0 1px 0 rgba(255,255,255,0.9)`
            : `0 6px 16px rgba(45, 30, 18, 0.12), 0 2px 6px ${noteStyle.shadow}, inset 0 1px 0 rgba(255,255,255,0.9)`,
          backdropFilter: isAi ? 'blur(4px)' : 'none',
          transition: isDragging ? 'none' : 'box-shadow 0.18s ease, opacity 0.2s ease',
        }}
      >
        {/* Ruled lines */}
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              position: 'absolute', left: 12, right: 12,
              top: 54 + i * 26, height: 1,
              background: `${noteStyle.border}1e`,
              pointerEvents: 'none',
            }}
          />
        ))}

        {/* Title Header (click bubbles once to paper body handler) */}
        {hasTitle && (
          <div
            style={{
              fontFamily: "'Patrick Hand', cursive",
              fontSize: 19,
              fontWeight: 'bold',
              color: isAi ? '#0f766e' : '#2C1E14',
              borderBottom: `1.5px dashed ${noteStyle.border}55`,
              paddingBottom: 5,
              marginBottom: 6,
              lineHeight: 1.2,
              wordBreak: 'break-word',
            }}
          >
            {trimmedTitle || (isAi && "✨ Stranger")}
          </div>
        )}

        {renderReminderBadge()}

        {/* Checklist or Text content (click bubbles once to paper body handler) */}
        {isChecklist ? (
          <div style={{ flex: 1, paddingBottom: 10 }}>
            {renderChecklist(DESKTOP_CHECKLIST_PREVIEW)}
          </div>
        ) : (
          <div
            onCopy={writeCleanSelectionToClipboard}
            dangerouslySetInnerHTML={{
              __html: renderCleanNoteHtml(note.text),
            }}
            style={{
              fontFamily: "'Patrick Hand', cursive",
              fontSize: 16.5,
              lineHeight: 1.5,
              color: isAi ? '#115e59' : '#342419',
              margin: 0,
              flex: 1,
              wordBreak: 'break-word',
              whiteSpace: 'pre-wrap',
              textDecoration: note.done ? 'line-through' : 'none',
              opacity: note.done ? 0.5 : 1,
              transition: 'opacity 0.28s ease',
              paddingBottom: 10,
              position: 'relative',
              zIndex: 1,
            }}
          />
        )}

        {renderThumbnails(false)}

        {/* Footer row */}
        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            position: 'relative', zIndex: 1,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: mutedTextColor,
                fontFamily: 'Nunito, sans-serif',
              }}
            >
              {note.date}
            </span>
            {isChecklist && checklistItems.length > 0 && (
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: mutedTextColor,
                  background: 'rgba(255,255,255,0.68)',
                  border: `1px solid ${noteStyle.border}45`,
                  borderRadius: 999,
                  padding: '0px 6px',
                  lineHeight: '16px',
                  fontFamily: 'Nunito, sans-serif',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {checkedCount}/{checklistItems.length}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 4 }}>
            {/* Archive button only shown when notes are Done */}
            {note.done && (
              <motion.button
                whileHover={{ scale: 1.18, background: '#fef3c7' }}
                whileTap={{ scale: 0.88 }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { 
                  e.stopPropagation(); 
                  setIsArchiving(true);
                  setTimeout(() => { if (onArchive) onArchive(note.id); }, 300);
                }}
                title="Move to Archive"
                style={{
                  width: BTN_SIZE, height: BTN_SIZE, borderRadius: '50%', border: `1.5px solid #d97706`,
                  background: 'rgba(255,255,255,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', transition: 'background 0.18s', padding: 0,
                }}
              >
                <Archive size={10} color="#d97706" strokeWidth={3} />
              </motion.button>
            )}

            {/* Check */}
            <motion.button
              whileHover={{ scale: 1.18 }}
              whileTap={{ scale: 0.88 }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); onToggleDone(note.id); playScribble(); }}
              title={note.done ? 'Unmark' : 'Mark done'}
              style={{
                width: BTN_SIZE, height: BTN_SIZE, borderRadius: '50%',
                border: `1.5px solid ${noteStyle.border}`,
                background: note.done ? noteStyle.border : 'rgba(255,255,255,0.78)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', transition: 'background 0.18s',
                padding: 0,
              }}
            >
              <Check size={10} color={note.done ? 'white' : noteStyle.border} strokeWidth={3} />
            </motion.button>

            {/* Delete */}
            <motion.button
              whileHover={{ scale: 1.18, background: '#fee2e2' }}
              whileTap={{ scale: 0.88 }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); onDelete(note.id); playPop(); }}
              title="Delete note"
              style={{
                width: BTN_SIZE, height: BTN_SIZE, borderRadius: '50%', border: '1.5px solid #f87171',
                background: 'rgba(255,255,255,0.78)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', transition: 'background 0.18s',
                padding: 0,
              }}
            >
              <X size={10} color="#f87171" strokeWidth={3} />
            </motion.button>
          </div>
        </div>

        {/* Done stamp */}
        {note.done && (
          <motion.div
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: -12 }}
            style={{
              position: 'absolute', inset: 0, zIndex: 2,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            <span
              style={{
                fontFamily: "'Patrick Hand', cursive", fontWeight: 700, fontSize: 23,
                color: `${noteStyle.border}bb`, transform: 'rotate(-12deg)',
                border: `2px solid ${noteStyle.border}55`, padding: '2px 7px',
                borderRadius: 4, letterSpacing: 1,
              }}
            >
              ✓ Done!
            </span>
          </motion.div>
        )}

        {/* Folded corner */}
        <div
          style={{
            position: 'absolute', bottom: 0, right: 0,
            width: 0, height: 0, borderStyle: 'solid',
            borderWidth: '0 0 14px 14px',
            borderColor: `transparent transparent ${noteStyle.border}45 transparent`,
            borderBottomRightRadius: 10,
            pointerEvents: 'none',
          }}
        />
      </div>
      </motion.div>
    </motion.div>
  );
}