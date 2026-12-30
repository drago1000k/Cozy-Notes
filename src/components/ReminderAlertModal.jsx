import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, Check, Clock, ExternalLink, Volume2, VolumeX, X } from 'lucide-react';
import Fox from './Fox';
import { formatReminderLabel, getNoteReminderTitle } from '../utils/reminderUtils';

const SNOOZE_OPTIONS = [
  { label: '+5m', ms: 5 * 60 * 1000 },
  { label: '+15m', ms: 15 * 60 * 1000 },
  { label: '+1h', ms: 60 * 60 * 1000 },
];

export default function ReminderAlertModal({
  note,
  nowMs = 0,
  queueIndex = 0,
  queueTotal = 1,
  isMuted = false,
  onToggleMute,
  onDone,
  onSnooze,
  onDismiss,
  onOpenNote,
}) {
  if (typeof document === 'undefined') return null;

  const isVisible = Boolean(note);
  const formatted = note ? formatReminderLabel(note.reminderAt, nowMs) : null;
  const isLateOverdue = note ? nowMs - note.reminderAt > 60 * 1000 : false;
  const displayTitle = note ? getNoteReminderTitle(note) : '';

  return createPortal(
    <AnimatePresence>
      {isVisible && note && (
        <motion.div
          key="reminder-alert-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          style={{
            background: 'rgba(10, 11, 20, 0.52)',
            backdropFilter: 'blur(4px)',
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="reminder-alert-title"
        >
          {/* Flat single-card theme-matched modal (no nested inner cards, no colored glow shadows) */}
          <motion.div
            key={note.id}
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-[calc(100vw-24px)] max-w-[380px] rounded-2xl p-5 overflow-hidden"
            style={{
              background: 'var(--color-menu-bg)',
              border: '1px solid var(--color-nav-border)',
              color: 'var(--color-nav-text)',
              boxShadow: '0 24px 60px rgba(10, 11, 20, 0.42), 0 6px 18px rgba(10, 11, 20, 0.24)',
            }}
          >
            {/* Header row with Bell, Queue counter, and Dismiss X */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--color-pill-border)' }}>
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: '#F4CB78', color: '#2B1D0E' }}
                >
                  <Bell size={14} strokeWidth={2.5} />
                </span>
                <span className="text-sm font-bold font-['Nunito']">Reminder</span>
                {queueTotal > 1 && (
                  <span
                    className="text-xs font-bold font-['Nunito'] px-2 py-0.5 rounded-full tabular-nums"
                    style={{
                      background: 'var(--color-pill-bg)',
                      color: 'var(--color-nav-muted)',
                      border: '1px solid var(--color-pill-border)',
                    }}
                  >
                    {queueIndex + 1} of {queueTotal}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onToggleMute && (
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={isMuted ? 'Unmute alarm' : 'Mute alarm'}
                    aria-pressed={isMuted}
                    title={isMuted ? 'Muted — tap to unmute' : 'Mute alarm'}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-xs font-bold font-['Nunito'] cursor-pointer touch-manipulation border-0"
                    style={{
                      background: isMuted ? '#B91C1C' : 'var(--color-pill-bg)',
                      color: isMuted ? '#FFFFFF' : 'var(--color-nav-text)',
                    }}
                  >
                    {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                    <span>{isMuted ? 'Muted' : 'Mute'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onDismiss(note.id)}
                  aria-label="Dismiss reminder"
                  title="Dismiss"
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer border-0 touch-manipulation"
                  style={{
                    background: 'var(--color-pill-bg)',
                    color: 'var(--color-nav-text)',
                  }}
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Mascot reaction + note preview */}
            <div className="flex items-center gap-3 py-4">
              <div className="relative shrink-0 w-[64px] h-[56px] overflow-hidden flex items-end justify-center">
                <div style={{ transform: 'scale(0.42)', transformOrigin: 'bottom center' }}>
                  <Fox mascotState="wave" />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <h2
                  id="reminder-alert-title"
                  className="m-0 font-['Patrick_Hand'] font-bold text-[22px] leading-snug break-words"
                  style={{ color: 'var(--color-nav-text)' }}
                >
                  {displayTitle}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <span
                    className="inline-flex items-center gap-1 text-xs font-semibold font-['Nunito']"
                    style={{ color: 'var(--color-nav-muted)' }}
                  >
                    <Clock size={12} />
                    {formatted?.fullLabel}
                  </span>
                  {isLateOverdue && (
                    <span
                      className="text-xs font-bold font-['Nunito'] px-2 py-0.5 rounded-full"
                      style={{
                        background: '#B91C1C',
                        color: '#FFFFFF',
                      }}
                    >
                      Overdue
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Snooze row */}
            <div
              className="flex items-center justify-between gap-2 py-3 border-t border-b"
              style={{ borderColor: 'var(--color-pill-border)' }}
            >
              <span className="text-xs font-semibold font-['Nunito']" style={{ color: 'var(--color-nav-muted)' }}>
                Snooze
              </span>
              <div className="flex items-center gap-1.5">
                {SNOOZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onSnooze(note.id, opt.ms)}
                    className="text-xs font-bold font-['Nunito'] px-2.5 h-8 rounded-full cursor-pointer touch-manipulation"
                    style={{
                      background: 'var(--color-pill-bg)',
                      border: '1px solid var(--color-pill-border)',
                      color: 'var(--color-nav-text)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary action buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-3.5">
              <button
                type="button"
                onClick={() => onDone(note.id)}
                className="flex-1 min-w-[96px] inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-xs font-bold font-['Nunito'] cursor-pointer border-0 touch-manipulation"
                style={{
                  background: '#F4CB78',
                  color: '#2B1D0E',
                }}
              >
                <Check size={14} strokeWidth={2.8} />
                Done
              </button>
              <button
                type="button"
                onClick={() => onOpenNote(note)}
                className="flex-1 min-w-[96px] inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-xs font-bold font-['Nunito'] cursor-pointer touch-manipulation"
                style={{
                  background: 'var(--color-pill-bg)',
                  border: '1px solid var(--color-pill-border)',
                  color: 'var(--color-nav-text)',
                }}
              >
                <ExternalLink size={13} />
                Open Note
              </button>
              <button
                type="button"
                onClick={() => onDismiss(note.id)}
                className="w-full h-9 rounded-xl text-xs font-semibold font-['Nunito'] cursor-pointer border-0 bg-transparent touch-manipulation"
                style={{ color: 'var(--color-nav-muted)' }}
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
