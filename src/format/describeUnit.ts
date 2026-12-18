import type { Kind, Resource, Special, StatDelta, Unit } from '../data/types';

export const KIND_LABELS: Readonly<Record<Kind, string>> = {
  TOWER: 'Tower',
  HARVESTER: 'Harvester',
  MODIFIER_QUALITY: 'Mod (quality)',
  MODIFIER_ACTION: 'Mod (action)',
  FACTORY: 'Factory',
};

/** One piece of a unit summary. `stat` / `resource` let the UI color it. */
export interface DescribedPart {
  readonly text: string;
  readonly stat?: string;
  readonly resource?: Resource;
}

const SEPARATOR = ' · ';
const RESOURCE_SEPARATOR = ' + ';
const MAX_DECIMALS = 2;

/** Rounds to at most 2 decimals and drops trailing zeros: 20.50 -> "20.5". */
const fmt = (value: number): string => String(Number(value.toFixed(MAX_DECIMALS)));

const plain = (text: string): DescribedPart => ({ text });
const specialPart = (s: Special): DescribedPart => ({ text: `${s.name} ${fmt(s.value)}`, stat: s.name });
const resourcePart = (r: Resource): DescribedPart => ({ text: r, resource: r });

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

/** Unit summary as separate parts, so the UI can color stats and resources. */
export function describeUnitParts(unit: Unit): DescribedPart[] {
  switch (unit.kind) {
    case 'TOWER':
      return [
        { text: `damage ${fmt(unit.damage)}`, stat: 'damage' }, { text: `range ${fmt(unit.range)}`, stat: 'range' },
        plain(`every ${fmt(unit.attackInterval)}s`), plain(`health ${fmt(unit.health)}`),
        { text: `armor ${fmt(unit.armor)}`, stat: 'armor' }, ...unit.specials.map(specialPart),
      ];
    case 'HARVESTER':
      return [
        ...unit.harvestResources.map(resourcePart),
        plain(`${fmt(unit.harvestAmount)} every ${fmt(unit.harvestInterval)}s`),
        plain(`range ${fmt(unit.harvestRange)}`), plain(`health ${fmt(unit.health)}`),
        ...unit.specials.map(specialPart),
      ];
    case 'MODIFIER_QUALITY':
    case 'MODIFIER_ACTION':
      return unit.deltas.map(deltaPart);
    case 'FACTORY':
      return [
        plain(`needs ${unit.inputs.map((i) => `${i.amount} ${i.resource}`).join(RESOURCE_SEPARATOR)}`),
        plain(`every ${fmt(unit.productionInterval)}s`),
      ];
  }
}

/** Text placed between two consecutive parts: resources are joined with " + ", everything else with " · ". */
export const separatorBetween = (a: DescribedPart, b: DescribedPart): string =>
  a.resource && b.resource ? RESOURCE_SEPARATOR : SEPARATOR;

/** One-line, human-readable summary of a unit's stats. */
export function describeUnit(unit: Unit): string {
  return describeUnitParts(unit)
    .map((part, i, parts) => (i === 0 ? part.text : separatorBetween(parts[i - 1]!, part) + part.text))
    .join('');
}
