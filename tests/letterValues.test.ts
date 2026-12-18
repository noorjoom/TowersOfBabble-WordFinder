import { describe, expect, test } from 'vitest';
import { letterValue, wordValue } from '../src/format/letterValues';

describe('letter values', () => {
  test('matches the values shown on the game tiles', () => {
    expect(letterValue('e')).toBe(1);
    expect(letterValue('X')).toBe(8);
    expect(letterValue('z')).toBe(10);
  });

  test('non-letters are worth 0', () => {
    expect(letterValue('?')).toBe(0);
  });

  test('word value is the sum of its letters', () => {
    expect(wordValue('the')).toBe(6);
    expect(wordValue('and')).toBe(4);
  });
});
