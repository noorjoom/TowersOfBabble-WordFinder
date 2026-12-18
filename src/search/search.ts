import type { Dictionary } from '../data/dictionary';
import type { Kind, Resource, WordEntry } from '../data/types';
import {
  kindFilter, lengthFilter, patternFilter, rackFilter, resourceFilter, statFilter, statNamesOf,
  type EntryFilter,
} from './filters';

export interface SearchQuery {
  /** Letters held, e.g. "aabtre". Empty = no rack limit. */
  readonly rack?: string;
  /** ? = one letter, * = any letters. Empty = no pattern. */
  readonly pattern?: string;
  readonly kinds?: readonly Kind[];
  /** Raised to the game minimum (3) if lower. */
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly resources?: readonly Resource[];
  readonly stats?: readonly string[];
}

/** Longest first, then A–Z. */
const byLengthThenAlpha = (a: WordEntry, b: WordEntry): number =>
  b.word.length - a.word.length || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0);

/**
 * Finds playable words matching every given condition. Throws a readable
 * Error if the rack or pattern contains invalid characters.
 */
export function search(dict: Dictionary, query: SearchQuery): WordEntry[] {
  const filters = [
    lengthFilter(query.minLength, query.maxLength),
    rackFilter(query.rack ?? ''),
    patternFilter(query.pattern ?? ''),
    kindFilter(query.kinds ?? []),
    resourceFilter(query.resources ?? []),
    statFilter(query.stats ?? []),
  ].filter((f): f is EntryFilter => f !== undefined);

  return dict.entries.filter((e) => filters.every((f) => f(e))).sort(byLengthThenAlpha);
}

/** Every special / delta stat name used in the dictionary, sorted A–Z. */
export function availableStats(dict: Dictionary): string[] {
  const names = new Set(dict.entries.flatMap((e) => statNamesOf(e.unit)));
  return [...names].sort();
}
