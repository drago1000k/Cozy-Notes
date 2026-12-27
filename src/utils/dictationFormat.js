// Lightweight, language-scoped spoken punctuation formatter for direct voice dictation.
// Pure string utility — no external dependencies or AI calls.

const VI_REPLACEMENTS = [
  ['dấu chấm hỏi', '?'],
  ['chấm hỏi', '?'],
  ['dấu chấm than', '!'],
  ['chấm than', '!'],
  ['dấu hai chấm', ':'],
  ['dấu phẩy', ','],
  ['dấu chấm', '.'],
  ['xuống dòng', '\n'],
  ['dòng mới', '\n'],
  ['gạch đầu dòng', '\n- '],
];

const EN_REPLACEMENTS = [
  ['question mark', '?'],
  ['exclamation mark', '!'],
  ['full stop', '.'],
  ['new line', '\n'],
  ['next line', '\n'],
  ['bullet point', '\n- '],
  ['colon', ':'],
  ['comma', ','],
  ['period', '.'],
];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function capitalizeChar(ch, lang) {
  try {
    return ch.toLocaleUpperCase(lang);
  } catch {
    return ch.toUpperCase();
  }
}

/**
 * Replaces spoken punctuation commands in a finalized transcript, cleans spacing,
 * and auto-capitalizes the start of sentences / lines (preserving Vietnamese accents).
 *
 * @param {string} rawText
 * @param {'vi-VN' | 'en-US'} lang
 * @returns {string}
 */
export function formatDictationTranscript(rawText, lang = 'vi-VN') {
  if (!rawText || typeof rawText !== 'string') return '';

  const rules = lang === 'en-US' ? EN_REPLACEMENTS : VI_REPLACEMENTS;
  let result = rawText;

  // Replace longer phrases before shorter ones with Unicode-safe boundaries
  for (const [phrase, replacement] of rules) {
    const pattern = new RegExp(
      `(^|[\\s,.?!:;])${escapeRegExp(phrase)}(?=$|[\\s,.?!:;])`,
      'giu'
    );
    result = result.replace(pattern, `$1${replacement}`);
  }

  // Collapse double newlines caused by "xuống dòng gạch đầu dòng" / "new line bullet point"
  result = result.replace(/\n[ \t]*\n-[ \t]*/g, '\n- ');

  // Remove horizontal spaces immediately before punctuation
  result = result.replace(/[ \t]+([,.?!:;])/g, '$1');

  // Remove spaces immediately before newlines
  result = result.replace(/[ \t]+\n/g, '\n');

  // Ensure a single space after inline punctuation when followed by a word/letter
  result = result.replace(/([,.?!:;])([^\s,.?!:;])/g, '$1 $2');

  // Collapse multiple spaces (preserve newlines and single space after bullet "- ")
  result = result
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+/, ''))
    .join('\n');

  // Auto-capitalize first letter after sentence terminators (. ? !) or newlines / bullets
  result = result.replace(
    /([.?!][ \t]+|\n(?:-[ \t]+)?)(\p{L})/gu,
    (_, prefix, letter) => prefix + capitalizeChar(letter, lang)
  );

  // Auto-capitalize leading letter of the formatted string only if preceded by optional bullet
  result = result.replace(
    /^(?:(-[ \t]+))?(\p{L})/u,
    (match, bullet, letter) => (bullet ? bullet + capitalizeChar(letter, lang) : match)
  );

  return result;
}

/**
 * Checks whether the first Unicode letter of a string is uppercase.
 * @param {string} str
 * @returns {boolean}
 */
function startsWithUppercase(str) {
  const match = str.match(/^\p{L}/u);
  if (!match) return false;
  const ch = match[0];
  return ch !== ch.toLowerCase() && ch === ch.toUpperCase();
}

/**
 * Formats a newly finalized transcript chunk and determines how it should join
 * onto existing plain text in the note body using accurate pause measurements.
 *
 * @param {string} existingPlain - current body plain text (with \n for line breaks)
 * @param {string} rawChunk - raw finalized transcript from SpeechRecognition
 * @param {{
 *   lang?: 'vi-VN' | 'en-US',
 *   isNewSessionAppend?: boolean,
 *   pauseMs?: number | null,
 *   isSeparateFinalChunk?: boolean,
 * }} options
 * @returns {{ prefix: string, chunk: string, trimTrailingSpaces: boolean }}
 */
export function buildDictationAppend(existingPlain, rawChunk, options = {}) {
  const lang = options.lang === 'en-US' ? 'en-US' : 'vi-VN';
  const isNewSessionAppend = Boolean(options.isNewSessionAppend);
  const pauseMs =
    typeof options.pauseMs === 'number' && Number.isFinite(options.pauseMs)
      ? options.pauseMs
      : null;
  const isSeparateFinalChunk = Boolean(options.isSeparateFinalChunk);

  let chunk = formatDictationTranscript(rawChunk, lang);
  if (!chunk) {
    return { prefix: '', chunk: '', trimTrailingSpaces: false };
  }

  const trimmedExisting = (existingPlain || '').trimEnd();
  const isEmpty = trimmedExisting.length === 0;
  const startsWithPunctOrNewline = /^[,.?!:;\n]/.test(chunk);

  if (isEmpty) {
    chunk = chunk.replace(/^(\p{L})/u, (_, ch) => capitalizeChar(ch, lang));
    return { prefix: '', chunk, trimTrailingSpaces: false };
  }

  if (startsWithPunctOrNewline) {
    return { prefix: '', chunk, trimTrailingSpaces: true };
  }

  const endsWithTerminator = /[.?!\n]$/.test(trimmedExisting);
  const endsWithOpenPunct = /[.,?!:;\n-]$/.test(trimmedExisting);

  if (!endsWithOpenPunct) {
    if (isNewSessionAppend || (pauseMs !== null && pauseMs >= 1500)) {
      chunk = chunk.replace(/^(\p{L})/u, (_, ch) => capitalizeChar(ch, lang));
      return { prefix: '. ', chunk, trimTrailingSpaces: true };
    }

    if ((pauseMs !== null && pauseMs >= 500) || isSeparateFinalChunk) {
      if (startsWithUppercase(chunk)) {
        return { prefix: '. ', chunk, trimTrailingSpaces: true };
      }
      return { prefix: ', ', chunk, trimTrailingSpaces: true };
    }

    const alreadyHasTrailingSpace = /[ \t\n]$/.test(existingPlain || '');
    return {
      prefix: alreadyHasTrailingSpace ? '' : ' ',
      chunk,
      trimTrailingSpaces: false,
    };
  }

  if (endsWithTerminator) {
    chunk = chunk.replace(/^(\p{L})/u, (_, ch) => capitalizeChar(ch, lang));
  }

  const alreadyHasTrailingSpace = /[ \t\n]$/.test(existingPlain || '');
  return {
    prefix: alreadyHasTrailingSpace ? '' : ' ',
    chunk,
    trimTrailingSpaces: false,
  };
}
