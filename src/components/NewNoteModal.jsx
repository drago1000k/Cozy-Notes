import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, PenLine, Palette, Bold, Italic, Underline, Mic, MicOff, Check, Plus, Bell, ImagePlus, Loader2 } from 'lucide-react';
import { buildDictationAppend, formatDictationTranscript } from '../utils/dictationFormat';
import {
  sanitizeNoteHtml,
  plainTextToNoteHtml,
  writeCleanSelectionToClipboard,
} from '../utils/sanitizeNoteHtml';
import {
  uploadNoteImage,
  extractPublicIds,
  MAX_IMAGES_PER_NOTE,
} from '../utils/imageUpload';
import InlineDateTimePicker from './InlineDateTimePicker';
import {
  getPresetReminderEpoch,
  formatReminderLabel,
} from '../utils/reminderUtils';

const REMINDER_PRESETS = [
  { id: '15m', label: '+15m' },
  { id: '1h', label: '+1h' },
  { id: 'tonight', label: '20:00' },
  { id: 'tomorrow', label: 'Tmrw 9:00' },
];

const MAX_BODY_CHARS = 1000;
const MIC_LANG_STORAGE_KEY = 'cozyNotes_micLang';
const VALID_MIC_LANGS = ['vi-VN', 'en-US'];

function makeItemId() {
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function stripBulletPrefix(line) {
  return line.replace(/^\s*(?:[-*•])\s+/, '').trim();
}

function linesToChecklistItems(plainText) {
  const parsed = (plainText || '')
    .split('\n')
    .map(stripBulletPrefix)
    .filter(Boolean)
    .map((lineText) => ({ id: makeItemId(), text: lineText, checked: false }));
  return parsed.length > 0 ? parsed : [{ id: makeItemId(), text: '', checked: false }];
}

function checklistItemsToHtml(items) {
  return (items || [])
    .filter((it) => it.text && it.text.trim())
    .map((it) => `- ${escapeHtml(it.text.trim())}`)
    .join('<br>');
}

function htmlToPlainLines(html) {
  return (html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function getInitialMicLang() {
  try {
    const saved =
      typeof window !== 'undefined'
        ? window.localStorage.getItem(MIC_LANG_STORAGE_KEY)
        : null;
    return VALID_MIC_LANGS.includes(saved) ? saved : 'vi-VN';
  } catch {
    return 'vi-VN';
  }
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const NOTE_COLORS = [
  { bg: '#fef3c7', border: '#f59e0b', accent: '#B45309', track: 'rgba(180, 83, 9, 0.12)', label: 'Amber' },
  { bg: '#fce7f3', border: '#ec4899', accent: '#BE185D', track: 'rgba(190, 24, 93, 0.12)', label: 'Pink' },
  { bg: '#d1fae5', border: '#34d399', accent: '#047857', track: 'rgba(4, 120, 87, 0.12)', label: 'Mint' },
  { bg: '#dbeafe', border: '#60a5fa', accent: '#1D4ED8', track: 'rgba(29, 78, 216, 0.12)', label: 'Sky' },
  { bg: '#ede9fe', border: '#a78bfa', accent: '#6D28D9', track: 'rgba(109, 40, 217, 0.12)', label: 'Lavender' },
  { bg: '#fee2e2', border: '#f87171', accent: '#B91C1C', track: 'rgba(185, 28, 28, 0.12)', label: 'Rose' },
  { bg: '#fef9c3', border: '#facc15', accent: '#A16207', track: 'rgba(161, 98, 7, 0.12)', label: 'Yellow' },
  { bg: '#e0f2fe', border: '#38bdf8', accent: '#0369A1', track: 'rgba(3, 105, 161, 0.12)', label: 'Cyan' },
];

const IS_MAC =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');

export default function NewNoteModal({ onClose, onAdd, onUpdate, editNote, onCleanupImages }) {
  const [title, setTitle] = useState(editNote ? editNote.title || '' : '');
  const [text, setText] = useState(editNote ? editNote.text || '' : '');
  const [noteType, setNoteType] = useState(editNote?.type === 'checklist' ? 'checklist' : 'note');
  const [items, setItems] = useState(() => {
    if (editNote?.type === 'checklist' && Array.isArray(editNote.items) && editNote.items.length > 0) {
      return editNote.items.map((it) => ({
        id: it.id || makeItemId(),
        text: it.text || '',
        checked: Boolean(it.checked),
      }));
    }
    return [{ id: makeItemId(), text: '', checked: false }];
  });
  const [colorIndex, setColorIndex] = useState(editNote && editNote.colorIndex !== undefined ? editNote.colorIndex : 0);
  const [reminderAt, setReminderAt] = useState(
    editNote && typeof editNote.reminderAt === 'number' && Number.isFinite(editNote.reminderAt)
      ? editNote.reminderAt
      : null
  );
  const [images, setImages] = useState(() =>
    editNote && Array.isArray(editNote.images) ? editNote.images.slice(0, MAX_IMAGES_PER_NOTE) : []
  );
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageError, setImageError] = useState('');
  const [formats, setFormats] = useState({ bold: false, italic: false, underline: false });
  const [isPointerDownOnBackdrop, setIsPointerDownOnBackdrop] = useState(false);
  const [isReminderOpen, setIsReminderOpen] = useState(false);
  const [backdropNudge, setBackdropNudge] = useState(0);
  const reminderDraftRef = useRef(null);
  const fileInputRef = useRef(null);
  const sessionUploadedIdsRef = useRef(new Set());
  const didSaveRef = useRef(false);
  const [initialImageIds] = useState(
    () => new Set(editNote && Array.isArray(editNote.images) ? extractPublicIds(editNote.images) : [])
  );

  const handleCloseWithoutSave = () => {
    if (!didSaveRef.current && sessionUploadedIdsRef.current.size > 0 && onCleanupImages) {
      const orphanedIds = Array.from(sessionUploadedIdsRef.current);
      sessionUploadedIdsRef.current.clear();
      onCleanupImages(orphanedIds);
    }
    onClose();
  };

  const [initSnap] = useState(() => ({
    title: editNote ? editNote.title || '' : '',
    text: editNote ? sanitizeNoteHtml(editNote.text || '') : '',
    noteType: editNote?.type === 'checklist' ? 'checklist' : 'note',
    itemsKey: JSON.stringify(
      editNote?.type === 'checklist' && Array.isArray(editNote.items)
        ? editNote.items.map((it) => ({ text: (it.text || '').trim(), checked: Boolean(it.checked) })).filter((it) => it.text !== '')
        : []
    ),
    imagesKey: JSON.stringify(
      editNote && Array.isArray(editNote.images) ? editNote.images.map((img) => img.url) : []
    ),
    colorIndex: editNote && editNote.colorIndex !== undefined ? editNote.colorIndex : 0,
    reminderAt:
      editNote && typeof editNote.reminderAt === 'number' && Number.isFinite(editNote.reminderAt)
        ? editNote.reminderAt
        : null,
  }));

  const itemInputRefs = useRef({});
  const pendingFocusItemIdRef = useRef(null);
  const noteTypeRef = useRef(noteType);
  useEffect(() => {
    noteTypeRef.current = noteType;
  }, [noteType]);

  // Focus newly inserted or previous checklist row cleanly after render
  useEffect(() => {
    if (pendingFocusItemIdRef.current) {
      const target = itemInputRefs.current[pendingFocusItemIdRef.current];
      pendingFocusItemIdRef.current = null;
      if (target) target.focus();
    }
  }, [items, noteType]);

  // Voice-to-text states (direct browser SpeechRecognition into body only)
  const [micLang, setMicLang] = useState(getInitialMicLang);
  const [isRecording, setIsRecording] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const editorRef = useRef(null);
  const recognitionRef = useRef(null);
  const pendingRestartLangRef = useRef(null);
  // Accurate pause tracking refs (never rely on stale React state closures)
  const lastSpeechChangeRef = useRef(0);
  const lastInterimRef = useRef('');
  const pendingPauseMsRef = useRef(null);
  const hasFinalInSessionRef = useRef(false);
  const isNewSessionAppendRef = useRef(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(MIC_LANG_STORAGE_KEY, micLang);
    } catch {
      // Ignore storage quota/privacy errors
    }
  }, [micLang]);

  useEffect(() => {
    // Prefill contentEditable when opening in text mode (sanitizing any legacy highlight styles)
    if (noteType !== 'checklist' && editorRef.current && editNote) {
      const cleaned = sanitizeNoteHtml(editNote.text || '');
      editorRef.current.innerHTML = cleaned;
      setText(cleaned);
    }
    if (noteType !== 'checklist') {
      editorRef.current?.focus();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup speech recognition on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      pendingRestartLangRef.current = null;
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
  }, []);

  const updateFormats = () => {
    setFormats({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline')
    });
  };

  const handleFormat = (e, command) => {
    e.preventDefault();
    document.execCommand(command, false, null);
    if (editorRef.current) {
      setText(editorRef.current.innerHTML);
    }
    updateFormats();
  };

  const handleInput = (e) => {
    setText(e.currentTarget.innerHTML);
  };

  // Strip background-color / inline highlight styles on copy
  const handleEditorCopy = (e) => {
    writeCleanSelectionToClipboard(e);
  };

  // Strip background-color / inline highlight styles on cut & remove range cleanly
  const handleEditorCut = (e) => {
    const copied = writeCleanSelectionToClipboard(e);
    if (!copied || !editorRef.current) return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      setText(editorRef.current.innerHTML);
    }
  };

  const handleImageFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (files.length === 0) return;

    const slotsLeft = MAX_IMAGES_PER_NOTE - images.length;
    if (slotsLeft <= 0) {
      setImageError(`You can attach up to ${MAX_IMAGES_PER_NOTE} images per note.`);
      return;
    }

    setImageError('');
    setIsUploadingImage(true);
    try {
      const toUpload = files.slice(0, slotsLeft);
      const uploaded = [];
      for (const file of toUpload) {
        const entry = await uploadNoteImage(file);
        uploaded.push(entry);
      }
      if (uploaded.length > 0) {
        const newIds = extractPublicIds(uploaded);
        for (const pid of newIds) {
          sessionUploadedIdsRef.current.add(pid);
        }
        setImages((prev) => [...prev, ...uploaded].slice(0, MAX_IMAGES_PER_NOTE));
      }
      if (files.length > slotsLeft) {
        setImageError(`Only ${MAX_IMAGES_PER_NOTE} images are allowed per note.`);
      }
    } catch (err) {
      setImageError(err?.message || 'Failed to attach image.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleRemoveImage = (imgId) => {
    const target = images.find((img) => img.id === imgId);
    const pid = typeof target?.publicId === 'string' ? target.publicId.trim() : '';

    // If this was a fresh upload from the current modal session, delete it immediately
    // on Cloudinary so removing it never leaves an orphan (whether saving or canceling later).
    // Already-saved initialImageIds stay untouched until Save Changes.
    if (pid && sessionUploadedIdsRef.current.has(pid)) {
      sessionUploadedIdsRef.current.delete(pid);
      if (onCleanupImages) {
        onCleanupImages([pid]);
      }
    }

    setImages((prev) => prev.filter((img) => img.id !== imgId));
    setImageError('');
  };

  // Intercept paste: handle clipboard image files first, otherwise sanitize HTML cleanly
  const handleEditorPaste = (e) => {
    const clipboardItems = Array.from(e.clipboardData?.items || []);
    const imageFiles = clipboardItems
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter(Boolean);

    if (imageFiles.length > 0) {
      e.preventDefault();
      handleImageFiles(imageFiles);
      return;
    }

    const editor = editorRef.current;
    if (!editor) return;
    e.preventDefault();

    const htmlData = e.clipboardData?.getData('text/html') || '';
    const plainData = e.clipboardData?.getData('text/plain') || '';
    const cleanHtml = htmlData
      ? sanitizeNoteHtml(htmlData)
      : plainTextToNoteHtml(plainData);

    const sel = window.getSelection();
    const selectedLen = sel && !sel.isCollapsed ? sel.toString().length : 0;
    const currentLen = (editor.textContent || '').length - selectedLen;
    const remaining = Math.max(0, MAX_BODY_CHARS - currentLen);
    if (remaining <= 0) return;

    // Parse cleanHtml and truncate text nodes if pasted content exceeds remaining limit
    const temp = document.createElement('div');
    temp.innerHTML = cleanHtml;
    const totalPasteLen = (temp.textContent || '').length;

    const fragment = document.createDocumentFragment();
    if (totalPasteLen <= remaining) {
      while (temp.firstChild) {
        fragment.appendChild(temp.firstChild);
      }
    } else {
      const safeTruncated = (temp.textContent || plainData).slice(0, remaining);
      temp.innerHTML = plainTextToNoteHtml(safeTruncated);
      while (temp.firstChild) {
        fragment.appendChild(temp.firstChild);
      }
    }

    if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const lastNode = fragment.lastChild;
      range.insertNode(fragment);
      if (lastNode) {
        range.setStartAfter(lastNode);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    } else {
      editor.appendChild(fragment);
    }

    setText(editor.innerHTML);
  };

  const handleSwitchType = (nextType) => {
    if (nextType === noteType) return;
    if (nextType === 'checklist') {
      const currentHtml = editorRef.current?.innerHTML ?? text;
      const plain = htmlToPlainLines(currentHtml);
      const nextItems = linesToChecklistItems(plain);
      setItems(nextItems);
      setNoteType('checklist');
      pendingFocusItemIdRef.current = nextItems[nextItems.length - 1]?.id || null;
    } else {
      const joinedHtml = checklistItemsToHtml(items);
      setText(joinedHtml);
      setNoteType('note');
      requestAnimationFrame(() => {
        if (editorRef.current) {
          editorRef.current.innerHTML = joinedHtml;
          editorRef.current.focus();
        }
      });
    }
  };

  const handleChecklistItemChange = (id, value) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, text: value } : it)));
  };

  const handleChecklistItemToggle = (id) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, checked: !it.checked } : it)));
  };

  const handleChecklistAddRow = (afterIndex = null) => {
    const newId = makeItemId();
    pendingFocusItemIdRef.current = newId;
    setItems((prev) => {
      const next = [...prev];
      const insertAt = afterIndex === null ? next.length : afterIndex + 1;
      next.splice(insertAt, 0, { id: newId, text: '', checked: false });
      return next;
    });
  };

  const handleChecklistItemKeyDown = (e, idx, item) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      handleChecklistAddRow(idx);
      return;
    }
    if (e.key === 'Backspace' && item.text === '' && items.length > 1) {
      e.preventDefault();
      const prevIdx = Math.max(0, idx - 1);
      pendingFocusItemIdRef.current = items[prevIdx]?.id || null;
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      return;
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (isReminderOpen) {
        setIsReminderOpen(false);
      } else {
        handleCloseWithoutSave();
      }
    }
  };

  const cleanedChecklistItems = items
    .map((it) => ({ ...it, text: (it.text || '').trim() }))
    .filter((it) => it.text !== '');

  const hasTextContent = text.replace(/<[^>]*>/g, '').trim() !== '';
  const hasChecklistContent = cleanedChecklistItems.length > 0;
  const canSubmit =
    noteType === 'checklist'
      ? hasChecklistContent || title.trim() !== ''
      : hasTextContent || title.trim() !== '';

  const handleSubmit = () => {
    if (!canSubmit) return;

    // Auto-commit pending inline Reminder picker draft if user clicked Pin/Save directly
    const effectiveReminderAt =
      isReminderOpen &&
      typeof reminderDraftRef.current === 'number' &&
      Number.isFinite(reminderDraftRef.current)
        ? reminderDraftRef.current
        : reminderAt;

    // Preserve reminderFired if editing without changing the timestamp;
    // reset to false when setting a new reminder or clearing it.
    const reminderChanged = (editNote?.reminderAt ?? null) !== (effectiveReminderAt ?? null);
    const nextReminderFired =
      effectiveReminderAt === null
        ? false
        : reminderChanged
        ? false
        : Boolean(editNote?.reminderFired);

    // Non-intrusively request browser Notification permission when saving a reminder
    if (
      effectiveReminderAt !== null &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      try {
        Notification.requestPermission?.().catch(() => {});
      } catch {
        // Ignore unsupported/denied notification errors silently
      }
    }

    const reminderPayload = {
      reminderAt: effectiveReminderAt ?? null,
      reminderFired: nextReminderFired,
      images,
    };

    const finalImageIds = new Set(extractPublicIds(images));
    const toDelete = Array.from(
      new Set([...initialImageIds, ...sessionUploadedIdsRef.current])
    ).filter((pid) => !finalImageIds.has(pid));

    // Clear session uploads before closing so unmount/close cleanup never deletes saved images
    sessionUploadedIdsRef.current.clear();
    didSaveRef.current = true;

    if (toDelete.length > 0 && onCleanupImages) {
      onCleanupImages(toDelete);
    }

    if (noteType === 'checklist') {
      const summaryText = cleanedChecklistItems.map((it) => `- ${it.text}`).join('\n');
      if (editNote && onUpdate) {
        onUpdate(editNote.id, {
          title: title.trim(),
          text: summaryText,
          colorIndex,
          type: 'checklist',
          items: cleanedChecklistItems,
          ...reminderPayload,
        });
      } else if (onAdd) {
        onAdd(title.trim(), summaryText, colorIndex, false, {
          type: 'checklist',
          items: cleanedChecklistItems,
          ...reminderPayload,
        });
      }
      onClose();
      return;
    }

    const finalText = sanitizeNoteHtml(editorRef.current?.innerHTML || '');
    if (editNote && onUpdate) {
      onUpdate(editNote.id, {
        title: title.trim(),
        text: finalText,
        colorIndex,
        type: 'note',
        items: [],
        ...reminderPayload,
      });
    } else if (onAdd) {
      onAdd(title.trim(), finalText, colorIndex, false, {
        type: 'note',
        items: [],
        ...reminderPayload,
      });
    }
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      handleSubmit();
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (isReminderOpen) {
        setIsReminderOpen(false);
      } else {
        handleCloseWithoutSave();
      }
    }
  };

  // ── Direct Non-AI Voice-to-Text (appends finalized speech into body ONLY) ───
  const startRecognition = (lang) => {
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setVoiceError('Voice dictation is not supported in this browser.');
      return;
    }

    const safeLang = VALID_MIC_LANGS.includes(lang) ? lang : 'vi-VN';
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = safeLang;

    recognition.onstart = () => {
      if (recognitionRef.current !== recognition) return;
      setIsRecording(true);
      setInterimTranscript('');
    };

    recognition.onend = () => {
      const nextLang = pendingRestartLangRef.current;
      if (nextLang) {
        pendingRestartLangRef.current = null;
        startRecognition(nextLang);
        return;
      }
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setIsRecording(false);
        setInterimTranscript('');
      }
    };

    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      if (event.error !== 'aborted') {
        pendingRestartLangRef.current = null;
        setIsRecording(false);
        setInterimTranscript('');
        setVoiceError(`Microphone error: ${event.error}. Please check permissions.`);
      }
    };

    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) {
          finalChunk += transcript + ' ';
        } else {
          interimChunk += transcript;
        }
      }

      const trimmedInterim = interimChunk.trim();
      setInterimTranscript(trimmedInterim);

      // Track real silence accurately using interim speech deltas.
      // Do NOT overwrite lastSpeechChangeRef when isFinal arrives.
      if (trimmedInterim && trimmedInterim !== lastInterimRef.current) {
        const now = Date.now();
        // Lock in silence duration ONCE when a new utterance begins after a previous final chunk
        if (
          hasFinalInSessionRef.current &&
          pendingPauseMsRef.current === null &&
          lastSpeechChangeRef.current > 0
        ) {
          pendingPauseMsRef.current = now - lastSpeechChangeRef.current;
        }
        lastSpeechChangeRef.current = now;
        lastInterimRef.current = trimmedInterim;
      }

      const cleanedFinal = finalChunk.trim();
      if (cleanedFinal) {
        if (noteTypeRef.current === 'checklist') {
          // Checklist mode: format spoken punctuation, split on explicit newlines,
          // strip leading "- ", and NEVER insert trailing ". " on pauses between items.
          const formatted = formatDictationTranscript(cleanedFinal, safeLang);
          const newLines = formatted
            .split('\n')
            .map(stripBulletPrefix)
            .filter(Boolean);

          if (newLines.length > 0) {
            setItems((prev) => {
              const isOnlyEmptyStarter = prev.length === 1 && prev[0].text.trim() === '';
              const base = isOnlyEmptyStarter ? [] : prev;
              const appended = newLines.map((lineText) => ({
                id: makeItemId(),
                text: lineText,
                checked: false,
              }));
              return [...base, ...appended];
            });
          }
        } else if (editorRef.current) {
          const existingHtml = editorRef.current.innerHTML || '';
          const existingPlain = htmlToPlainLines(existingHtml);

          const pauseMs = pendingPauseMsRef.current;
          const isNewSessionAppend = isNewSessionAppendRef.current;
          const isSeparateFinalChunk = hasFinalInSessionRef.current;

          const { prefix, chunk, trimTrailingSpaces } = buildDictationAppend(
            existingPlain,
            cleanedFinal,
            {
              lang: safeLang,
              isNewSessionAppend,
              pauseMs,
              isSeparateFinalChunk,
            }
          );

          if (chunk) {
            const baseHtml = trimTrailingSpaces
              ? existingHtml.replace(/(?:&nbsp;|[ \t])+$/g, '')
              : existingHtml;
            const formattedHtml = escapeHtml(prefix + chunk).replace(/\n/g, '<br>');
            const updatedHtml = baseHtml + formattedHtml;
            editorRef.current.innerHTML = updatedHtml;
            setText(updatedHtml);
            hasFinalInSessionRef.current = true;
          }
        }

        // Reset consumed per-utterance pause refs (do NOT overwrite lastSpeechChangeRef)
        pendingPauseMsRef.current = null;
        isNewSessionAppendRef.current = false;
        lastInterimRef.current = '';
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsRecording(false);
      setInterimTranscript('');
      setVoiceError('Could not start voice dictation. Please try again.');
    }
  };

  const handleVoiceToggle = () => {
    setVoiceError('');

    if (isRecording) {
      pendingRestartLangRef.current = null;
      recognitionRef.current?.stop();
      setInterimTranscript('');
      return;
    }

    const existingPlain = htmlToPlainLines(editorRef.current?.innerHTML || '').trim();
    isNewSessionAppendRef.current = existingPlain.length > 0;
    pendingPauseMsRef.current = null;
    hasFinalInSessionRef.current = false;
    lastInterimRef.current = '';
    lastSpeechChangeRef.current = 0;
    startRecognition(micLang);
  };

  const handleMicLangChange = (nextLang) => {
    if (!VALID_MIC_LANGS.includes(nextLang) || nextLang === micLang) return;
    setVoiceError('');
    setMicLang(nextLang);

    // If recording is active, cleanly stop & restart with the new language
    // without clearing or duplicating already-appended body text.
    if (isRecording && recognitionRef.current) {
      setInterimTranscript('');
      pendingRestartLangRef.current = nextLang;
      recognitionRef.current.stop();
    }
  };

  const color = NOTE_COLORS[colorIndex];

  // Track whether the user has unsaved edits so backdrop clicks never silently discard work
  const currentItemsKey = JSON.stringify(
    noteType === 'checklist'
      ? cleanedChecklistItems.map((it) => ({ text: it.text, checked: Boolean(it.checked) }))
      : []
  );
  const currentImagesKey = JSON.stringify(images.map((img) => img.url));
  const currentTextSanitized = noteType === 'note' ? sanitizeNoteHtml(text) : '';
  const isDirty =
    title !== initSnap.title ||
    colorIndex !== initSnap.colorIndex ||
    noteType !== initSnap.noteType ||
    currentImagesKey !== initSnap.imagesKey ||
    (reminderAt ?? null) !== (initSnap.reminderAt ?? null) ||
    (noteType === 'checklist'
      ? currentItemsKey !== initSnap.itemsKey
      : currentTextSanitized !== initSnap.text);

  const reminderSummary =
    reminderAt !== null ? formatReminderLabel(reminderAt) : null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            setIsPointerDownOnBackdrop(true);
          } else {
            setIsPointerDownOnBackdrop(false);
          }
        }}
        onPointerUp={(e) => {
          if (e.target === e.currentTarget && isPointerDownOnBackdrop) {
            if (isDirty || isReminderOpen) {
              // Never silently discard edits or exit while reminder editor is open
              setBackdropNudge((n) => n + 1);
            } else {
              handleCloseWithoutSave();
            }
          }
          setIsPointerDownOnBackdrop(false);
        }}
      >
        <motion.div
          initial={{ scale: 0.7, opacity: 0, y: 40, rotate: -5 }}
          animate={{ scale: 1, opacity: 1, y: 0, rotate: 0 }}
          exit={{ scale: 0.7, opacity: 0, y: 40, rotate: 5 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className="relative w-[calc(100vw-24px)] max-w-[360px]"
        >
          {/* Tape strip */}
          <div
            className="absolute left-1/2 -translate-x-1/2 rounded-sm z-10 pointer-events-none"
            style={{
              top: -14,
              width: 60,
              height: 18,
              background: 'rgba(255,255,255,0.65)',
              border: `1.5px solid ${color.border}55`,
              backdropFilter: 'blur(4px)',
            }}
          />

          {/* Single cohesive pastel modal surface */}
          <div
            className="relative rounded-xl overflow-y-auto max-h-[85dvh]"
            style={{
              background: color.bg,
              border: `1.5px solid ${color.accent}38`,
              boxShadow: '0 20px 50px rgba(15, 16, 28, 0.32), 0 6px 16px rgba(15, 16, 28, 0.18)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-4 py-2.5"
              style={{
                borderBottom: `1px solid ${color.accent}22`,
              }}
            >
              <div className="flex items-center gap-2">
                <PenLine size={16} color={color.accent} />
                <span
                  className="font-handwriting font-bold text-lg"
                  style={{ color: color.accent }}
                >
                  {editNote ? 'Edit Sticky Note' : 'New Sticky Note'}
                </span>
              </div>
              <motion.button
                whileHover={{ scale: 1.08, rotate: 90 }}
                whileTap={{ scale: 0.92 }}
                onClick={handleCloseWithoutSave}
                aria-label="Close modal"
                className="rounded-full flex items-center justify-center touch-manipulation"
                style={{
                  width: 28,
                  height: 28,
                  background: 'rgba(255,255,255,0.72)',
                  border: `1.5px solid ${color.accent}40`,
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                }}
              >
                <X size={14} color={color.accent} strokeWidth={2.5} />
              </motion.button>
            </div>

            {/* Editor Section */}
            <div className="px-4 pt-3.5 pb-2.5">
              {/* Slim Text | Checklist segmented toggle cleanly centered above editor */}
              <div className="flex justify-center mb-2.5">
                <div
                  role="group"
                  aria-label="Note type"
                  className="inline-flex items-center w-full rounded-full p-0.5"
                  style={{
                    background: color.track,
                    border: `1px solid ${color.accent}28`,
                  }}
                >
                  {[
                    { id: 'note', label: 'Text' },
                    { id: 'checklist', label: 'Checklist' },
                  ].map((opt) => {
                    const active = noteType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSwitchType(opt.id)}
                        aria-pressed={active}
                        className="flex-1 text-xs font-bold font-['Nunito'] py-1 px-3 rounded-full cursor-pointer border-0 transition-colors touch-manipulation"
                        style={{
                          background: active ? color.accent : 'transparent',
                          color: active ? '#FFFFFF' : color.accent,
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Flat open editor area sitting directly on the modal's pastel surface (no nested card) */}
              <div className="relative">
                {/* Title Input (min 16px on mobile to prevent iOS Safari auto-zoom) */}
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Note Title..."
                  className="w-full font-handwriting text-base md:text-xl font-bold outline-none bg-transparent relative z-10"
                  style={{
                    color: '#2C1E14',
                    caretColor: color.accent,
                    padding: '6px 2px 7px',
                    borderBottom: `1px solid ${color.accent}28`,
                  }}
                />

                {/* Single balanced toolbar row (never wraps on 320px+ inner width) */}
                <div
                  className="flex items-center justify-between gap-2 py-2 relative z-10"
                  style={{ borderBottom: `1px solid ${color.accent}22` }}
                >
                  {/* Left: B I U in Text mode; subtle label in Checklist mode */}
                  <div className="flex items-center gap-1 min-w-0">
                    {noteType === 'note' ? (
                      <>
                        <button
                          type="button"
                          onPointerDown={(e) => handleFormat(e, 'bold')}
                          className="w-7 h-7 rounded-md flex items-center justify-center transition-colors touch-manipulation cursor-pointer border-0"
                          style={{
                            background: formats.bold ? color.track : 'transparent',
                          }}
                          title="Bold"
                          aria-label="Bold"
                        >
                          <Bold size={14} color={color.accent} />
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => handleFormat(e, 'italic')}
                          className="w-7 h-7 rounded-md flex items-center justify-center transition-colors touch-manipulation cursor-pointer border-0"
                          style={{
                            background: formats.italic ? color.track : 'transparent',
                          }}
                          title="Italic"
                          aria-label="Italic"
                        >
                          <Italic size={14} color={color.accent} />
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => handleFormat(e, 'underline')}
                          className="w-7 h-7 rounded-md flex items-center justify-center transition-colors touch-manipulation cursor-pointer border-0"
                          style={{
                            background: formats.underline ? color.track : 'transparent',
                          }}
                          title="Underline"
                          aria-label="Underline"
                        >
                          <Underline size={14} color={color.accent} />
                        </button>
                      </>
                    ) : (
                      <span
                        className="text-xs font-semibold font-['Nunito'] px-1"
                        style={{ color: color.accent }}
                      >
                        Items
                      </span>
                    )}
                  </div>

                  {/* Right: Image attach + Mic button + compact VI | EN pill */}
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        handleImageFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <motion.button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingImage || images.length >= MAX_IMAGES_PER_NOTE}
                      whileHover={
                        !isUploadingImage && images.length < MAX_IMAGES_PER_NOTE
                          ? { scale: 1.08 }
                          : undefined
                      }
                      whileTap={
                        !isUploadingImage && images.length < MAX_IMAGES_PER_NOTE
                          ? { scale: 0.92 }
                          : undefined
                      }
                      title={
                        images.length >= MAX_IMAGES_PER_NOTE
                          ? `Max ${MAX_IMAGES_PER_NOTE} images attached`
                          : 'Attach image (or Ctrl+V)'
                      }
                      aria-label="Attach image"
                      className="rounded-full flex items-center justify-center transition-colors touch-manipulation"
                      style={{
                        background: color.track,
                        border: `1px solid ${color.accent}28`,
                        cursor:
                          isUploadingImage || images.length >= MAX_IMAGES_PER_NOTE
                            ? 'not-allowed'
                            : 'pointer',
                        opacity:
                          isUploadingImage || images.length >= MAX_IMAGES_PER_NOTE ? 0.45 : 1,
                        width: 28,
                        height: 28,
                      }}
                    >
                      {isUploadingImage ? (
                        <Loader2 size={14} color={color.accent} className="animate-spin" />
                      ) : (
                        <ImagePlus size={14} color={color.accent} />
                      )}
                    </motion.button>

                    <motion.button
                      type="button"
                      onClick={handleVoiceToggle}
                      disabled={!speechSupported}
                      whileHover={speechSupported ? { scale: 1.08 } : undefined}
                      whileTap={speechSupported ? { scale: 0.92 } : undefined}
                      title={
                        !speechSupported
                          ? 'Voice dictation not supported in this browser'
                          : isRecording
                          ? 'Stop recording'
                          : noteType === 'checklist'
                          ? 'Dictate checklist items'
                          : 'Dictate into note body'
                      }
                      aria-label={isRecording ? 'Stop recording' : 'Start voice dictation'}
                      className="rounded-full relative flex items-center justify-center transition-colors touch-manipulation"
                      style={{
                        background: isRecording ? 'rgba(220,38,38,0.12)' : color.track,
                        border: isRecording
                          ? '1.5px solid rgba(220,38,38,0.5)'
                          : `1px solid ${color.accent}28`,
                        cursor: speechSupported ? 'pointer' : 'not-allowed',
                        opacity: speechSupported ? 1 : 0.45,
                        width: 28,
                        height: 28,
                      }}
                    >
                      {isRecording && (
                        <motion.span
                          className="absolute inset-0 rounded-full"
                          animate={{ scale: [1, 1.45, 1], opacity: [0.55, 0, 0.55] }}
                          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                          style={{ background: 'rgba(220,38,38,0.28)' }}
                        />
                      )}

                      {isRecording ? (
                        <MicOff size={14} color="#B91C1C" />
                      ) : (
                        <Mic size={14} color={color.accent} />
                      )}
                    </motion.button>

                    <div
                      role="group"
                      aria-label="Voice dictation language"
                      className="inline-flex items-center rounded-full p-0.5 shrink-0"
                      style={{
                        background: color.track,
                        border: `1px solid ${color.accent}28`,
                      }}
                    >
                      {[
                        { code: 'vi-VN', label: 'VI', title: 'Vietnamese (vi-VN)' },
                        { code: 'en-US', label: 'EN', title: 'English (en-US)' },
                      ].map((opt) => {
                        const active = micLang === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => handleMicLangChange(opt.code)}
                            disabled={!speechSupported}
                            title={opt.title}
                            aria-pressed={active}
                            className="text-xs font-bold font-['Nunito'] px-2 h-6 min-w-[30px] rounded-full border-0 transition-colors touch-manipulation"
                            style={{
                              background: active ? color.accent : 'transparent',
                              color: active ? '#FFFFFF' : color.accent,
                              opacity: speechSupported ? 1 : 0.45,
                              cursor: speechSupported ? 'pointer' : 'not-allowed',
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Listening status bar (shown only while actively recording so toolbar stays single-row) */}
                <AnimatePresence>
                  {isRecording && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="px-3.5 pt-1.5 text-xs font-semibold flex items-center gap-1.5"
                      style={{ color: '#B91C1C' }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B91C1C] animate-pulse" />
                      Listening…
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Checklist editor OR ContentEditable body (min 16px on mobile to prevent iOS Safari auto-zoom) */}
                {noteType === 'checklist' ? (
                  <div
                    className="py-2.5 px-0.5 min-h-[112px] flex flex-col gap-2 relative z-10"
                    style={{ borderBottom: `1px solid ${color.accent}22` }}
                  >
                    {items.map((item, idx) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleChecklistItemToggle(item.id)}
                          aria-label={item.checked ? 'Uncheck item' : 'Check item'}
                          aria-checked={item.checked}
                          role="checkbox"
                          className="shrink-0 w-5 h-5 rounded-[5px] flex items-center justify-center cursor-pointer touch-manipulation"
                          style={{
                            border: `1.5px solid ${item.checked ? color.accent : `${color.accent}88`}`,
                            background: item.checked ? color.accent : 'rgba(255,255,255,0.9)',
                            color: '#FFFFFF',
                          }}
                        >
                          {item.checked && <Check size={12} strokeWidth={3} />}
                        </button>
                        <input
                          ref={(el) => {
                            if (el) itemInputRefs.current[item.id] = el;
                            else delete itemInputRefs.current[item.id];
                          }}
                          value={item.text}
                          onChange={(e) => handleChecklistItemChange(item.id, e.target.value)}
                          onKeyDown={(e) => handleChecklistItemKeyDown(e, idx, item)}
                          placeholder="Checklist item…"
                          className="flex-1 min-w-0 font-handwriting text-base md:text-lg bg-transparent outline-none"
                          style={{
                            color: item.checked ? '#524943' : '#2C1E14',
                            textDecoration: item.checked ? 'line-through' : 'none',
                            caretColor: color.accent,
                          }}
                        />
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setItems((prev) => prev.filter((it) => it.id !== item.id))
                            }
                            aria-label="Remove item"
                            className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center bg-transparent border-0 cursor-pointer touch-manipulation"
                            style={{ color: '#524943' }}
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleChecklistAddRow(null)}
                      className="self-start inline-flex items-center gap-1 mt-1 px-2.5 py-1 rounded-full text-xs font-bold font-['Nunito'] cursor-pointer touch-manipulation"
                      style={{
                        background: color.track,
                        border: `1px solid ${color.accent}35`,
                        color: color.accent,
                      }}
                    >
                      <Plus size={12} strokeWidth={2.5} />
                      Add item
                    </button>
                  </div>
                ) : (
                  <div
                    ref={editorRef}
                    contentEditable
                    onInput={handleInput}
                    onCopy={handleEditorCopy}
                    onCut={handleEditorCut}
                    onPaste={handleEditorPaste}
                    onKeyDown={handleKeyDown}
                    onKeyUp={updateFormats}
                    onMouseUp={updateFormats}
                    className="w-full font-handwriting text-base md:text-lg outline-none bg-transparent relative z-10"
                    style={{
                      color: '#2C1E14',
                      caretColor: color.accent,
                      padding: '10px 2px 12px',
                      minHeight: 112,
                      lineHeight: '28px',
                      wordBreak: 'break-word',
                      borderBottom: `1px solid ${color.accent}22`,
                    }}
                    data-placeholder="What's on your mind?..."
                  />
                )}

                {/* Muted live preview for interim speech results */}
                {isRecording && interimTranscript && (
                  <p
                    className="px-3.5 pb-2.5 text-xs italic relative z-10"
                    style={{ color: '#524943' }}
                  >
                    {interimTranscript}…
                  </p>
                )}
              </div>

              {/* Brief one-line helper hint when mic is active */}
              {isRecording && (
                <p
                  className="text-xs mt-1.5 px-1"
                  style={{ color: '#524943' }}
                >
                  {micLang === 'vi-VN'
                    ? 'Nói "dấu phẩy", "dấu chấm", "xuống dòng", "gạch đầu dòng"…'
                    : 'Say "comma", "period", "new line", "bullet point"…'}
                </p>
              )}

              {/* Voice error message */}
              <AnimatePresence>
                {voiceError && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="text-xs mt-1 px-1"
                    style={{ color: '#B91C1C' }}
                  >
                    ⚠ {voiceError}
                  </motion.p>
                )}
              </AnimatePresence>

              {/* Compact attached image thumbnail strip (flat on modal pastel surface) */}
              {(images.length > 0 || isUploadingImage || imageError) && (
                <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${color.accent}18` }}>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className="text-xs font-semibold font-['Nunito']"
                      style={{ color: color.accent }}
                    >
                      Images ({images.length}/{MAX_IMAGES_PER_NOTE})
                    </span>
                    {isUploadingImage && (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-semibold font-['Nunito']"
                        style={{ color: '#524943' }}
                      >
                        <Loader2 size={12} className="animate-spin" />
                        Uploading…
                      </span>
                    )}
                  </div>
                  {images.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {images.map((img) => (
                        <div
                          key={img.id || img.url}
                          className="relative shrink-0 w-14 h-14 rounded-lg overflow-hidden"
                          style={{ border: `1px solid ${color.accent}35` }}
                        >
                          <img
                            src={img.url}
                            alt="Note attachment preview"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(img.id)}
                            aria-label="Remove image"
                            title="Remove image"
                            className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full flex items-center justify-center border-0 cursor-pointer touch-manipulation"
                            style={{
                              background: 'rgba(15, 16, 28, 0.72)',
                              color: '#FFFFFF',
                            }}
                          >
                            <X size={11} strokeWidth={2.8} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {imageError && (
                    <p
                      className="text-xs font-semibold font-['Nunito'] mt-1 m-0"
                      style={{ color: '#991B1B' }}
                    >
                      ⚠ {imageError}
                    </p>
                  )}
                </div>
              )}

              {/* Character count (text mode) or item count (checklist mode) */}
              <div className="flex justify-end items-center mt-1.5">
                {noteType === 'checklist' ? (
                  <p className="text-right text-xs font-semibold tabular-nums" style={{ color: '#524943' }}>
                    {cleanedChecklistItems.filter((it) => it.checked).length}/{cleanedChecklistItems.length} checked
                  </p>
                ) : (
                  <p
                    className="text-right text-xs font-semibold tabular-nums"
                    style={{
                      color:
                        text.replace(/<[^>]*>/g, '').length > MAX_BODY_CHARS
                          ? '#B91C1C'
                          : '#524943',
                    }}
                  >
                    {text.replace(/<[^>]*>/g, '').length}/{MAX_BODY_CHARS}
                  </p>
                )}
              </div>
            </div>

            {/* Collapsible Reminder section (flat on modal pastel surface — NO nested card) */}
            <div
              className="px-4 py-2.5"
              style={{ borderTop: `1px solid ${color.accent}22` }}
            >
              {!isReminderOpen ? (
                reminderAt === null ? (
                  <button
                    type="button"
                    onClick={() => setIsReminderOpen(true)}
                    className="w-full flex items-center gap-1.5 text-xs font-bold font-['Nunito'] bg-transparent border-0 p-0 cursor-pointer touch-manipulation"
                    style={{ color: color.accent }}
                  >
                    <Bell size={13} />
                    Add reminder
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-bold font-['Nunito'] min-w-0 truncate"
                      style={{ color: color.accent }}
                    >
                      <Bell size={13} className="shrink-0" />
                      <span className="truncate">{reminderSummary?.fullLabel}</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsReminderOpen(true)}
                        className="text-xs font-bold font-['Nunito'] bg-transparent border-0 p-0 cursor-pointer touch-manipulation underline"
                        style={{ color: color.accent }}
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => setReminderAt(null)}
                        aria-label="Clear reminder"
                        title="Clear reminder"
                        className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-transparent border-0 cursor-pointer touch-manipulation"
                        style={{ color: '#524943' }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                )
              ) : (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-bold font-['Nunito']"
                      style={{ color: color.accent }}
                    >
                      <Bell size={13} />
                      Reminder
                    </span>
                    {reminderAt !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          setReminderAt(null);
                          setIsReminderOpen(false);
                        }}
                        className="inline-flex items-center gap-0.5 text-xs font-semibold font-['Nunito'] bg-transparent border-0 cursor-pointer touch-manipulation"
                        style={{ color: '#524943' }}
                        aria-label="Clear reminder"
                      >
                        <X size={13} />
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Single-row 4-column quick presets */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {REMINDER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setReminderAt(getPresetReminderEpoch(preset.id));
                          setIsReminderOpen(false);
                        }}
                        className="text-xs font-semibold font-['Nunito'] px-1 py-1.5 rounded-full cursor-pointer touch-manipulation transition-colors text-center whitespace-nowrap"
                        style={{
                          background: color.track,
                          border: `1px solid ${color.accent}30`,
                          color: color.accent,
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* Custom inline note-color-matched date & time picker */}
                  <InlineDateTimePicker
                    value={reminderAt}
                    color={color}
                    draftRef={reminderDraftRef}
                    onDone={(epochMs) => {
                      setReminderAt(epochMs);
                      setIsReminderOpen(false);
                    }}
                    onCancel={() => setIsReminderOpen(false)}
                  />
                </div>
              )}
            </div>

            {/* Color picker */}
            <div className="px-4 py-2.5" style={{ borderTop: `1px solid ${color.accent}22` }}>
              <div className="flex items-center gap-1.5 mb-2.5">
                <Palette size={14} color={color.accent} />
                <span className="text-xs font-bold font-['Nunito']" style={{ color: color.accent }}>
                  Note color
                </span>
              </div>
              <div className="flex gap-2 flex-wrap">
                {NOTE_COLORS.map((c, i) => (
                  <motion.button
                    key={i}
                    type="button"
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setColorIndex(i)}
                    className="rounded-full flex items-center justify-center touch-manipulation"
                    style={{
                      width: 26,
                      height: 26,
                      background: c.bg,
                      border: `2px solid ${i === colorIndex ? c.accent : `${c.accent}55`}`,
                      cursor: 'pointer',
                      boxShadow: i === colorIndex ? `0 0 0 2px ${c.track}` : 'none',
                      transition: 'all 0.15s',
                    }}
                    title={c.label}
                    aria-label={`Set note color to ${c.label}`}
                    aria-pressed={i === colorIndex}
                  >
                    {i === colorIndex && (
                      <div
                        className="rounded-full"
                        style={{ width: 10, height: 10, background: c.accent }}
                      />
                    )}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Actions (same cohesive pastel surface, subtle gentle nudge on blocked backdrop click) */}
            <motion.div
              key={backdropNudge}
              initial={false}
              animate={backdropNudge > 0 ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
              transition={{ duration: 0.32 }}
              className="flex gap-2.5 px-4 pt-2.5 pb-2"
              style={{
                borderTop: `1px solid ${color.accent}22`,
              }}
            >
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleCloseWithoutSave}
                className="flex-1 rounded-lg py-2 text-sm font-semibold font-['Nunito'] touch-manipulation"
                style={{
                  background: 'rgba(255,255,255,0.68)',
                  border: `1.5px solid ${color.accent}38`,
                  color: '#4A3B32',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </motion.button>
              <motion.button
                type="button"
                whileHover={canSubmit ? { scale: 1.02 } : undefined}
                whileTap={canSubmit ? { scale: 0.97 } : undefined}
                onClick={handleSubmit}
                disabled={!canSubmit}
                className="flex-1 rounded-lg py-2 text-sm font-bold font-['Nunito'] touch-manipulation"
                style={{
                  background: canSubmit ? color.accent : color.track,
                  color: canSubmit ? '#FFFFFF' : '#524943',
                  cursor: canSubmit ? 'pointer' : 'not-allowed',
                  border: 'none',
                  transition: 'background-color 0.2s, color 0.2s',
                }}
              >
                {editNote ? '📝 Save Changes' : '📌 Pin to Board'}
              </motion.button>
            </motion.div>

            {/* Dynamic OS shortcut & readable footer hint */}
            <p
              className="text-center text-xs font-medium pb-2.5 px-4"
              style={{
                color: '#524943',
              }}
            >
              {IS_MAC ? '⌘ + Enter' : 'Ctrl + Enter'} {editNote ? 'to save' : 'to add'} • 🎤 Mic for voice dictation
            </p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
