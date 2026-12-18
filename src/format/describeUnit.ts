import type { Kind, Resource, Special, StatDelta, Unit } from '../data/types';

export const KIND_LABELS: Readonly<Record<Kind, string>> = {
  TOWER: 'Tower',
  HARVESTER: 'Harvester',
  MODIFIER_QUALITY: 'Mod (quality)',
  MODIFIER_ACTION: 'Mod (action)',
  FACTORY: 'Factory',
};

/** One special / mod effect. `stat` / `resource` let the UI color it. */
export interface DescribedPart {
  readonly text: string;
  readonly stat?: string;
  readonly resource?: Resource;
}

/** One fixed base-stat column (same position on every row of the same kind). */
export interface StatColumn {
  readonly label: string;
  readonly value: string;
  readonly stat?: string;
  readonly resources?: readonly Resource[];
}

/** Base stats as aligned columns, plus specials / mod effects as colored extras. */
export interface StatBlock {
  readonly columns: readonly StatColumn[];
  readonly extras: readonly DescribedPart[];
}

const RESOURCE_SEPARATOR = ' + ';
const MAX_DECIMALS = 2;
/** Outside this range numbers print in exponent form, where the exponent-shift rounding can't be used. */
const MIN_SHIFTABLE = 1e-6;
const MAX_SHIFTABLE = 1e21;

/**
 * Rounds half away from zero to at most 2 decimals and drops trailing zeros:
 * 20.50 -> "20.5", 0.705 -> "0.71", -0.705 -> "-0.71".
 * Shifting via the exponent avoids binary float errors (0.705.toFixed(2) gives "0.70").
 */
function fmt(value: number): string {
  const magnitude = Math.abs(value);
  if (!Number.isFinite(value) || magnitude < MIN_SHIFTABLE || magnitude >= MAX_SHIFTABLE) {
    return String(Number(value.toFixed(MAX_DECIMALS)));
  }
  const rounded = Number(`${Math.round(Number(`${magnitude}e${MAX_DECIMALS}`))}e-${MAX_DECIMALS}`);
  return String(value < 0 && rounded !== 0 ? -rounded : rounded);
}

const specialPart = (s: Special): DescribedPart => ({ text: `${s.name} ${fmt(s.value)}`, stat: s.name });

function deltaPart(d: StatDelta): DescribedPart {
  switch (d.op) {
    case 'add':
      return { text: `${d.value >= 0 ? '+' : ''}${fmt(d.value)} ${d.stat}`, stat: d.stat };
    case 'mult':
      return { text: `×${fmt(d.value)} ${d.stat}`, stat: d.stat };
    case 'grant':
      return { text: `grants ${d.stat} ${fmt(d.value)}`, stat: d.stat };
  }
}

/** Splits a unit's stats into fixed columns and extras for the results table and lookup card. */
export function statBlock(unit: Unit): StatBlock {
  switch (unit.kind) {
    case 'TOWER':
      return {
        columns: [
          { label: 'DMG', value: fmt(unit.damage), stat: 'damage' },
          { label: 'RNG', value: fmt(unit.range), stat: 'range' },
          { label: 'SPD', value: `${fmt(unit.attackInterval)}s` },
          { label: 'HP', value: fmt(unit.health) },
          { label: 'ARM', value: fmt(unit.armor), stat: 'armor' },
        ],
        extras: unit.specials.map(specialPart),
      };
    case 'HARVESTER':
      return {
        columns: [
          { label: 'RES', value: unit.harvestResources.join(RESOURCE_SEPARATOR), resources: unit.harvestResources },
          { label: 'YIELD', value: `${fmt(unit.harvestAmount)} / ${fmt(unit.harvestInterval)}s` },
          { label: 'RNG', value: fmt(unit.harvestRange) },
          { label: 'HP', value: fmt(unit.health) },
        ],
        extras: unit.specials.map(specialPart),
      };
    case 'MODIFIER_QUALITY':
    case 'MODIFIER_ACTION':
      return { columns: [], extras: unit.deltas.map(deltaPart) };
    case 'FACTORY':
      return {
        columns: [
          { label: 'NEEDS', value: unit.inputs.map((i) => `${i.amount} ${i.resource}`).join(RESOURCE_SEPARATOR) },
          { label: 'EVERY', value: `${fmt(unit.productionInterval)}s` },
        ],
        extras: [],
      };
  }
}
