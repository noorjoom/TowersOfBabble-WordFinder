import { describe, expect, test } from 'vitest';
import { buildDictionary } from '../src/data/dictionary';
import { parseUnitsFile } from '../src/data/parse';
import { availableStats, search } from '../src/search/search';
import { SAMPLE_UNITS, unitsFile } from './fixtures';

const dict = buildDictionary(parseUnitsFile(unitsFile(SAMPLE_UNITS)), {
  blacklist: new Set(['slur']),
  cursed: new Set(['damn']),
});
const words = (q: Parameters<typeof search>[1]) => search(dict, q).map((e) => e.word);

describe('search', () => {
  test('rack finds buildable playable words, longest first then A-Z', () => {
    expect(words({ rack: 'tcaa' })).toEqual(['act', 'cat']);
    expect(words({ rack: 'actingsx' })).toEqual(['casting', 'acting', 'act', 'cat']);
  });

  test('never returns words shorter than 3 letters', () => {
    expect(words({ rack: 'ot' })).toEqual([]);
    expect(words({ pattern: 't?' })).toEqual([]);
  });

  test('never returns blacklisted words', () => {
    expect(words({ rack: 'slur' })).toEqual([]);
  });

  test('includes cursed words', () => {
    expect(words({ rack: 'damn' })).toEqual(['damn']);
  });

  test('pattern alone searches the whole dictionary', () => {
    expect(words({ pattern: '*ing' })).toEqual(['casting', 'acting']);
  });

  test('rack and pattern combine', () => {
    expect(words({ rack: 'castingx', pattern: '*ing' })).toEqual(['casting', 'acting']);
    expect(words({ rack: 'actingx', pattern: '*ing' })).toEqual(['acting']);
  });

  test('no rack and no pattern returns everything playable', () => {
    expect(search(dict, {}).length).toBe(dict.size - 1); // minus "to"
  });

  test('filters by kind (any of)', () => {
    expect(words({ kinds: ['HARVESTER', 'MODIFIER_QUALITY'] })).toEqual(['cute', 'axe', 'ore']);
  });

  test('filters by length range', () => {
    expect(words({ minLength: 4, maxLength: 4 })).toEqual(['cute', 'damn', 'tact']);
  });

  test('a minLength below 3 is raised to 3', () => {
    expect(words({ minLength: 1, maxLength: 3 })).toEqual(['act', 'axe', 'cat', 'ore']);
  });

  test('filters harvesters by resource (any of)', () => {
    expect(words({ resources: ['crystal'] })).toEqual(['ore']);
    expect(words({ resources: ['wood', 'ore'] })).toEqual(['axe', 'ore']);
  });

  test('filters by special or delta stat (any of)', () => {
    expect(words({ stats: ['splash'] })).toEqual(['cat']);
    expect(words({ stats: ['slow', 'harvest_aura'] })).toEqual(['acting', 'ore']);
    expect(words({ stats: ['armor'] })).toEqual(['cute']);
  });

  test('empty filter lists mean no filter', () => {
    expect(words({ kinds: [], resources: [], stats: [], rack: 'tca' })).toEqual(['act', 'cat']);
  });

  test('invalid rack or pattern throws a readable error', () => {
    expect(() => search(dict, { rack: 'a1' })).toThrow(/letters/);
    expect(() => search(dict, { pattern: 'a.b' })).toThrow(/\?/);
  });
});

describe('availableStats', () => {
  test('lists every special and delta stat name, sorted', () => {
    expect(availableStats(dict)).toEqual(['armor', 'harvest_aura', 'slow', 'splash']);
  });
});
