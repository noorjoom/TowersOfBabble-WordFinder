import { expect, test } from 'vitest';
import { KIND_LABELS } from '../src/format/describeUnit';

test('has a readable label for every kind', () => {
  expect(KIND_LABELS.MODIFIER_QUALITY).toBe('Mod (quality)');
  expect(Object.keys(KIND_LABELS)).toHaveLength(6);
});
