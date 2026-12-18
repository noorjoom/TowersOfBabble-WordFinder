import { describe, expect, test } from 'vitest';
import { fetchDefinitions, fetchDictionary } from '../src/data/fetchGameData';
import { SAMPLE_UNITS, unitsFile } from './fixtures';

type FetchLike = (url: string) => Promise<Response>;

const fakeFetch = (files: Record<string, string>): FetchLike => async (url) =>
  url in files ? new Response(files[url], { status: 200 }) : new Response('nope', { status: 404, statusText: 'Not Found' });

const FILES = {
  'base/units.json': JSON.stringify(unitsFile(SAMPLE_UNITS)),
  'base/blacklist.txt': 'SLUR\n',
  'base/cursed_words.txt': 'damn\n',
  'base/definitions.json': JSON.stringify({ defs: [{ w: 'cat', p: 'noun', d: 'A feline.' }] }),
};

describe('fetchDictionary', () => {
  test('fetches and builds the dictionary from a base URL', async () => {
    const dict = await fetchDictionary('base/', fakeFetch(FILES));
    expect(dict.get('slur')).toBeUndefined();
    expect(dict.get('damn')?.isCursed).toBe(true);
    expect(dict.size).toBe(SAMPLE_UNITS.length - 1);
  });

  test('reports which file failed to load', async () => {
    const { ['base/cursed_words.txt']: _omit, ...missing } = FILES;
    await expect(fetchDictionary('base/', fakeFetch(missing))).rejects.toThrow(/cursed_words\.txt.*404/);
  });
});

describe('fetchDefinitions', () => {
  test('fetches definitions', async () => {
    const defs = await fetchDefinitions('base/', fakeFetch(FILES));
    expect(defs.get('cat')?.partOfSpeech).toBe('noun');
  });
});
