/** Entry point for the plain shell UI: wires inputs to the search logic. */
import type { Dictionary } from './data/dictionary';
import { fetchDefinitions, fetchDictionary } from './data/fetchGameData';
import { KINDS, RESOURCES, type Definition, type Kind, type Resource } from './data/types';
import { KIND_LABELS } from './format/describeUnit';
import { lookupWord } from './search/lookup';
import { PATTERN_HELP } from './search/pattern';
import { availableStats, search, type SearchQuery } from './search/search';
import { byId, clearResults, el, renderLookup, renderResults, type DefinitionsState } from './ui/render';

const DATA_BASE_URL = import.meta.env.BASE_URL;
const INPUT_DEBOUNCE_MS = 150;
/** FACTORY has no words in units.json, so it is not offered as a filter. */
const FILTERABLE_KINDS = KINDS.filter((k) => k !== 'FACTORY');

let definitions: Map<string, Definition> | undefined;
let definitionsState: DefinitionsState = 'loading';

function addCheckboxes(container: HTMLElement, values: readonly string[], label: (v: string) => string): void {
  for (const value of values) {
    const box = el('input');
    box.type = 'checkbox';
    box.value = value;
    const wrapper = el('label');
    wrapper.append(box, ` ${label(value)}`);
    container.append(wrapper);
  }
}

const checkedValues = (container: HTMLElement): string[] =>
  [...container.querySelectorAll<HTMLInputElement>('input:checked')].map((b) => b.value);

const optionalNumber = (input: HTMLInputElement): number | undefined =>
  input.value.trim() === '' ? undefined : Number(input.value);

function readQuery(): SearchQuery {
  return {
    rack: byId<HTMLInputElement>('rack').value,
    pattern: byId<HTMLInputElement>('pattern').value,
    kinds: checkedValues(byId('kinds')) as Kind[],
    resources: checkedValues(byId('resources')) as Resource[],
    stats: [...byId<HTMLSelectElement>('stats').selectedOptions].map((o) => o.value),
    minLength: optionalNumber(byId('min-length')),
    maxLength: optionalNumber(byId('max-length')),
  };
}

function runSearch(dict: Dictionary): void {
  const error = byId('error');
  try {
    renderResults(search(dict, readQuery()), byId('results'), byId('count'));
    error.textContent = '';
  } catch (e) {
    clearResults(byId('results'), byId('count'));
    error.textContent = e instanceof Error ? e.message : String(e);
  }
}

function runLookup(dict: Dictionary): void {
  const input = byId<HTMLInputElement>('lookup').value;
  const result = input.trim() === '' ? undefined : lookupWord(dict, definitions, input);
  renderLookup(result, byId('lookup-result'), definitionsState);
}

function debounce(fn: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, INPUT_DEBOUNCE_MS);
  };
}

function setUpControls(dict: Dictionary): void {
  byId('pattern-help').textContent = PATTERN_HELP;
  addCheckboxes(byId('kinds'), FILTERABLE_KINDS, (k) => KIND_LABELS[k as Kind]);
  addCheckboxes(byId('resources'), RESOURCES, (r) => r);
  byId('stats').append(...availableStats(dict).map((s) => {
    const option = el('option', s);
    option.value = s;
    return option;
  }));
  const onSearchChange = debounce(() => runSearch(dict));
  for (const id of ['rack', 'pattern', 'min-length', 'max-length', 'kinds', 'resources', 'stats']) {
    byId(id).addEventListener('input', onSearchChange);
    byId(id).addEventListener('change', onSearchChange);
  }
  byId('lookup').addEventListener('input', debounce(() => runLookup(dict)));
}

async function start(): Promise<void> {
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
