/** DOM rendering for the plain shell UI. Uses textContent only (no innerHTML) so data is never parsed as HTML. */
import type { WordEntry } from '../data/types';
import { describeUnit, KIND_LABELS } from '../format/describeUnit';
import type { LookupResult } from '../search/lookup';

/** Rendering 195k rows would freeze the page; show the top results and the total count. */
export const MAX_RENDERED_RESULTS = 500;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

const wordLabel = (e: WordEntry) => (e.isCursed ? `${e.word} (cursed)` : e.word);

function resultRow(e: WordEntry): HTMLTableRowElement {
  const row = el('tr');
  row.append(
    el('td', wordLabel(e), e.isCursed ? 'cursed' : ''),
    el('td', KIND_LABELS[e.unit.kind]),
    el('td', String(e.word.length)),
    el('td', String(e.unit.budget)),
    el('td', String(e.unit.scrabble)),
    el('td', describeUnit(e.unit)),
  );
  return row;
}

export function renderResults(results: readonly WordEntry[], body: HTMLElement, count: HTMLElement): void {
  const shown = results.slice(0, MAX_RENDERED_RESULTS);
  body.replaceChildren(...shown.map(resultRow));
  count.textContent = results.length > shown.length
    ? `${results.length.toLocaleString()} words found (showing the first ${shown.length})`
    : `${results.length.toLocaleString()} words found`;
}

export type DefinitionsState = 'loading' | 'loaded' | 'failed';

const MISSING_DEFINITION_TEXT: Readonly<Record<DefinitionsState, string>> = {
  loading: 'Loading definitions…',
  loaded: 'No definition in the game data.',
  failed: 'Definitions could not be loaded.',
};

export function clearResults(body: HTMLElement, count: HTMLElement): void {
  body.replaceChildren();
  count.textContent = '';
}

export function renderLookup(result: LookupResult | undefined, target: HTMLElement, definitionsState: DefinitionsState): void {
  if (!result) return target.replaceChildren();
  if (!result.found) return target.replaceChildren(el('p', `"${result.word}" is not in the game's dictionary.`));
  const { entry, definition } = result;
  const list = el('dl');
  const add = (term: string, value: string) => list.append(el('dt', term), el('dd', value));
  add('Word', wordLabel(entry));
  add('Kind', KIND_LABELS[entry.unit.kind]);
  add('Playable', entry.isPlayable ? 'yes' : 'no – shorter than 3 letters');
  add('Budget / Scrabble', `${entry.unit.budget} / ${entry.unit.scrabble}`);
  add('Stats', describeUnit(entry.unit));
  const definitionText = definition
    ? `(${definition.partOfSpeech}) ${definition.text}`
    : MISSING_DEFINITION_TEXT[definitionsState];
  add('Definition', definitionText);
  target.replaceChildren(list);
}
