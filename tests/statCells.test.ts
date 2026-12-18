import { describe, expect, test } from 'vitest';
import { shortStatLabel, statCells } from '../src/format/statCells';
import { parseUnitsFile } from '../src/data/parse';
import { harvester, modifier, tower, unitsFile } from './fixtures';

const parse = (raw: unknown) => parseUnitsFile(unitsFile([raw]))[0]!;

describe('statCells', () => {
  test('tower: base cells then special cells, all label + value', () => {
    const cells = statCells(parse(tower('cat', { damage: 20.55, attackInterval: 0.705, specials: [{ name: 'crit', value: 12.67 }] })), 1);
    expect(cells).toEqual([
      { label: 'DMG', name: 'damage', value: '20.6', stat: 'damage', group: 'base' },
      { label: 'RNG', name: 'range', value: '4', stat: 'range', group: 'base' },
      { label: 'SPD', name: 'seconds between attacks', value: '0.7s', group: 'base' },
      { label: 'HP', name: 'health', value: '100', group: 'base' },
      { label: 'ARM', name: 'armor', value: '1', stat: 'armor', group: 'base' },
      { label: 'CRIT', name: 'crit', value: '12.7', stat: 'crit', group: 'extra' },
    ]);
  });

  test('decimals are configurable (lookup card uses 2)', () => {
    const cells = statCells(parse(tower('cat', { specials: [{ name: 'crit', value: 12.67 }] })), 2);
    expect(cells.at(-1)?.value).toBe('12.67');
  });

  test('harvester: resources, yield, range, health, then specials', () => {
    const cells = statCells(parse(harvester('tea', ['crystal', 'ore'], { harvestAmount: 2.14, specials: [{ name: 'harvest_aura', value: 1.42 }] })), 1);
    expect(cells).toEqual([
      { label: 'RES', name: 'resources', value: 'crystal + ore', resources: ['crystal', 'ore'], group: 'base' },
      { label: 'AMT', name: 'amount per harvest', value: '2.1', group: 'base' },
      { label: 'EVERY', name: 'seconds between harvests', value: '3.2s', group: 'base' },
      { label: 'RNG', name: 'harvest range', value: '3', group: 'base' },
      { label: 'HP', name: 'health', value: '120', group: 'base' },
      { label: 'HRV AURA', name: 'harvest aura', value: '1.4', stat: 'harvest_aura', group: 'extra' },
    ]);
  });

  test('modifier: one cell per effect; + adds, × multiplies, plain value grants', () => {
    const cells = statCells(parse(modifier('is', 'MODIFIER_ACTION', [
      { stat: 'toughness', op: 'add', value: 452.69 },
      { stat: 'damage', op: 'mult', value: 1.1 },
      { stat: 'slow', op: 'grant', value: 47.25 },
      { stat: 'armor', op: 'add', value: -0.75 },
    ])), 1);
    expect(cells).toEqual([
      { label: 'TGH', name: 'toughness (adds)', value: '+452.7', stat: 'toughness', group: 'extra' },
      { label: 'DMG', name: 'damage (multiplies)', value: '×1.1', stat: 'damage', group: 'extra' },
      { label: 'SLOW', name: 'slow (grants)', value: '47.3', stat: 'slow', group: 'extra' },
      { label: 'ARM', name: 'armor (adds)', value: '-0.8', stat: 'armor', group: 'extra' },
    ]);
  });

  test('factory: inputs and interval', () => {
    const [unit] = parseUnitsFile(unitsFile([{ word: 'mill', kind: 'FACTORY', budget: 1, scrabble: 1 }]));
    expect(statCells(unit!, 1)).toEqual([
      { label: 'NEEDS', name: 'inputs', value: '8 wood', group: 'base' },
      { label: 'EVERY', name: 'seconds per output', value: '25s', group: 'base' },
    ]);
  });

  test('rounds half away from zero and never prints NaN', () => {
    const cells = statCells(parse(tower('cat', { damage: 1e-7, health: 1e21, range: 0.05 })), 1);
    expect(cells[0]?.value).toBe('0');
    expect(cells[1]?.value).toBe('0.1');
    expect(cells[3]?.value).toBe('1e+21');
  });
});

describe('shortStatLabel', () => {
  test('known stats get short labels', () => {
    expect(shortStatLabel('armor_buff_aura')).toBe('ARM AURA');
    expect(shortStatLabel('multi_harvest')).toBe('MULTI HRV');
  });

  test('full names are readable words, not snake_case', () => {
    const [aura] = statCells(parse(modifier('x', 'MODIFIER_QUALITY', [{ stat: 'armor_buff_aura', op: 'grant', value: 2 }])), 1);
    expect(aura?.name).toBe('armor buff aura (grants)');
  });

  test('unknown stats fall back to upper-case words', () => {
    expect(shortStatLabel('new_thing')).toBe('NEW THING');
  });
});
