import type { Dictionary } from '../data/dictionary';
import type { Definition, WordEntry } from '../data/types';

export type LookupResult =
  | { readonly found: false; readonly word: string }
  | { readonly found: true; readonly entry: WordEntry; readonly definition: Definition | undefined };

/**
 * Looks a word up in the game dictionary. Blacklisted words are reported as not found.
 * `definitions` may be undefined while they are still loading.
 */
export function lookupWord(
  dict: Dictionary,
  definitions: ReadonlyMap<string, Definition> | undefined,
  input: string,
): LookupResult {
  const word = input.trim().toLowerCase();
  const entry = dict.get(word);
  if (!entry) return { found: false, word };
  return { found: true, entry, definition: definitions?.get(word) };
}
