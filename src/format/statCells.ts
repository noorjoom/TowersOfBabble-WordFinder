/**
 * Turns a unit's stats into uniform "cells": a short label over a value, with the
 * full name kept for hover text. Every kind (tower, harvester, mod) uses the same shape.
 */
import type { Resource, Special, StatDelta, Unit } from '../data/types';

export interface StatCell {
  /** Short upper-case label shown above the value, e.g. "ARM AURA". */
  readonly label: string;
  /** Full readable name for hover text and screen readers, e.g. "armor buff aura". */
  readonly name: string;
  readonly value: string;
  /** Game stat key, used to color the cell. */
  readonly stat?: string;
  readonly resources?: readonly Resource[];
  /** "base" = core stats of the building; "extra" = specials and mod effects. */
  readonly group: 'base' | 'extra';
}

const SHORT_LABELS: Readonly<Record<string, string>> = {
  damage: 'DMG', range: 'RNG', armor: 'ARM', toughness: 'TGH', attack_speed: 'ATK SPD',
  crit: 'CRIT', slow: 'SLOW', splash: 'SPLASH', pierce: 'PIERCE', chain: 'CHAIN',
  multishot: 'MULTI', knockback: 'KNOCK', stun: 'STUN', poison: 'POISON', armor_shred: 'SHRED',
  heal_aura: 'HEAL AURA', armor_buff_aura: 'ARM AURA', dmg_buff_aura: 'DMG AURA',
  firerate_buff_aura: 'SPD AURA', slow_aura: 'SLOW AURA', burn_aura: 'BURN AURA',
  harvest_amount: 'HRV AMT', harvest_speed: 'HRV SPD', harvest_aura: 'HRV AURA', multi_harvest: 'MULTI HRV',
};

/** Short label for a game stat; unknown stats become upper-case words. */
export const shortStatLabel = (stat: string): string =>
  SHORT_LABELS[stat] ?? stat.replaceAll('_', ' ').toUpperCase();

/** "armor_buff_aura" -> "armor buff aura". */
const readableName = (stat: string): string => stat.replaceAll('_', ' ');

const RESOURCE_SEPARATOR = ' + ';
/** Outside this range numbers print in exponent form, where exponent-shift rounding can't be used. */
const MIN_SHIFTABLE = 1e-6;
const MAX_SHIFTABLE = 1e21;

/**
 * Rounds half away from zero and drops trailing zeros: (0.705, 2) -> "0.71", (-0.75, 1) -> "-0.8".
 * Shifting via the exponent avoids binary float errors (0.705.toFixed(2) gives "0.70").
 */
function fmt(value: number, decimals: number): string {
  const magnitude = Math.abs(value);
  if (!Number.isFinite(value) || magnitude < MIN_SHIFTABLE || magnitude >= MAX_SHIFTABLE) {
    return String(Number(value.toFixed(decimals)));
  }
  const rounded = Number(`${Math.round(Number(`${magnitude}e${decimals}`))}e-${decimals}`);
  return String(value < 0 && rounded !== 0 ? -rounded : rounded);
}

const OP_NAMES: Readonly<Record<StatDelta['op'], string>> = { add: 'adds', mult: 'multiplies', grant: 'grants' };

function deltaValue(d: StatDelta, decimals: number): string {
  switch (d.op) {
    case 'add':
      return `${d.value >= 0 ? '+' : ''}${fmt(d.value, decimals)}`;
    case 'mult':
      return `×${fmt(d.value, decimals)}`;
    case 'grant':
      return fmt(d.value, decimals);
  }
}

const specialCell = (decimals: number) => (s: Special): StatCell =>
  ({ label: shortStatLabel(s.name), name: readableName(s.name), value: fmt(s.value, decimals), stat: s.name, group: 'extra' });

const deltaCell = (decimals: number) => (d: StatDelta): StatCell => ({
  label: shortStatLabel(d.stat), name: `${readableName(d.stat)} (${OP_NAMES[d.op]})`,
  value: deltaValue(d, decimals), stat: d.stat, group: 'extra',
});

/** All stat cells for a unit: base cells first, then specials / mod effects. */
export function statCells(unit: Unit, decimals: number): StatCell[] {
  const n = (v: number) => fmt(v, decimals);
  switch (unit.kind) {
    case 'TOWER':
      return [
        { label: 'DMG', name: 'damage', value: n(unit.damage), stat: 'damage', group: 'base' },
        { label: 'RNG', name: 'range', value: n(unit.range), stat: 'range', group: 'base' },
        { label: 'SPD', name: 'seconds between attacks', value: `${n(unit.attackInterval)}s`, group: 'base' },
        { label: 'HP', name: 'health', value: n(unit.health), group: 'base' },
        { label: 'ARM', name: 'armor', value: n(unit.armor), stat: 'armor', group: 'base' },
        ...unit.specials.map(specialCell(decimals)),
      ];
    case 'HARVESTER':
      return [
        { label: 'RES', name: 'resources', value: unit.harvestResources.join(RESOURCE_SEPARATOR), resources: unit.harvestResources, group: 'base' },
        { label: 'AMT', name: 'amount per harvest', value: n(unit.harvestAmount), group: 'base' },
        { label: 'EVERY', name: 'seconds between harvests', value: `${n(unit.harvestInterval)}s`, group: 'base' },
        { label: 'RNG', name: 'harvest range', value: n(unit.harvestRange), group: 'base' },
        { label: 'HP', name: 'health', value: n(unit.health), group: 'base' },
        ...unit.specials.map(specialCell(decimals)),
      ];
    case 'MODIFIER_QUALITY':
    case 'MODIFIER_ACTION':
      return unit.deltas.map(deltaCell(decimals));
    case 'FACTORY':
      return [
        { label: 'NEEDS', name: 'inputs', value: unit.inputs.map((i) => `${i.amount} ${i.resource}`).join(RESOURCE_SEPARATOR), group: 'base' },
        { label: 'EVERY', name: 'seconds per output', value: `${n(unit.productionInterval)}s`, group: 'base' },
      ];
    case 'UNKNOWN':
      return [];
  }
}
