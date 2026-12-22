import type { Dictionary } from '../data/dictionary';
import type { Kind, Resource, WordEntry } from '../data/types';
import {
  cursedFilter, kindFilter, lengthFilter, patternFilter, rackFilter, resourceFilter, statFilter, statNamesOf,
  type EntryFilter, type MatchMode,
} from './filters';

export type SortBy = 'length' | 'points';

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
  /** Default "any". */
  readonly resourceMatch?: MatchMode;
  readonly stats?: readonly string[];
  /** Default "any". */
  readonly statMatch?: MatchMode;
  readonly cursedOnly?: boolean;
  /** Default "length". */
  readonly sortBy?: SortBy;
}

/** Longest first, then A–Z. */
const byLengthThenAlpha = (a: WordEntry, b: WordEntry): number =>
  b.word.length - a.word.length || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0);

/** Most points first, then longest, then A–Z. */
const byPoints = (a: WordEntry, b: WordEntry): number =>
  b.unit.scrabble - a.unit.scrabble || byLengthThenAlpha(a, b);

const COMPARATORS: Readonly<Record<SortBy, (a: WordEntry, b: WordEntry) => number>> = {
  length: byLengthThenAlpha,
  points: byPoints,
};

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
    resourceFilter(query.resources ?? [], query.resourceMatch),
    statFilter(query.stats ?? [], query.statMatch),
    cursedFilter(query.cursedOnly ?? false),
  ].filter((f): f is EntryFilter => f !== undefined);

  return dict.entries.filter((e) => filters.every((f) => f(e))).sort(COMPARATORS[query.sortBy ?? 'length']);
}

/** Every special / delta stat name used in the dictionary, sorted A–Z. */
export function availableStats(dict: Dictionary): string[] {
  const names = new Set(dict.entries.flatMap((e) => statNamesOf(e.unit)));
  return [...names].sort();
}
