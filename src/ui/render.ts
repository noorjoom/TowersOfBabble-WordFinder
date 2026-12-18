/** DOM rendering for the HUD UI. Uses textContent only (no innerHTML) so data is never parsed as HTML. */
import type { Kind, WordEntry } from '../data/types';
import { KIND_LABELS, statBlock, type DescribedPart, type StatColumn } from '../format/describeUnit';
import { letterValue } from '../format/letterValues';
import type { LookupResult } from '../search/lookup';
import { KIND_COLORS, RESOURCE_COLORS, statColor } from '../theme/palette';

/** More tiles than this are not drawn (a pasted wall of text would otherwise create thousands of nodes). */
export const MAX_TILES = 30;

/** Rendering 195k rows would freeze the page; show the top results and the total count. */
export const MAX_RENDERED_RESULTS = 500;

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

function kindLabel(kind: Kind): HTMLSpanElement {
  const label = el('span', KIND_LABELS[kind], 'kind-label');
  label.style.color = KIND_COLORS[kind];
  return label;
}

function partNode(part: DescribedPart): Node {
  const color = part.resource ? RESOURCE_COLORS[part.resource] : part.stat ? statColor(part.stat) : undefined;
  if (!color) return document.createTextNode(part.text);
  const span = el('span', part.text, 'stat');
  span.style.color = color;
  return span;
}

function columnValue(column: StatColumn): HTMLSpanElement {
  const value = el('span', '', 'val');
  if (column.resources) {
    value.append(...column.resources.flatMap((r, i) => [
      ...(i > 0 ? [document.createTextNode(' + ')] : []),
      colorSquare(RESOURCE_COLORS[r], r),
      partNode({ text: r, resource: r }),
    ]));
    return value;
  }
  value.textContent = column.value;
  if (column.stat) value.style.color = statColor(column.stat);
  return value;
}

function columnNode(column: StatColumn): HTMLSpanElement {
  const node = el('span', '', column.resources ? 'col wide' : 'col');
  node.append(el('span', column.label, 'lbl'), columnValue(column));
  return node;
}

/** Base stats as fixed, aligned columns; specials / mod effects on the line below. */
function statBlockNode(entry: WordEntry): HTMLDivElement {
  const { columns, extras } = statBlock(entry.unit);
  const block = el('div', '', 'statblock');
  if (columns.length > 0) {
    const cols = el('div', '', 'cols');
    cols.append(...columns.map(columnNode));
    block.append(cols);
  }
  if (extras.length > 0) {
    const line = el('div', '', 'extras');
    line.append(...extras.flatMap((part, i) => (i === 0 ? [partNode(part)] : [document.createTextNode(' · '), partNode(part)])));
    block.append(line);
  }
  return block;
}

function wordNodes(entry: WordEntry): Node[] {
  const word = el('span', entry.word, entry.isCursed ? 'w cursed-word' : 'w');
  const nodes: Node[] = [word, colorSquare(KIND_COLORS[entry.unit.kind], KIND_LABELS[entry.unit.kind])];
  if (entry.isCursed) nodes.push(el('span', 'cursed', 'badge cursed-word'));
  return nodes;
}

function cell(className: string, ...children: (Node | string)[]): HTMLTableCellElement {
  const td = el('td', '', className);
  td.append(...children);
  return td;
}

function resultRow(e: WordEntry): HTMLTableRowElement {
  const row = el('tr');
  row.append(
    cell('word', ...wordNodes(e)),
    cell('', kindLabel(e.unit.kind)),
    cell('num', String(e.word.length)),
    cell('num', String(e.unit.budget)),
    cell('num', String(e.unit.scrabble)),
    cell('stats', statBlockNode(e)),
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

export function clearResults(body: HTMLElement, count: HTMLElement): void {
  body.replaceChildren();
  count.textContent = '';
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
  add('Budget / Points', `${entry.unit.budget} / ${entry.unit.scrabble}`);
  add('Stats', statBlockNode(entry));
  add('Definition', definition ? `(${definition.partOfSpeech}) ${definition.text}` : MISSING_DEFINITION_TEXT[definitionsState]);
  target.replaceChildren(tiles, list);
}
