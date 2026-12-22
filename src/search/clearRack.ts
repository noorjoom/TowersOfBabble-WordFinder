/** Finds sets of words that together use up as much of the rack as possible. */
import type { Dictionary } from '../data/dictionary';
import { MIN_PLAYABLE_LENGTH, type WordEntry } from '../data/types';
import { canBuildFrom, countLetters, parseRack } from './rack';

/** Search time grows steeply with rack size. */
export const MAX_CLEAR_RACK_LETTERS = 15;
export const MAX_CLEAR_OPTIONS = 5;

export interface ClearOption {
  /** Longest first. The same word can appear twice if the rack holds its letters twice. */
  readonly words: readonly WordEntry[];
  /** Letters no word uses, to be rerolled. Empty = the rack is cleared. */
  readonly leftover: string;
}

/** Words that fit the rack, one per set of letters: anagrams clear exactly the same tiles. */
function candidateWords(dict: Dictionary, rack: string): WordEntry[] {
  const rackCounts = countLetters(rack);
  const byLetters = new Map<string, WordEntry>();
  for (const entry of dict.entries) {
    const fits = entry.isPlayable && entry.unit.kind !== 'UNKNOWN' && canBuildFrom(entry.letterCounts, rackCounts);
    if (!fits) continue;
    const letters = entry.letterCounts.join();
    // units.json lists common words first, so the first anagram is the most familiar one.
    if (!byLetters.has(letters)) byLetters.set(letters, entry);
  }
  return [...byLetters.values()];
}

/** Rack letters ordered by how few candidates use them, so the hardest letter is settled first. */
function hardestFirst(rack: string, candidates: readonly WordEntry[]): string[] {
  const uses = (letter: string) => candidates.filter((e) => e.word.includes(letter)).length;
  return [...new Set(rack)]
    .map((letter) => ({ letter, uses: uses(letter) }))
    .sort((a, b) => a.uses - b.uses)
    .map(({ letter }) => letter);
}

/** Like removeWord, without its input checks: this runs many thousands of times per search. */
function takeLetters(rack: string, word: string): string {
  let rest = rack;
  for (const letter of word) rest = rest.replace(letter, '');
  return rest;
}

/** What a solution may use at most. */
interface Limits {
  /** Letters left over. */
  readonly spare: number;
  readonly words: number;
}

/**
 * Solves a rack for its hardest letter: either some word uses it, or it is left over. Trying both
 * for each remaining rack covers all combinations. Tight limits rule out most racks early, so
 * callers start low and raise them.
 * Racks passed in must be sorted by `letterOrder`.
 */
function createSolver(candidates: readonly WordEntry[], letterOrder: readonly string[]) {
  const wordsByHardest = new Map(letterOrder.map((letter, i) => {
    const harder = letterOrder.slice(0, i);
    return [letter, candidates.filter((e) => e.word.includes(letter) && !harder.some((h) => e.word.includes(h)))];
  }));
  const sortLetters = (word: string) => letterOrder.map((l) => l.repeat(word.split(l).length - 1)).join('');
  const singleWordRacks = new Set(candidates.map((e) => sortLetters(e.word)));
  const solved = new Map<string, boolean>();

  const playable = (rack: string): WordEntry[] => {
    const rackCounts = countLetters(rack);
    return wordsByHardest.get(rack[0]!)!.filter((entry) => canBuildFrom(entry.letterCounts, rackCounts));
  };

  const canPlay = (rack: string, entry: WordEntry, { spare, words }: Limits): boolean =>
    canFinish(takeLetters(rack, entry.word), { spare, words: words - 1 });

  const canFinish = (rack: string, limits: Limits): boolean => {
    const { spare, words } = limits;
    if (rack.length <= spare) return true;
    if (words === 0 || rack.length < MIN_PLAYABLE_LENGTH) return false;
    if (words === 1 && spare === 0) return singleWordRacks.has(rack);
    const key = `${rack}${spare},${words}`;
    const known = solved.get(key);
    if (known !== undefined) return known;
    const result = playable(rack).some((entry) => canPlay(rack, entry, limits))
      || (spare > 0 && canFinish(rack.slice(1), { spare: spare - 1, words }));
    solved.set(key, result);
    return result;
  };

  const leaveHardest = (rack: string, rest: ClearOption): ClearOption =>
    ({ words: rest.words, leftover: rack[0]! + rest.leftover });

  /** Every way to play `entry` now and still finish within the limits. */
  function* play(rack: string, entry: WordEntry, { spare, words }: Limits): Generator<ClearOption> {
    for (const rest of solutions(takeLetters(rack, entry.word), { spare, words: words - 1 })) {
      yield { words: [entry, ...rest.words], leftover: rest.leftover };
    }
  }

  /** Every way to finish within the limits. The same words can come up in a different order. */
  function* solutions(rack: string, limits: Limits): Generator<ClearOption> {
    if (!canFinish(rack, limits)) return;
    if (rack.length <= limits.spare) {
      yield { words: [], leftover: rack };
      return;
    }
    for (const entry of playable(rack)) yield* play(rack, entry, limits);
    if (limits.spare === 0) return;
    for (const rest of solutions(rack.slice(1), { ...limits, spare: limits.spare - 1 })) yield leaveHardest(rack, rest);
  }

  /** One solution per word that settles the hardest usable letter, so the options start out varied. */
  function* variedSolutions(rack: string, limits: Limits): Generator<ClearOption> {
    if (rack.length <= limits.spare) return;
    for (const entry of playable(rack)) {
      const first = play(rack, entry, limits).next();
      if (!first.done) yield first.value;
    }
    if (limits.spare === 0) return;
    for (const rest of variedSolutions(rack.slice(1), { ...limits, spare: limits.spare - 1 })) yield leaveHardest(rack, rest);
  }

  return function* findOptions(rack: string, limits: Limits): Generator<ClearOption> {
    yield* variedSolutions(rack, limits);
    yield* solutions(rack, limits);
  };
}

const wordsKey = (option: ClearOption): string => option.words.map((e) => e.word).sort().join();

/** Raises the limits step by step, so the first options found leave the fewest letters with the fewest words. */
function bestOptions(rack: string, findOptions: (rack: string, limits: Limits) => Iterable<ClearOption>): ClearOption[] {
  const maxWords = Math.floor(rack.length / MIN_PLAYABLE_LENGTH);
  for (let spare = 0; spare < rack.length; spare++) {
    const found = new Map<string, ClearOption>();
    for (let words = 1; words <= maxWords; words++) {
      for (const option of findOptions(rack, { spare, words })) {
        const key = wordsKey(option);
        if (!found.has(key)) found.set(key, option);
        if (found.size === MAX_CLEAR_OPTIONS) return [...found.values()];
      }
    }
    if (found.size > 0) return [...found.values()];
  }
  return [];
}

/**
 * The best ways to empty the rack: fewest letters left over, then fewest words.
 * Returns [] if no word fits. Throws a readable Error for an invalid or too long rack.
 */
export function clearRack(dict: Dictionary, rackInput: string): ClearOption[] {
  const rack = parseRack(rackInput);
  if (rack.length > MAX_CLEAR_RACK_LETTERS) {
    throw new Error(`Clear the rack works with up to ${MAX_CLEAR_RACK_LETTERS} letters.`);
  }
  const candidates = candidateWords(dict, rack);
  if (candidates.length === 0) return [];
  const letterOrder = hardestFirst(rack, candidates);
  const sortedRack = letterOrder.map((letter) => letter.repeat(rack.split(letter).length - 1)).join('');
  return bestOptions(sortedRack, createSolver(candidates, letterOrder))
    .map((o) => ({ ...o, words: [...o.words].sort((a, b) => b.word.length - a.word.length) }));
}
