// Pure browser HTML sanitizer for sticky note rich text copy/cut/paste & rendering.
// Preserves structural & B/I/U formatting tags while stripping ALL attributes
// (style, class, id, data-*, background-color, color, font-family, etc.).

const ALLOWED_TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 'br', 'p', 'div']);
const DROP_TAGS = new Set(['script', 'style', 'noscript', 'iframe', 'object', 'embed', 'svg', 'math']);

function escapeText(str) {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function serializeCleanNode(node) {
  if (!node) return '';

  // Text node (Node.TEXT_NODE === 3)
  if (node.nodeType === 3) {
    return escapeText(node.textContent || '');
  }

  // Element node (Node.ELEMENT_NODE === 1)
  if (node.nodeType === 1) {
    const tag = node.tagName.toLowerCase();

    if (DROP_TAGS.has(tag)) {
      return '';
    }

    if (tag === 'br') {
      return '<br>';
    }

    let inner = '';
    for (const child of node.childNodes) {
      inner += serializeCleanNode(child);
    }

    if (ALLOWED_TAGS.has(tag)) {
      return `<${tag}>${inner}</${tag}>`;
    }

    // Disallowed inline/wrapper tags (span, mark, font, etc.): unwrap, keep inner content
    return inner;
  }

  return '';
}

/**
 * Sanitizes rich-text HTML down to clean B/I/U + line-break tags with zero attributes.
 * Strips background-color, color, font-family, font-size, classes, data-*, etc.
 *
 * @param {string} html
 * @returns {string}
 */
export function sanitizeNoteHtml(html) {
  if (!html || typeof html !== 'string') return '';

  if (typeof DOMParser === 'undefined') {
    // Minimal non-DOM fallback (drops script/style blocks and attributes)
    return html
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<(\/?)(b|strong|i|em|u|br|p|div)\b[^>]*>/gi, '<$1$2>')
      .replace(/<(?!\/?(?:b|strong|i|em|u|br|p|div)\b)[^>]+>/gi, '');
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  let clean = '';
  for (const child of doc.body.childNodes) {
    clean += serializeCleanNode(child);
  }
  return clean;
}

/**
 * Converts plain text safely into clean note HTML with <br> line breaks.
 * @param {string} text
 * @returns {string}
 */
export function plainTextToNoteHtml(text) {
  return escapeText(text || '').replace(/\r\n|\r|\n/g, '<br>');
}

/**
 * Returns a clean sanitized HTML fragment for the current Selection.
 * @param {Selection | null} selection
 * @returns {string}
 */
export function getCleanSelectionHtml(selection) {
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return '';
  }
  const range = selection.getRangeAt(0);
  const wrapper = document.createElement('div');
  wrapper.appendChild(range.cloneContents());
  return sanitizeNoteHtml(wrapper.innerHTML);
}

/**
 * Intercepts copy/cut events and places both plain text and clean sanitized HTML
 * (zero background-color, color, font, or class attributes) on the clipboard.
 *
 * @param {ClipboardEvent | React.ClipboardEvent} e
 * @returns {boolean} true if a non-empty selection was written to clipboard
 */
export function writeCleanSelectionToClipboard(e) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return false;
  }
  const plainText = selection.toString();
  if (!plainText) return false;

  const cleanHtml = getCleanSelectionHtml(selection);
  e.preventDefault();
  if (e.clipboardData) {
    e.clipboardData.setData('text/plain', plainText);
    e.clipboardData.setData('text/html', cleanHtml);
  }
  return true;
}

/**
 * Prepares saved note text for safe rendering (cleans legacy inline highlights).
 * @param {string} rawText
 * @returns {string}
 */
export function renderCleanNoteHtml(rawText) {
  const value = rawText || '';
  if (/<[a-z][\s\S]*>/i.test(value)) {
    return sanitizeNoteHtml(value);
  }
  return value
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>')
    .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
    .replace(/\*(.*?)\*/g, '<i>$1</i>')
    .replace(/__(.*?)__/g, '<u>$1</u>');
}
