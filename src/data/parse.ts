/**
 * Validating parsers for the game's StreamingAssets files.
 * Game data is external input, so every field is checked before use.
 */
import {
  DELTA_OPS, KINDS, RESOURCES,
  type DeltaOp, type Definition, type Kind, type Resource, type ResourceInput,
  type Special, type StatDelta, type Unit,
} from './types';

type Raw = Record<string, unknown>;

const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isOneOf = <T extends string>(options: readonly T[], v: unknown): v is T =>
  typeof v === 'string' && (options as readonly string[]).includes(v);
const WORD_RE = /^[a-z]+$/;

/** Reads typed fields from a raw object, throwing errors that name the field and entry. */
function reader(obj: Raw, context: string) {
  const fail = (msg: string): never => { throw new Error(`${context}: ${msg}`); };
  const num = (key: string): number => {
    const v = obj[key];
    return typeof v === 'number' && Number.isFinite(v) ? v : fail(`"${key}" must be a number`);
  };
  const str = (key: string): string => {
    const v = obj[key];
    return typeof v === 'string' ? v : fail(`"${key}" must be a string`);
  };
  const list = <T>(key: string, item: (v: unknown, at: string) => T): T[] => {
    const v = obj[key];
    if (!Array.isArray(v)) return fail(`"${key}" must be a list`);
    return v.map((x, i) => item(x, `"${key}" item ${i}`));
  };
  return { fail, num, str, list };
}

const special = (context: string) => (v: unknown, at: string): Special => {
  if (!isObject(v)) throw new Error(`${context}: ${at} must be an object`);
  const r = reader(v, `${context}: ${at}`);
  return { name: r.str('name'), value: r.num('value') };
};

const delta = (context: string) => (v: unknown, at: string): StatDelta => {
  if (!isObject(v)) throw new Error(`${context}: ${at} must be an object`);
  const r = reader(v, `${context}: ${at}`);
  const op = v.op;
  if (!isOneOf<DeltaOp>(DELTA_OPS, op)) return r.fail(`unknown op "${String(op)}"`);
  return { stat: r.str('stat'), op, value: r.num('value') };
};

const resource = (context: string) => (v: unknown, at: string): Resource => {
  if (!isOneOf<Resource>(RESOURCES, v)) throw new Error(`${context}: ${at}: unknown resource "${String(v)}"`);
  return v;
};

const resourceInput = (context: string) => (v: unknown, at: string): ResourceInput => {
  if (!isObject(v)) throw new Error(`${context}: ${at} must be an object`);
  const r = reader(v, `${context}: ${at}`);
  return { resource: resource(context)(v.resource, at), amount: r.num('amount') };
};

function buildUnit(kind: Kind, word: string, merged: Raw, context: string): Unit {
  const r = reader(merged, context);
  const base = { word, budget: r.num('budget'), scrabble: r.num('scrabble') };
  switch (kind) {
    case 'TOWER':
      return {
        ...base, kind, damage: r.num('damage'), range: r.num('range'), attackInterval: r.num('attackInterval'),
        health: r.num('health'), armor: r.num('armor'), targeting: r.str('targeting'),
        specials: r.list('specials', special(context)),
      };
    case 'HARVESTER':
      return {
        ...base, kind, health: r.num('health'), armor: r.num('armor'), harvestAmount: r.num('harvestAmount'),
        harvestInterval: r.num('harvestInterval'), harvestTypes: r.num('harvestTypes'),
        harvestRange: r.num('harvestRange'), harvestResources: r.list('harvestResources', resource(context)),
        specials: r.list('specials', special(context)),
      };
    case 'MODIFIER_QUALITY':
    case 'MODIFIER_ACTION':
      return { ...base, kind, deltas: r.list('deltas', delta(context)) };
    case 'FACTORY':
      return {
        ...base, kind, health: r.num('health'), productionInterval: r.num('productionInterval'),
        outputClass: r.str('outputClass'), inputs: r.list('inputs', resourceInput(context)),
      };
  }
}

/** Fallback values for fields a unit omits. Modifiers always fall back to an empty delta list. */
const BUILT_IN_FALLBACKS: Raw = { specials: [], deltas: [] };

function parseDefaults(value: unknown): Map<string, Raw> {
  if (value === undefined) return new Map();
  if (!Array.isArray(value)) throw new Error('units.json: "defaults" must be a list');
  const entries = value.filter(isObject).filter((d) => typeof d.kind === 'string');
  return new Map(entries.map((d) => [d.kind as string, d]));
}

function parseUnit(raw: unknown, index: number, defaults: Map<string, Raw>): Unit {
  const context = `units.json entry ${index}`;
  if (!isObject(raw)) throw new Error(`${context}: expected an object`);
  const kind = raw.kind;
  if (!isOneOf<Kind>(KINDS, kind)) throw new Error(`${context}: unknown kind "${String(kind)}"`);
  const word = typeof raw.word === 'string' ? raw.word.toLowerCase() : '';
  if (!WORD_RE.test(word)) throw new Error(`${context}: "word" must contain only letters`);
  const merged = { ...BUILT_IN_FALLBACKS, ...defaults.get(kind), ...raw };
  return buildUnit(kind, word, merged, `${context} (${word})`);
}

/** Parses units.json: `{ units: [...], defaults: [...] }`. Missing fields come from `defaults` per kind. */
export function parseUnitsFile(json: unknown): Unit[] {
  if (!isObject(json)) throw new Error('units.json: expected an object');
  if (!Array.isArray(json.units)) throw new Error('units.json: missing "units" list');
  const defaults = parseDefaults(json.defaults);
  return json.units.map((raw, i) => parseUnit(raw, i, defaults));
}

/** Parses a one-word-per-line list. Lines starting with # and blank lines are skipped. */
export function parseWordList(text: string): Set<string> {
  const words = text
    .split(/\r?\n/)
    .map((line) => line.trim().toLowerCase())
    .filter((line) => line !== '' && !line.startsWith('#'));
  return new Set(words);
}

/** Parses definitions.json: `{ defs: [{ w, p, d }] }`. */
export function parseDefinitionsFile(json: unknown): Map<string, Definition> {
  if (!isObject(json) || !Array.isArray(json.defs)) throw new Error('definitions.json: missing "defs" list');
  const result = new Map<string, Definition>();
  json.defs.forEach((raw: unknown, i: number) => {
    const ok = isObject(raw) && typeof raw.w === 'string' && typeof raw.p === 'string' && typeof raw.d === 'string';
    if (!ok) throw new Error(`definitions.json entry ${i}: expected { w, p, d } strings`);
    result.set((raw.w as string).toLowerCase(), { partOfSpeech: raw.p as string, text: raw.d as string });
  });
  return result;
}
