/** DOM rendering for the HUD UI. Uses textContent only (no innerHTML) so data is never parsed as HTML. */
import type { Resource, Unit, WordEntry } from '../data/types';
import { KIND_LABELS } from '../format/describeUnit';
import { statCells, type StatCell } from '../format/statCells';
import { letterValue } from '../format/letterValues';
import type { LookupResult } from '../search/lookup';
import { KIND_COLORS, RESOURCE_COLORS, statColor } from '../theme/palette';

/** More tiles than this are not drawn (a pasted wall of text would otherwise create thousands of nodes). */
export const MAX_TILES = 30;

export type DefinitionsState = 'loading' | 'loaded' | 'failed';

const MISSING_DEFINITION_TEXT: Readonly<Record<DefinitionsState, string>> = {
  loading: 'Loading definitions…',
  loaded: 'No definition in the game data.',
  failed: 'Definitions could not be loaded.',
};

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

/** Small colored square, like the kind markers in the game's inventory. */
export function colorSquare(color: string, title: string): HTMLSpanElement {
  const square = el('span', '', 'square');
  square.style.background = color;
  square.title = title;
  // Decorative: the same information is always shown as text next to it.
  square.setAttribute('aria-hidden', 'true');
  return square;
}

function kindLabel(kind: Unit['kind']): HTMLSpanElement {
  const label = el('span', KIND_LABELS[kind], 'kind-label');
  label.style.color = KIND_COLORS[kind];
  return label;
}

/** Decimals in the results table (compact) vs the lookup card (precise). */
export const TABLE_DECIMALS = 1;
export const LOOKUP_DECIMALS = 2;

function resourceValue(resources: readonly Resource[]): Node[] {
  return resources.flatMap((r, i) => {
    const name = el('span', r);
    name.style.color = RESOURCE_COLORS[r];
    return [...(i > 0 ? [document.createTextNode(' + ')] : []), colorSquare(RESOURCE_COLORS[r], r), name];
  });
}

function cellNode(cell: StatCell, startsExtras: boolean): HTMLSpanElement {
  const classes = ['cell', cell.resources ? 'wide' : '', startsExtras ? 'first-extra' : ''].filter(Boolean).join(' ');
  const node = el('span', '', classes);
  node.title = cell.name;
  // Screen readers hear the full name instead of the abbreviation.
  const label = el('span', cell.label, 'lbl');
  label.setAttribute('aria-hidden', 'true');
  const value = el('span', '', 'val');
  if (cell.resources) {
    value.append(...resourceValue(cell.resources));
  } else {
    value.textContent = cell.value;
  }
  if (cell.stat) {
    const color = statColor(cell.stat);
    label.style.color = color;
    value.style.color = color;
  }
  node.append(label, el('span', `${cell.name}: `, 'visually-hidden'), value);
  return node;
}

/** Every stat as a same-size cell (short label over value); specials / effects follow a divider. */
function statCellsNode(entry: WordEntry, decimals: number): HTMLDivElement {
  const cells = statCells(entry.unit, decimals);
  const firstExtra = cells.findIndex((c) => c.group === 'extra');
  const grid = el('div', '', 'cells');
  // Divider only between base stats and extras; mods have no base stats, so they get none.
  grid.append(...cells.map((c, i) => cellNode(c, i === firstExtra && i > 0)));
  return grid;
}

const UNKNOWN_BUDGET = '–';

const budgetText = (unit: Unit): string => (unit.kind === 'UNKNOWN' ? UNKNOWN_BUDGET : String(unit.budget));

function statsNode(entry: WordEntry, decimals: number): HTMLElement {
  return entry.unit.kind === 'UNKNOWN' ? el('span', 'Not in the game data', 'help') : statCellsNode(entry, decimals);
}

export function wordNodes(entry: WordEntry): Node[] {
  const word = el('span', entry.word, entry.isCursed ? 'w cursed-word' : 'w');
  const nodes: Node[] = [word, colorSquare(KIND_COLORS[entry.unit.kind], KIND_LABELS[entry.unit.kind])];
  if (entry.isCursed) nodes.push(el('span', 'cursed', 'badge cursed-word'));
  return nodes;
}

export type UseWord = (entry: WordEntry) => void;

export function useWordButton(entry: WordEntry, useWord: UseWord): HTMLButtonElement {
  const button = el('button', 'Use this word', 'pill-button');
  button.type = 'button';
  button.setAttribute('aria-label', `Use this word: ${entry.word}`);
  button.addEventListener('click', () => useWord(entry));
  return button;
}

function cell(className: string, ...children: (Node | string)[]): HTMLTableCellElement {
  const td = el('td', '', className);
  td.setAttribute('role', 'cell');
  td.append(...children);
  return td;
}

/** Column name shown inside the cell when rows become cards (narrow screens hide the table header). */
function labelled(td: HTMLTableCellElement, label: string): HTMLTableCellElement {
  td.dataset.label = label;
  return td;
}

/** `useWord` adds the "Use this word" button; leave it out when there is no rack to take letters from. */
export function resultRow(e: WordEntry, useWord?: UseWord): HTMLTableRowElement {
  // Explicit roles keep table semantics when narrow screens restyle rows as cards.
  const row = el('tr');
  row.setAttribute('role', 'row');
  row.append(
    cell('word', ...wordNodes(e)),
    cell('kind', kindLabel(e.unit.kind)),
    labelled(cell('num len', String(e.word.length)), 'Len'),
    labelled(cell('num budget', budgetText(e.unit)), 'Budget'),
    labelled(cell('num points', String(e.unit.scrabble)), 'Points'),
    cell('stats', statsNode(e, TABLE_DECIMALS)),
    cell('use', ...(useWord ? [useWordButton(e, useWord)] : [])),
  );
  return row;
}

function tile(letter: string): HTMLDivElement {
  const node = el('div', letter, 'tile');
  node.append(el('small', String(letterValue(letter))));
  return node;
}

/** Renders letters as cream game tiles with their point value. Non-letters are skipped. */
export function renderTiles(letters: string, target: HTMLElement): void {
  const valid = [...letters.toLowerCase()].filter((c) => c >= 'a' && c <= 'z').slice(0, MAX_TILES);
  target.replaceChildren(...valid.map(tile));
  target.classList.toggle('empty', valid.length === 0);
}

export function renderLookup(result: LookupResult | undefined, target: HTMLElement, definitionsState: DefinitionsState): void {
  if (!result) return target.replaceChildren();
  if (!result.found) return target.replaceChildren(el('p', `"${result.word}" is not in the game's dictionary.`));
  const { entry, definition } = result;
  const tiles = el('div', '', 'tiles small');
  tiles.setAttribute('aria-hidden', 'true');
  renderTiles(entry.word, tiles);
  const list = el('dl');
  const add = (term: string, ...value: (Node | string)[]) => {
    const dd = el('dd');
    dd.append(...value);
    list.append(el('dt', term), dd);
  };
  add('Word', el('span', entry.word, entry.isCursed ? 'cursed-word' : ''));
  add('Kind', kindLabel(entry.unit.kind), ...(entry.isCursed ? [el('span', 'cursed', 'badge cursed-word')] : []));
  add('Playable', entry.isPlayable ? 'yes' : 'no – shorter than 3 letters');
  add('Budget / Points', `${budgetText(entry.unit)} / ${entry.unit.scrabble}`);
  add('Stats', statsNode(entry, LOOKUP_DECIMALS));
  add('Definition', definition ? `(${definition.partOfSpeech}) ${definition.text}` : MISSING_DEFINITION_TEXT[definitionsState]);
  target.replaceChildren(tiles, list);
}
