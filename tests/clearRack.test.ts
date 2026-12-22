import { describe, expect, test } from 'vitest';
import { buildDictionary, type Dictionary } from '../src/data/dictionary';
import { parseUnitsFile } from '../src/data/parse';
import { clearRack, MAX_CLEAR_OPTIONS, MAX_CLEAR_RACK_LETTERS } from '../src/search/clearRack';
import { canBuildFrom, countLetters, removeWord } from '../src/search/rack';
import { tower, unitsFile } from './fixtures';

const dictOf = (words: string[], cursed: string[] = []): Dictionary =>
  buildDictionary(parseUnitsFile(unitsFile(words.map((w) => tower(w)))), { blacklist: new Set(), cursed: new Set(cursed) });
const plain = (dict: Dictionary, rack: string) =>
  clearRack(dict, rack).map((o) => ({ words: o.words.map((e) => e.word), leftover: o.leftover }));

const lettersOf = (word: string) => [...word].sort().join('');

/** Every different way to play words until none fits, as "leftover count,word count,words" by trying everything. */
function bruteForce(words: string[], rack: string, played: string[] = []): Map<string, { left: number; used: number }> {
  const playable = words.filter((w) => canBuildFrom(countLetters(w), countLetters(rack)));
  if (playable.length === 0) {
    return new Map([[played.map(lettersOf).sort().join(), { left: rack.length, used: played.length }]]);
  }
  return new Map(playable.flatMap((w) => [...bruteForce(words, removeWord(rack, w), [...played, w])]));
}

describe('clearRack', () => {
  test('finds words that use every letter, longest word first', () => {
    expect(plain(dictOf(['bat', 'ore', 'bear']), 'tabore')).toEqual([{ words: ['bat', 'ore'], leftover: '' }]);
    expect(plain(dictOf(['bat', 'trees']), 'battrees')[0]!.words).toEqual(['trees', 'bat']);
  });

  test('prefers clearing the rack over playing the longest word', () => {
    expect(plain(dictOf(['bates', 'bat', 'sere']), 'batsere')[0]).toEqual({ words: ['sere', 'bat'], leftover: '' });
  });

  test('prefers fewer words when both clear the rack', () => {
    expect(plain(dictOf(['bat', 'man', 'batman']), 'batman').map((o) => o.words)).toEqual([['batman'], ['bat', 'man']]);
  });

  test('reports the letters to reroll when the rack cannot be cleared', () => {
    expect(plain(dictOf(['bat']), 'qbatz')).toEqual([{ words: ['bat'], leftover: 'qz' }]);
  });

  test('still offers alternatives when the rarest letter fits no word', () => {
    expect(plain(dictOf(['bat', 'bar']), 'qbatr').map((o) => o.words)).toEqual([['bat'], ['bar']]);
  });

  test('can use the same word twice', () => {
    expect(plain(dictOf(['eau']), 'eaueau')).toEqual([{ words: ['eau', 'eau'], leftover: '' }]);
  });

  test('ignores too-short words and cursed words without game data', () => {
    expect(plain(dictOf(['to'], ['yeet']), 'toyeet')).toEqual([]);
  });

  test('returns nothing for an empty rack', () => {
    expect(plain(dictOf(['bat']), '')).toEqual([]);
  });

  test('never returns more than the maximum number of options, all different', () => {
    const options = plain(dictOf(['abc', 'abd', 'abe', 'abf', 'abg', 'abh', 'abi']), 'abcdefghi');
    expect(options).toHaveLength(MAX_CLEAR_OPTIONS);
    expect(new Set(options.map((o) => o.words.join())).size).toBe(MAX_CLEAR_OPTIONS);
  });

  test('rejects invalid and too long racks with a readable error', () => {
    const dict = dictOf(['bat']);
    expect(() => clearRack(dict, 'b4t')).toThrow(/letters/);
    expect(() => clearRack(dict, 'a'.repeat(MAX_CLEAR_RACK_LETTERS + 1))).toThrow(/15 letters/);
  });

  test('lists other ways to finish after the same first word', () => {
    // Only "qat" uses the q; the rest can be finished in two ways.
    const options = plain(dictOf(['qat', 'dog', 'cat', 'cog', 'tad']), 'qatdogcat');
    expect(options.map((o) => [...o.words].sort())).toEqual([['cat', 'dog', 'qat'], ['cog', 'qat', 'tad']]);
  });

  test('matches a brute-force search on many small racks', () => {
    const words = ['abc', 'cab', 'add', 'dad', 'bed', 'bead', 'ace', 'dace', 'ebb', 'deed', 'cede', 'abbe'];
    const dict = dictOf(words);
    let seed = 1;
    const next = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let i = 0; i < 200; i++) {
      const rack = Array.from({ length: 3 + next(8) }, () => 'abcde'[next(5)]).join('');
      const all = [...bruteForce(words, rack).values()].filter((o) => o.used > 0);
      const fewestLeft = Math.min(...all.map((o) => o.left));
      // Ranked by letters left, then words; options that leave more letters are never listed.
      const expected = all.filter((o) => o.left === fewestLeft).map((o) => o.used).sort((a, b) => a - b).slice(0, MAX_CLEAR_OPTIONS);
      const options = clearRack(dict, rack);
      expect(options.map((o) => o.words.length), rack).toEqual(expected);
      for (const o of options) {
        expect(o.leftover.length, rack).toBe(fewestLeft);
        expect(lettersOf(o.words.map((e) => e.word).join('') + o.leftover)).toBe(lettersOf(rack));
      }
    }
  });
});
