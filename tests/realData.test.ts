/** Integration tests against the real game data copied into data/. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
import { buildDictionary, type Dictionary } from '../src/data/dictionary';
import { parseDefinitionsFile, parseUnitsFile, parseWordList } from '../src/data/parse';
import type { Definition } from '../src/data/types';
import { lookupWord } from '../src/search/lookup';
import { clearRack } from '../src/search/clearRack';
import { search } from '../src/search/search';
import { wordValue } from '../src/format/letterValues';

const DATA = join(import.meta.dirname, '..', 'data');
const readJson = (name: string): unknown => JSON.parse(readFileSync(join(DATA, name), 'utf8'));
const readList = (name: string) => parseWordList(readFileSync(join(DATA, name), 'utf8'));

let dict: Dictionary;
let defs: Map<string, Definition>;
let blacklistInUnits: number;

beforeAll(() => {
  const units = parseUnitsFile(readJson('units.json'));
  const blacklist = readList('blacklist.txt');
  blacklistInUnits = units.filter((u) => blacklist.has(u.word)).length;
  dict = buildDictionary(units, { blacklist, cursed: readList('cursed_words.txt') });
  defs = parseDefinitionsFile(readJson('definitions.json'));
});

describe('real game data', () => {
  test('loads every unit except blacklisted ones, plus cursed words without a unit', () => {
    // blacklist.txt has 449 lines; 2 are duplicates, 134 unique words appear in units.json.
    expect(blacklistInUnits).toBe(134);
    expect(dict.size).toBe(195_492 - 134 + 49);
  });

  test('loads all definitions', () => {
    expect(defs.size).toBe(189_898);
  });

  test('known words have the expected kinds', () => {
    expect(dict.get('the')?.unit.kind).toBe('TOWER');
    expect(dict.get('and')?.unit.kind).toBe('HARVESTER');
    expect(dict.get('in')?.unit.kind).toBe('MODIFIER_QUALITY');
    expect(dict.get('is')?.unit.kind).toBe('MODIFIER_ACTION');
  });

  test('rack search returns only buildable, playable words', () => {
    const results = search(dict, { rack: 'retains' });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]!.word.length).toBe(7);
    for (const e of results) {
      expect(e.word.length).toBeGreaterThanOrEqual(3);
      expect([...e.word].every((c) => 'retains'.includes(c))).toBe(true);
    }
  });

  test('cursedOnly lists every cursed word, including those without game stats', () => {
    // cursed_words.txt has 83 unique words; 49 of them are not in units.json.
    const results = search(dict, { cursedOnly: true });
    expect(results.length).toBe(83);
    expect(results.filter((e) => e.unit.kind === 'UNKNOWN').length).toBe(49);
    expect(results.every((e) => e.isCursed)).toBe(true);
  });

  test('clears a 12-letter rack completely', () => {
    const [best] = clearRack(dict, 'ahvrstedmnoc');
    expect(best!.leftover).toBe('');
    expect(best!.words.map((e) => e.word).join('')).toHaveLength(12);
    expect(best!.words).toHaveLength(2);
  });

  test('sorting by points can rank a shorter word first', () => {
    const rack = 'ahvrstedmnoc';
    expect(search(dict, { rack })[0]!.word).toBe('anchorets');
    expect(search(dict, { rack, sortBy: 'points' })[0]!.unit.scrabble).toBe(19);
  });

  test('lookup returns a definition for a common word', () => {
    expect(lookupWord(dict, defs, 'aardvark')).toMatchObject({ found: true, definition: { partOfSpeech: 'noun' } });
  });
});

describe('letter values vs real data', () => {
  test('tile letter values reproduce every word\'s scrabble value', () => {
    const mismatches = dict.entries.filter((e) => wordValue(e.word) !== e.unit.scrabble);
    expect(mismatches).toEqual([]);
  });
});
