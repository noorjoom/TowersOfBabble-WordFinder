import { buildDictionary, type Dictionary } from './dictionary';
import { parseDefinitionsFile, parseUnitsFile, parseWordList } from './parse';
import type { Definition } from './types';

type FetchLike = (url: string) => Promise<Response>;

async function fetchOk(fetchFn: FetchLike, url: string): Promise<Response> {
  const response = await fetchFn(url);
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status} ${response.statusText})`);
  return response;
}

const fetchText = async (fetchFn: FetchLike, url: string) => (await fetchOk(fetchFn, url)).text();
const fetchJson = async (fetchFn: FetchLike, url: string): Promise<unknown> => (await fetchOk(fetchFn, url)).json();

/** Loads units.json, blacklist.txt and cursed_words.txt from `baseUrl` and builds the dictionary. */
export async function fetchDictionary(baseUrl: string, fetchFn: FetchLike = fetch): Promise<Dictionary> {
  const [units, blacklist, cursed] = await Promise.all([
    fetchJson(fetchFn, `${baseUrl}units.json`),
    fetchText(fetchFn, `${baseUrl}blacklist.txt`),
    fetchText(fetchFn, `${baseUrl}cursed_words.txt`),
  ]);
  return buildDictionary(parseUnitsFile(units), {
    blacklist: parseWordList(blacklist),
    cursed: parseWordList(cursed),
  });
}

/** Loads definitions.json from `baseUrl`. Separate because it is large and only needed for lookup. */
export async function fetchDefinitions(baseUrl: string, fetchFn: FetchLike = fetch): Promise<Map<string, Definition>> {
  return parseDefinitionsFile(await fetchJson(fetchFn, `${baseUrl}definitions.json`));
}
