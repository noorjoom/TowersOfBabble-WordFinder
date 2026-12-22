import { describe, expect, test } from 'vitest';
import { canBuildFrom, countLetters, parseRack, removeWord } from '../src/search/rack';

describe('parseRack', () => {
  test('lowercases and ignores spaces and commas', () => {
    expect(parseRack(' A b,c ')).toBe('abc');
  });

  test('empty input is an empty rack', () => {
    expect(parseRack('   ')).toBe('');
  });

  test('rejects anything other than letters', () => {
    expect(() => parseRack('ab?')).toThrow(/letters/);
  });
});

describe('canBuildFrom', () => {
  const rack = countLetters('aabtc');

  test('accepts words using each held letter at most as often as held', () => {
    expect(canBuildFrom(countLetters('cat'), rack)).toBe(true);
    expect(canBuildFrom(countLetters('abac'), rack)).toBe(true);
  });

  test('rejects words needing more copies than held', () => {
    expect(canBuildFrom(countLetters('tact'), rack)).toBe(false);
  });

  test('rejects words needing letters not held', () => {
    expect(canBuildFrom(countLetters('dog'), rack)).toBe(false);
  });
});

describe('removeWord', () => {
  test('removes each letter of the word once and keeps the rest in order', () => {
    expect(removeWord('aabtre', 'bat')).toBe('are');
    expect(removeWord('B, a t', 'bat')).toBe('');
  });

  test('throws when the rack lacks a letter', () => {
    expect(() => removeWord('bat', 'tatt')).toThrow(/tatt/);
  });
});
