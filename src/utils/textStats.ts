export interface WritingStats {
  charsWithSpaces: number;
  charsWithoutSpaces: number;
  words: number;
  wongojiPages: number; // 200-char Korean manuscript paper (원고지)
}

/**
 * Extracts the first non-empty line from Markdown content,
 * strips common Markdown syntax, and truncates to 55 characters.
 */
export function extractPreviewLine(content: string): string {
  const lines = content.split(/\r?\n/);
  const firstNonEmpty = lines.find((line) => line.trim().length > 0);
  if (!firstNonEmpty) return 'Untitled Sheet';

  const stripped = firstNonEmpty
    .replace(/^#{1,6}\s+/, '') // headings
    .replace(/^>\s+/, '') // blockquotes
    .replace(/^[-*+]\s+/, '') // unordered lists
    .replace(/^\d+\.\s+/, '') // ordered lists
    .replace(/(\*\*|__|\*|_|~~|`)/g, '') // inline formatting
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // links
    .trim();

  if (!stripped) return 'Untitled Sheet';
  return stripped.length > 55 ? `${stripped.slice(0, 55)}…` : stripped;
}

/**
 * Computes real-time writing statistics including 200-char 원고지 count.
 */
export function computeWritingStats(content: string): WritingStats {
  const charsWithSpaces = content.length;
  const charsWithoutSpaces = content.replace(/\s/g, '').length;
  const trimmed = content.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  // Standard Korean 200-character manuscript paper (원고지)
  const wongojiPages = Math.ceil(charsWithSpaces / 200);

  return {
    charsWithSpaces,
    charsWithoutSpaces,
    words,
    wongojiPages,
  };
}
