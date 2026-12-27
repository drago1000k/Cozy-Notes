// Pure reminder helper utilities (UTC epoch ms <-> local datetime-local, presets, formatting).

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Converts a UTC epoch ms timestamp into a local "YYYY-MM-DDTHH:mm" string
 * suitable for <input type="datetime-local">.
 * @param {number | null | undefined} epochMs
 * @returns {string}
 */
export function toLocalDateTimeInputValue(epochMs) {
  if (typeof epochMs !== 'number' || !Number.isFinite(epochMs)) return '';
  const d = new Date(epochMs);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * Parses a local "YYYY-MM-DDTHH:mm" string into UTC epoch ms.
 * @param {string} value
 * @returns {number | null}
 */
export function fromLocalDateTimeInputValue(value) {
  if (!value || typeof value !== 'string') return null;
  const parsed = new Date(value);
  const ms = parsed.getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Computes preset reminder epoch timestamps in the user's local timezone.
 * - '15m': now + 15 minutes
 * - '1h': now + 1 hour
 * - 'tonight': today 20:00 (or tomorrow 20:00 if 20:00 has already passed)
 * - 'tomorrow': tomorrow 09:00
 *
 * @param {'15m' | '1h' | 'tonight' | 'tomorrow'} preset
 * @returns {number}
 */
export function getPresetReminderEpoch(preset) {
  const now = new Date();
  if (preset === '15m') {
    const d = new Date(now.getTime() + 15 * 60 * 1000);
    d.setSeconds(0, 0);
    return d.getTime();
  }
  if (preset === '1h') {
    const d = new Date(now.getTime() + 60 * 60 * 1000);
    d.setSeconds(0, 0);
    return d.getTime();
  }
  if (preset === 'tonight') {
    const d = new Date(now);
    d.setHours(20, 0, 0, 0);
    if (d.getTime() <= now.getTime()) {
      d.setDate(d.getDate() + 1);
    }
    return d.getTime();
  }
  // 'tomorrow' -> tomorrow 09:00
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.getTime();
}

/**
 * Formats a reminder timestamp concisely for badges and popovers.
 * @param {number} epochMs
 * @param {number} nowMs
 * @returns {{ label: string, fullLabel: string, isOverdue: boolean }}
 */
export function formatReminderLabel(epochMs, nowMs = Date.now()) {
  const d = new Date(epochMs);
  const now = new Date(nowMs);
  const isOverdue = epochMs <= nowMs;

  const timeStr = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const shortLabel = isSameDay ? timeStr : `${dateStr} ${timeStr}`;

  return {
    label: isOverdue ? `Overdue · ${shortLabel}` : shortLabel,
    fullLabel: `${dateStr} at ${timeStr}`,
    shortLabel,
    isOverdue,
  };
}

/**
 * Checks whether a note's reminder is currently due to fire.
 * @param {object} note
 * @param {number} nowMs
 * @returns {boolean}
 */
export function isReminderDue(note, nowMs = Date.now()) {
  return Boolean(
    note &&
      !note.archived &&
      !note.done &&
      typeof note.reminderAt === 'number' &&
      Number.isFinite(note.reminderAt) &&
      !note.reminderFired &&
      note.reminderAt <= nowMs
  );
}

/**
 * Returns a clean plain-text preview for a note (used in alert modal & bell popover).
 * @param {object} note
 * @returns {string}
 */
export function getNoteReminderTitle(note) {
  if (!note) return 'Untitled reminder';
  const trimmedTitle = (note.title || '').trim();
  if (trimmedTitle) return trimmedTitle;

  if (note.type === 'checklist' && Array.isArray(note.items) && note.items.length > 0) {
    const first = note.items.find((it) => it.text && it.text.trim());
    if (first) {
      const more = note.items.length > 1 ? ` (+${note.items.length - 1})` : '';
      return `${first.text.trim()}${more}`;
    }
  }

  const plain = (note.text || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

  if (!plain) return 'Sticky Note';
  return plain.length > 72 ? `${plain.slice(0, 72)}…` : plain;
}
