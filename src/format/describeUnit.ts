import type { Kind, Special, StatDelta, Unit } from '../data/types';

export const KIND_LABELS: Readonly<Record<Kind, string>> = {
  TOWER: 'Tower',
  HARVESTER: 'Harvester',
  MODIFIER_QUALITY: 'Mod (quality)',
  MODIFIER_ACTION: 'Mod (action)',
  FACTORY: 'Factory',
};

const SEPARATOR = ' · ';
const MAX_DECIMALS = 2;

/** Rounds to at most 2 decimals and drops trailing zeros: 20.50 -> "20.5". */
const fmt = (value: number): string => String(Number(value.toFixed(MAX_DECIMALS)));

const describeSpecial = (s: Special) => `${s.name} ${fmt(s.value)}`;

function describeDelta(d: StatDelta): string {
  switch (d.op) {
    case 'add':
      return `${d.value >= 0 ? '+' : ''}${fmt(d.value)} ${d.stat}`;
    case 'mult':
      return `×${fmt(d.value)} ${d.stat}`;
    case 'grant':
      return `grants ${d.stat} ${fmt(d.value)}`;
  }
}

/** One-line, human-readable summary of a unit's stats. */
export function describeUnit(unit: Unit): string {
  switch (unit.kind) {
    case 'TOWER':
      return [
        `damage ${fmt(unit.damage)}`, `range ${fmt(unit.range)}`, `every ${fmt(unit.attackInterval)}s`,
        `health ${fmt(unit.health)}`, `armor ${fmt(unit.armor)}`, ...unit.specials.map(describeSpecial),
      ].join(SEPARATOR);
    case 'HARVESTER':
      return [
        unit.harvestResources.join(' + '), `${fmt(unit.harvestAmount)} every ${fmt(unit.harvestInterval)}s`,
        `range ${fmt(unit.harvestRange)}`, `health ${fmt(unit.health)}`, ...unit.specials.map(describeSpecial),
      ].join(SEPARATOR);
    case 'MODIFIER_QUALITY':
    case 'MODIFIER_ACTION':
      return unit.deltas.map(describeDelta).join(SEPARATOR);
    case 'FACTORY':
      return [
        `needs ${unit.inputs.map((i) => `${i.amount} ${i.resource}`).join(' + ')}`,
        `every ${fmt(unit.productionInterval)}s`,
      ].join(SEPARATOR);
  }
}
