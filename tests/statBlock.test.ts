import { describe, expect, test } from 'vitest';
import { statBlock } from '../src/format/describeUnit';
import { parseUnitsFile } from '../src/data/parse';
import { harvester, modifier, tower, unitsFile } from './fixtures';

const parse = (raw: unknown) => parseUnitsFile(unitsFile([raw]))[0]!;

describe('statBlock', () => {
  test('tower: fixed base columns, specials as extras', () => {
    const block = statBlock(parse(tower('cat', { damage: 20.5, attackInterval: 0.705, specials: [{ name: 'crit', value: 12.67 }] })));
    expect(block.columns).toEqual([
      { label: 'DMG', value: '20.5', stat: 'damage' },
      { label: 'RNG', value: '4', stat: 'range' },
      { label: 'SPD', value: '0.71s' },
      { label: 'HP', value: '100' },
      { label: 'ARM', value: '1', stat: 'armor' },
    ]);
    expect(block.extras).toEqual([{ text: 'crit 12.67', stat: 'crit' }]);
  });

  test('harvester: resources, yield, range and health', () => {
    const block = statBlock(parse(harvester('tea', ['crystal', 'ore'], { harvestAmount: 2.1 })));
    expect(block.columns).toEqual([
      { label: 'RES', value: 'crystal + ore', resources: ['crystal', 'ore'] },
      { label: 'YIELD', value: '2.1 / 3.2s' },
      { label: 'RNG', value: '3' },
      { label: 'HP', value: '120' },
    ]);
    expect(block.extras).toEqual([]);
  });

  test('modifier: no base columns, every effect is an extra', () => {
    const block = statBlock(parse(modifier('is', 'MODIFIER_ACTION', [
      { stat: 'toughness', op: 'add', value: 452.69 },
      { stat: 'slow', op: 'grant', value: 47.25 },
    ])));
    expect(block.columns).toEqual([]);
    expect(block.extras).toEqual([
      { text: '+452.69 toughness', stat: 'toughness' },
      { text: 'grants slow 47.25', stat: 'slow' },
    ]);
  });

  test('numbers round half away from zero for both signs, and integers stay plain', () => {
    const block = statBlock(parse(modifier('is', 'MODIFIER_QUALITY', [
      { stat: 'armor', op: 'add', value: -0.705 },
      { stat: 'damage', op: 'add', value: 0.705 },
      { stat: 'range', op: 'add', value: 3 },
    ])));
    expect(block.extras.map((p) => p.text)).toEqual(['-0.71 armor', '+0.71 damage', '+3 range']);
  });

  test('very small and very large numbers do not turn into NaN', () => {
    const block = statBlock(parse(tower('cat', { damage: 1e-7, health: 1e21 })));
    expect(block.columns[0]).toMatchObject({ value: '0' });
    expect(block.columns[3]).toMatchObject({ value: '1e+21' });
  });

  test('factory: inputs and interval', () => {
    const [unit] = parseUnitsFile(unitsFile([{ word: 'mill', kind: 'FACTORY', budget: 1, scrabble: 1 }]));
    expect(statBlock(unit!).columns).toEqual([
      { label: 'NEEDS', value: '8 wood' },
      { label: 'EVERY', value: '25s' },
    ]);
  });
});
