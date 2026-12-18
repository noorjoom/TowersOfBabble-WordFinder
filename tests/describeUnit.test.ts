import { describe, expect, test } from 'vitest';
import { describeUnit, describeUnitParts, KIND_LABELS } from '../src/format/describeUnit';
import { parseUnitsFile } from '../src/data/parse';
import { harvester, modifier, tower, unitsFile } from './fixtures';

const parse = (raw: unknown) => parseUnitsFile(unitsFile([raw]))[0]!;

describe('describeUnit', () => {
  test('tower shows combat stats and specials', () => {
    expect(describeUnit(parse(tower('cat', { damage: 20.5, specials: [{ name: 'splash', value: 3 }] }))))
      .toBe('damage 20.5 · range 4 · every 1s · health 100 · armor 1 · splash 3');
  });

  test('harvester shows resources, rate and range', () => {
    expect(describeUnit(parse(harvester('ore', ['ore', 'crystal'], { specials: [{ name: 'harvest_aura', value: 4.25 }] }))))
      .toBe('ore + crystal · 2 every 3.2s · range 3 · health 120 · harvest_aura 4.25');
  });

  test('modifier shows each delta with its operation', () => {
    const unit = parse(modifier('is', 'MODIFIER_ACTION', [
      { stat: 'armor', op: 'add', value: 1.4 },
      { stat: 'damage', op: 'mult', value: 1.1 },
      { stat: 'slow', op: 'grant', value: 47.25 },
    ]));
    expect(describeUnit(unit)).toBe('+1.4 armor · ×1.1 damage · grants slow 47.25');
  });

  test('factory shows inputs and interval', () => {
    const [unit] = parseUnitsFile(unitsFile([{ word: 'mill', kind: 'FACTORY', budget: 1, scrabble: 1 }]));
    expect(describeUnit(unit!)).toBe('needs 8 wood · every 25s');
  });

  test('parts tag specials/deltas with their stat and harvest resources with their resource', () => {
    const towerParts = describeUnitParts(parse(tower('cat', { specials: [{ name: 'splash', value: 3 }] })));
    expect(towerParts[0]).toEqual({ text: 'damage 3', stat: 'damage' });
    expect(towerParts[3]).toEqual({ text: 'health 100' });
    expect(towerParts.at(-1)).toEqual({ text: 'splash 3', stat: 'splash' });

    const harvesterParts = describeUnitParts(parse(harvester('ore', ['ore', 'crystal'])));
    expect(harvesterParts.slice(0, 2)).toEqual([
      { text: 'ore', resource: 'ore' },
      { text: 'crystal', resource: 'crystal' },
    ]);

    const modParts = describeUnitParts(parse(modifier('is', 'MODIFIER_ACTION', [{ stat: 'slow', op: 'grant', value: 47 }])));
    expect(modParts).toEqual([{ text: 'grants slow 47', stat: 'slow' }]);
  });

  test('has a readable label for every kind', () => {
    expect(KIND_LABELS.MODIFIER_QUALITY).toBe('Mod (quality)');
  });
});
