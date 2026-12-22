import { wordValue } from '../format/letterValues';
import { countLetters } from '../search/rack';
import { MIN_PLAYABLE_LENGTH, type Unit, type WordEntry } from './types';

export interface Dictionary {
  /** All entries in units.json order, then cursed words without a unit. Blacklisted words removed. */
  readonly entries: readonly WordEntry[];
  readonly size: number;
  get(word: string): WordEntry | undefined;
}

export interface WordLists {
  /** Words removed from the finder entirely. */
  readonly blacklist: ReadonlySet<string>;
  /** Words kept but flagged as cursed. */
  readonly cursed: ReadonlySet<string>;
}

/** cursed_words.txt holds words that units.json lacks; they are kept with only their points known. */
function cursedWithoutUnit(units: readonly Unit[], cursed: ReadonlySet<string>): Unit[] {
  const known = new Set(units.map((unit) => unit.word));
  return [...cursed]
    .filter((word) => !known.has(word))
    .map((word) => ({ kind: 'UNKNOWN', word, scrabble: wordValue(word) }));
}

export function buildDictionary(units: readonly Unit[], lists: WordLists): Dictionary {
  const entries: readonly WordEntry[] = Object.freeze(
    [...units, ...cursedWithoutUnit(units, lists.cursed)]
      .filter((unit) => !lists.blacklist.has(unit.word))
      .map((unit) => Object.freeze({
        word: unit.word,
        unit,
        isCursed: lists.cursed.has(unit.word),
        isPlayable: unit.word.length >= MIN_PLAYABLE_LENGTH,
        letterCounts: countLetters(unit.word),
      })),
  );
  const byWord = new Map(entries.map((e) => [e.word, e]));
  return {
    entries,
    size: entries.length,
    get: (word) => byWord.get(word.trim().toLowerCase()),
  };
}
