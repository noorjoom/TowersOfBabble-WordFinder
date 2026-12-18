import { describe, expect, test } from 'vitest';
import { parseDefinitionsFile, parseUnitsFile, parseWordList } from '../src/data/parse';
import { DEFAULTS, harvester, modifier, tower, unitsFile } from './fixtures';

describe('parseUnitsFile', () => {
  test('parses a tower with all fields', () => {
    const units = parseUnitsFile(unitsFile([tower('cat', { specials: [{ name: 'splash', value: 3 }] })]));
    expect(units).toEqual([
      { word: 'cat', kind: 'TOWER', budget: 10, scrabble: 5, damage: 3, range: 4, attackInterval: 1, health: 100, armor: 1, targeting: 'nearest', specials: [{ name: 'splash', value: 3 }] },
    ]);
  });

  test('fills missing optional fields from the per-kind defaults block', () => {
    const raw = tower('cat');
    delete (raw as Record<string, unknown>).armor;
    const towerDefaults = { ...DEFAULTS[0], armor: 7 };
    const [unit] = parseUnitsFile({ units: [raw], defaults: [towerDefaults] });
    expect(unit).toMatchObject({ kind: 'TOWER', armor: 7, specials: [] });
  });

  test('harvester without armor or specials gets defaults', () => {
    const [unit] = parseUnitsFile(unitsFile([harvester('axe', ['wood'])]));
    expect(unit).toMatchObject({ kind: 'HARVESTER', armor: 0, specials: [], harvestResources: ['wood'] });
  });

  test('modifier without deltas gets an empty list', () => {
    const raw = modifier('in', 'MODIFIER_QUALITY');
    delete (raw as Record<string, unknown>).deltas;
    const [unit] = parseUnitsFile(unitsFile([raw]));
    expect(unit).toMatchObject({ kind: 'MODIFIER_QUALITY', deltas: [] });
  });

  test('parses a factory using defaults for inputs', () => {
    const [unit] = parseUnitsFile(unitsFile([{ word: 'mill', kind: 'FACTORY', budget: 1, scrabble: 1 }]));
    expect(unit).toMatchObject({ kind: 'FACTORY', productionInterval: 25, outputClass: 'ANY', inputs: [{ resource: 'wood', amount: 8 }] });
  });

  test('lowercases words', () => {
    const [unit] = parseUnitsFile(unitsFile([tower('CAT')]));
    expect(unit?.word).toBe('cat');
  });

  test('works when the defaults block is absent', () => {
    const [unit] = parseUnitsFile({ units: [modifier('is', 'MODIFIER_ACTION', [{ stat: 'damage', op: 'mult', value: 1.1 }])] });
    expect(unit).toMatchObject({ deltas: [{ stat: 'damage', op: 'mult', value: 1.1 }] });
  });

  test.each([
    ['not an object', 42, /object/],
    ['missing units array', { foo: [] }, /units/],
    ['entry not an object', { units: [5] }, /entry 0/],
    ['unknown kind', { units: [{ ...tower('cat'), kind: 'CASTLE' }] }, /kind/],
    ['non-letter word', { units: [tower('c4t')] }, /word/],
    ['missing numeric field', { units: [{ ...tower('cat'), damage: 'lots' }] }, /damage/],
    ['missing required field without default', { units: [{ word: 'cat', kind: 'TOWER', budget: 1, scrabble: 1 }] }, /damage/],
    ['bad resource', unitsFile([harvester('axe', ['gold'])]), /resource/],
    ['bad delta op', { units: [modifier('is', 'MODIFIER_ACTION', [{ stat: 'damage', op: 'pow', value: 1 }])] }, /op/],
    ['bad special', { units: [tower('cat', { specials: [{ name: 'splash' }] })] }, /value/],
    ['specials not a list', { units: [tower('cat', { specials: 'splash' })] }, /specials/],
    ['bad defaults', { units: [], defaults: 'nope' }, /defaults/],
  ])('rejects %s', (_label, input, message) => {
    expect(() => parseUnitsFile(input)).toThrow(message);
  });
});

describe('parseWordList', () => {
  test('lowercases, trims, and skips blank and # comment lines', () => {
    const set = parseWordList('# header\nFOO\n  bar  \r\n\nbaz\n');
    expect([...set]).toEqual(['foo', 'bar', 'baz']);
  });
});

describe('parseDefinitionsFile', () => {
  test('maps word to part of speech and text', () => {
    const defs = parseDefinitionsFile({ defs: [{ w: 'Cat', p: 'noun', d: 'A small feline.' }] });
    expect(defs.get('cat')).toEqual({ partOfSpeech: 'noun', text: 'A small feline.' });
  });

  test.each([
    ['not an object', null],
    ['missing defs', {}],
    ['bad entry', { defs: [{ w: 'cat', p: 'noun' }] }],
  ])('rejects %s', (_label, input) => {
    expect(() => parseDefinitionsFile(input)).toThrow(/definitions/);
  });
});
