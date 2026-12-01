const ENGLISH_TITLE_TRAILING_PROMPT_RE = /\s*Would you like me to[\s\S]*$/i;
const ENGLISH_BODY_LEADING_PARAGRAPH_RE =
  /^\s*<p(?:\s[^>]*)?>\s*Here['’]s the full English translation[^<]*<\/p>\s*/i;
const ENGLISH_BODY_LEADING_LINE_RE =
  /^\s*Here['’]s the full English translation[^\r\n]*(?:\r?\n|$)/i;
const ESCAPED_HTML_TAG_RE = /&lt;\/?[a-z][^&]*&gt;/i;
const UNESCAPED_HTML_TAG_RE = /<\/?[a-z][\s\S]*?>/i;
const EMPTY_BR_PARAGRAPH_RE = /<p(?:\s[^>]*)?>\s*(?:<br\s*\/?>\s*)+<\/p>/gi;

const HTML_ENTITY_MAP: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&amp;': '&',
};

/**
 * Cleans an English article title by removing any trailing AI prompt sentence
 * starting with "Would you like me to".
 */
export function cleanEnglishTitle(title: string | null | undefined): string {
  if (!title) return '';
  return title.replace(ENGLISH_TITLE_TRAILING_PROMPT_RE, '').trim();
}

/**
 * Cleans an English article description by stripping a leading line or paragraph
 * starting with "Here's the full English translation".
 */
export function cleanEnglishDescription(description: string | null | undefined): string {
  if (!description) return '';
  return description
    .replace(ENGLISH_BODY_LEADING_PARAGRAPH_RE, '')
    .replace(ENGLISH_BODY_LEADING_LINE_RE, '')
    .trim();
}

/**
 * Prepares article HTML for Angular's default [innerHTML] sanitizer:
 * - Decodes basic HTML entities only when the payload contains escaped HTML tags (e.g. "&lt;p&gt;").
 * - Removes empty paragraphs that only contain <br>.
 */
export function prepareArticleBodyHtml(html: string | null | undefined): string {
  if (!html) return '';

  let normalized = html;
  if (ESCAPED_HTML_TAG_RE.test(normalized) && !UNESCAPED_HTML_TAG_RE.test(normalized)) {
    normalized = normalized.replace(/&(lt|gt|quot|#39|amp);/g, (entity) => HTML_ENTITY_MAP[entity] ?? entity);
  }

  return normalized.replace(EMPTY_BR_PARAGRAPH_RE, '').trim();
}
