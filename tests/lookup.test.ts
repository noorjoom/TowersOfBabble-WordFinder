import { describe, expect, test } from 'vitest';
import { buildDictionary } from '../src/data/dictionary';
import { parseUnitsFile } from '../src/data/parse';
import { lookupWord } from '../src/search/lookup';
import { SAMPLE_UNITS, unitsFile } from './fixtures';

const dict = buildDictionary(parseUnitsFile(unitsFile(SAMPLE_UNITS)), {
  blacklist: new Set(['slur']),
  cursed: new Set(['damn']),
});
const defs = new Map([['cat', { partOfSpeech: 'noun', text: 'A small feline.' }]]);

describe('lookupWord', () => {
  test('returns the entry with its definition', () => {
    const result = lookupWord(dict, defs, 'Cat');
    expect(result).toMatchObject({ found: true, entry: { word: 'cat', isPlayable: true }, definition: { partOfSpeech: 'noun' } });
  });

  test('found word without a definition has definition undefined', () => {
    const result = lookupWord(dict, defs, 'act');
    expect(result).toMatchObject({ found: true, definition: undefined });
  });

  test('2-letter words are found but marked not playable', () => {
    expect(lookupWord(dict, defs, 'to')).toMatchObject({ found: true, entry: { isPlayable: false } });
  });

  test('works without definitions loaded', () => {
    expect(lookupWord(dict, undefined, 'cat')).toMatchObject({ found: true, definition: undefined });
  });

  test('unknown and blacklisted words are not found', () => {
    expect(lookupWord(dict, defs, 'zzzq')).toEqual({ found: false, word: 'zzzq' });
    expect(lookupWord(dict, defs, 'slur')).toEqual({ found: false, word: 'slur' });
  });
});
