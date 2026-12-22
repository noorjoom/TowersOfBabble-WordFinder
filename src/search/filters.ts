import { MIN_PLAYABLE_LENGTH, type Kind, type Resource, type Unit, type WordEntry } from '../data/types';
import { compilePattern } from './pattern';
import { canBuildFrom, countLetters, parseRack } from './rack';

export type EntryFilter = (entry: WordEntry) => boolean;

/** Whether a word needs at least one of the chosen values, or every one of them. */
export type MatchMode = 'any' | 'all';

const matchesChosen = <T>(chosen: readonly T[], actual: readonly T[], mode: MatchMode): boolean =>
  mode === 'all' ? chosen.every((c) => actual.includes(c)) : chosen.some((c) => actual.includes(c));

/** Names of the special abilities (buildings) or stat deltas (modifiers) a unit has. */
export function statNamesOf(unit: Unit): readonly string[] {
  switch (unit.kind) {
    case 'TOWER':
    case 'HARVESTER':
      return unit.specials.map((s) => s.name);
    case 'MODIFIER_QUALITY':
    case 'MODIFIER_ACTION':
      return unit.deltas.map((d) => d.stat);
    case 'FACTORY':
    case 'UNKNOWN':
      return [];
  }
}

export function lengthFilter(minLength?: number, maxLength?: number): EntryFilter {
  const min = Math.max(MIN_PLAYABLE_LENGTH, minLength ?? 0);
  const max = maxLength ?? Number.POSITIVE_INFINITY;
  return (e) => e.isPlayable && e.word.length >= min && e.word.length <= max;
}

export function rackFilter(rackInput: string): EntryFilter | undefined {
  const rack = parseRack(rackInput);
  if (rack === '') return undefined;
  const rackCounts = countLetters(rack);
  return (e) => e.word.length <= rack.length && canBuildFrom(e.letterCounts, rackCounts);
}

export function patternFilter(patternInput: string): EntryFilter | undefined {
  if (patternInput.trim() === '') return undefined;
  const matches = compilePattern(patternInput);
  return (e) => matches(e.word);
}

export function kindFilter(kinds: readonly Kind[]): EntryFilter | undefined {
  if (kinds.length === 0) return undefined;
  const wanted = new Set<Unit['kind']>(kinds);
  return (e) => wanted.has(e.unit.kind);
}

/** Harvesters gathering any / all of the given resources. Non-harvesters never match. */
export function resourceFilter(resources: readonly Resource[], mode: MatchMode = 'any'): EntryFilter | undefined {
  if (resources.length === 0) return undefined;
  return (e) => e.unit.kind === 'HARVESTER' && matchesChosen(resources, e.unit.harvestResources, mode);
}

/** Entries having any / all of the given specials / delta stats. */
export function statFilter(stats: readonly string[], mode: MatchMode = 'any'): EntryFilter | undefined {
  if (stats.length === 0) return undefined;
  return (e) => matchesChosen(stats, statNamesOf(e.unit), mode);
}

export function cursedFilter(cursedOnly: boolean): EntryFilter | undefined {
  return cursedOnly ? (e) => e.isCursed : undefined;
}
