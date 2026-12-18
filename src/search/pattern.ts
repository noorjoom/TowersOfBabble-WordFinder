/** One-line explanation shown next to the pattern input. */
export const PATTERN_HELP = '? = exactly one letter, * = any number of letters. Examples: c?t, *ing, re*';

/**
 * Compiles a pattern into a whole-word matcher.
 * Only letters, ? and * are allowed, so the generated RegExp is always safe.
 */
export function compilePattern(input: string): (word: string) => boolean {
  const pattern = input.trim().toLowerCase();
  if (pattern === '') return () => true;
  if (!/^[a-z?*]+$/.test(pattern)) {
    throw new Error('Pattern can only contain letters, ? (one letter) and * (any letters).');
  }
  const source = pattern.replace(/\?/g, '[a-z]').replace(/\*+/g, '[a-z]*');
  const regex = new RegExp(`^${source}$`);
  return (word) => regex.test(word);
}
