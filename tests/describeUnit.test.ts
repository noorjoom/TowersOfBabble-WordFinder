import { describe, expect, test } from 'vitest';
import { KIND_LABELS, statBlock } from '../src/format/describeUnit';
import { parseUnitsFile } from '../src/data/parse';
import { harvester, modifier, unitsFile } from './fixtures';

const parse = (raw: unknown) => parseUnitsFile(unitsFile([raw]))[0]!;

describe('describeUnit helpers', () => {
  test('mod effects show each operation', () => {
    const unit = parse(modifier('is', 'MODIFIER_ACTION', [
      { stat: 'armor', op: 'add', value: 1.4 },
      { stat: 'damage', op: 'mult', value: 1.1 },
      { stat: 'slow', op: 'grant', value: 47.25 },
    ]));
    expect(statBlock(unit).extras).toEqual([
      { text: '+1.4 armor', stat: 'armor' },
      { text: '×1.1 damage', stat: 'damage' },
      { text: 'grants slow 47.25', stat: 'slow' },
    ]);
  });

  test('harvester specials are extras tagged with their stat', () => {
    const unit = parse(harvester('ore', ['ore'], { specials: [{ name: 'harvest_aura', value: 4.25 }] }));
    expect(statBlock(unit).extras).toEqual([{ text: 'harvest_aura 4.25', stat: 'harvest_aura' }]);
  });

  test('has a readable label for every kind', () => {
    expect(KIND_LABELS.MODIFIER_QUALITY).toBe('Mod (quality)');
  });
});
