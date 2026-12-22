import { describe, expect, test } from 'vitest';
import { buildDictionary } from '../src/data/dictionary';
import { parseUnitsFile } from '../src/data/parse';
import { SAMPLE_UNITS, unitsFile } from './fixtures';

const units = parseUnitsFile(unitsFile(SAMPLE_UNITS));

describe('buildDictionary', () => {
  const dict = buildDictionary(units, { blacklist: new Set(['slur']), cursed: new Set(['damn']) });

  test('removes blacklisted words entirely', () => {
    expect(dict.get('slur')).toBeUndefined();
    expect(dict.entries.some((e) => e.word === 'slur')).toBe(false);
  });

  test('flags cursed words but keeps them', () => {
    expect(dict.get('damn')?.isCursed).toBe(true);
    expect(dict.get('cat')?.isCursed).toBe(false);
  });

  test('adds cursed words that have no unit, with points but unknown kind', () => {
    const withExtra = buildDictionary(units, { blacklist: new Set(['slur']), cursed: new Set(['damn', 'yeet', 'slur']) });
    expect(withExtra.get('yeet')).toMatchObject({
      word: 'yeet', isCursed: true, isPlayable: true, unit: { kind: 'UNKNOWN', scrabble: 7 },
    });
    expect(withExtra.get('damn')?.unit.kind).toBe('TOWER');
    expect(withExtra.get('slur')).toBeUndefined();
    expect(withExtra.size).toBe(dict.size + 1);
  });

  test('marks words shorter than 3 letters as not playable', () => {
    expect(dict.get('to')?.isPlayable).toBe(false);
    expect(dict.get('cat')?.isPlayable).toBe(true);
  });

  test('computes letter counts', () => {
    const counts = dict.get('tact')!.letterCounts;
    expect(counts[0]).toBe(1); // a
    expect(counts[2]).toBe(1); // c
    expect(counts[19]).toBe(2); // t
  });

  test('lookup is case-insensitive and trims', () => {
    expect(dict.get('  CAT ')?.word).toBe('cat');
  });

  test('size counts remaining entries', () => {
    expect(dict.size).toBe(SAMPLE_UNITS.length - 1);
  });
});
