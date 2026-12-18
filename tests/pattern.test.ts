import { describe, expect, test } from 'vitest';
import { compilePattern } from '../src/search/pattern';

describe('compilePattern', () => {
  test('? matches exactly one letter', () => {
    const match = compilePattern('c?t');
    expect(match('cat')).toBe(true);
    expect(match('ct')).toBe(false);
    expect(match('cart')).toBe(false);
  });

  test('* matches any number of letters including none', () => {
    const match = compilePattern('*ing');
    expect(match('acting')).toBe(true);
    expect(match('ing')).toBe(true);
    expect(match('ingot')).toBe(false);
  });

  test('plain letters must match the whole word', () => {
    const match = compilePattern('cat');
    expect(match('cat')).toBe(true);
    expect(match('cats')).toBe(false);
  });

  test('is case-insensitive and ignores surrounding spaces', () => {
    expect(compilePattern('  RE* ')('react')).toBe(true);
  });

  test('empty pattern matches everything', () => {
    expect(compilePattern('')('anything')).toBe(true);
  });

  test('rejects characters other than letters, ? and *', () => {
    expect(() => compilePattern('c.t')).toThrow(/\?/);
  });
});
