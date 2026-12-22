/** Entry point for the HUD UI: wires inputs to the search logic. */
import type { Dictionary } from './data/dictionary';
import { fetchDefinitions, fetchDictionary } from './data/fetchGameData';
import { KINDS, RESOURCES, type Definition, type Kind, type Resource } from './data/types';
import { KIND_LABELS } from './format/describeUnit';
import type { MatchMode } from './search/filters';
import { lookupWord } from './search/lookup';
import { PATTERN_HELP } from './search/pattern';
import { parseRack } from './search/rack';
import { availableStats, search, type SearchQuery, type SortBy } from './search/search';
import { ACCENT_ORANGE, CURSED_COLOR, INK, KIND_COLORS, RESOURCE_COLORS, statColor } from './theme/palette';
import { debounce } from './ui/debounce';
import { createRackPanel } from './ui/rackPanel';
import { byId, colorSquare, el, renderLookup, type DefinitionsState, type UseWord } from './ui/render';
import { createResultsView, type ResultsView } from './ui/resultsView';

const DATA_BASE_URL = import.meta.env.BASE_URL;
/** FACTORY has no words in units.json, so it is not offered as a filter. */
const FILTERABLE_KINDS = KINDS.filter((k) => k !== 'FACTORY');

let definitions: Map<string, Definition> | undefined;
let definitionsState: DefinitionsState = 'loading';

/** Pill-shaped toggle chips with a colored square, like the game's kind markers. */
function addChips(container: HTMLElement, values: readonly string[], label: (v: string) => string, color: (v: string) => string): void {
  for (const value of values) {
    const box = el('input');
    box.type = 'checkbox';
    box.value = value;
    const chip = el('label', '', 'chip');
    chip.append(box, colorSquare(color(value), label(value)), label(value));
    container.append(chip);
  }
}

/** Exposes the game colors from palette.ts to the stylesheet. */
function applyPalette(): void {
  const root = document.documentElement.style;
  root.setProperty('--accent', ACCENT_ORANGE);
  root.setProperty('--ink', INK);
  root.setProperty('--cursed', CURSED_COLOR);
}

/** Values of the ticked chips. Checkboxes only: a group may also hold its Any / All radios. */
const checkedValues = (container: HTMLElement): string[] =>
  [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:checked')].map((b) => b.value);

const matchMode = (container: HTMLElement): MatchMode =>
  container.querySelector('input[type="radio"][value="all"]:checked') ? 'all' : 'any';

const optionalNumber = (input: HTMLInputElement): number | undefined =>
  input.value.trim() === '' ? undefined : Number(input.value);

function readQuery(): SearchQuery {
  return {
    rack: byId<HTMLInputElement>('rack').value,
    pattern: byId<HTMLInputElement>('pattern').value,
    kinds: checkedValues(byId('kinds')) as Kind[],
    resources: checkedValues(byId('resources')) as Resource[],
    resourceMatch: matchMode(byId('resources')),
    stats: checkedValues(byId('stats')),
    statMatch: matchMode(byId('stats')),
    cursedOnly: byId<HTMLInputElement>('cursed-only').checked,
    sortBy: byId<HTMLSelectElement>('sort-by').value as SortBy,
    minLength: optionalNumber(byId('min-length')),
    maxLength: optionalNumber(byId('max-length')),
  };
}

function runSearch(dict: Dictionary, results: ResultsView, useWord: UseWord): void {
  const error = byId('error');
  try {
    const query = readQuery();
    const hasRack = parseRack(query.rack ?? '') !== '';
    results.show(search(dict, query), hasRack ? useWord : undefined);
    error.textContent = '';
  } catch (e) {
    results.clear();
    error.textContent = e instanceof Error ? e.message : String(e);
  }
}

function runLookup(dict: Dictionary): void {
  const input = byId<HTMLInputElement>('lookup').value;
  const result = input.trim() === '' ? undefined : lookupWord(dict, definitions, input);
  renderLookup(result, byId('lookup-result'), definitionsState);
}

function setUpControls(dict: Dictionary): void {
  byId('pattern-help').textContent = PATTERN_HELP;
  addChips(byId('kinds'), FILTERABLE_KINDS, (k) => KIND_LABELS[k as Kind], (k) => KIND_COLORS[k as Kind]);
  addChips(byId('resources'), RESOURCES, (r) => r, (r) => RESOURCE_COLORS[r as Resource]);
  addChips(byId('stats'), availableStats(dict), (s) => s.replaceAll('_', ' '), statColor);
  const results = createResultsView(byId('results'), byId('count'), byId('show-more'));
  const refreshResults = (): void => runSearch(dict, results, rackPanel.useWord);
  const rackPanel = createRackPanel(dict, refreshResults);
  const onSearchChange = debounce(refreshResults);
  for (const id of ['rack', 'pattern', 'min-length', 'max-length', 'kinds', 'resources', 'stats', 'cursed-only', 'sort-by']) {
    // Not "change": it also fires when a text field loses focus, which would reset the loaded rows.
    byId(id).addEventListener('input', onSearchChange);
  }
  byId('lookup').addEventListener('input', debounce(() => runLookup(dict)));
}

async function start(): Promise<void> {
  applyPalette();
  const status = byId('status');
  try {
    const dict = await fetchDictionary(DATA_BASE_URL);
    status.textContent = `${dict.size.toLocaleString()} words loaded.`;
    setUpControls(dict);
    fetchDefinitions(DATA_BASE_URL)
      .then((defs) => { definitions = defs; definitionsState = 'loaded'; })
      .catch((e: unknown) => {
        definitionsState = 'failed';
        status.textContent += ` Definitions failed to load: ${String(e)}`;
      })
      .finally(() => runLookup(dict));
  } catch (e) {
    status.textContent = `Could not load the dictionary: ${e instanceof Error ? e.message : String(e)}`;
  }
}

void start();
