/**
 * Types mirroring the game's StreamingAssets/units.json.
 * Every word in the game's dictionary is one "unit" with a kind and stats.
 */

export const KINDS = ['TOWER', 'HARVESTER', 'MODIFIER_QUALITY', 'MODIFIER_ACTION', 'FACTORY'] as const;
export type Kind = (typeof KINDS)[number];

export const RESOURCES = ['wood', 'ore', 'crystal'] as const;
export type Resource = (typeof RESOURCES)[number];

export const DELTA_OPS = ['add', 'mult', 'grant'] as const;
export type DeltaOp = (typeof DELTA_OPS)[number];

/** Shortest word the game lets you play. units.json still contains 2-letter words. */
export const MIN_PLAYABLE_LENGTH = 3;

export interface Special {
  readonly name: string;
  readonly value: number;
}

export interface StatDelta {
  readonly stat: string;
  readonly op: DeltaOp;
  readonly value: number;
}

export interface ResourceInput {
  readonly resource: Resource;
  readonly amount: number;
}

interface UnitBase {
  readonly word: string;
  readonly budget: number;
  readonly scrabble: number;
}

export interface TowerUnit extends UnitBase {
  readonly kind: 'TOWER';
  readonly damage: number;
  readonly range: number;
  readonly attackInterval: number;
  readonly health: number;
  readonly armor: number;
  readonly targeting: string;
  readonly specials: readonly Special[];
}

export interface HarvesterUnit extends UnitBase {
  readonly kind: 'HARVESTER';
  readonly health: number;
  readonly armor: number;
  readonly harvestAmount: number;
  readonly harvestInterval: number;
  readonly harvestTypes: number;
  readonly harvestRange: number;
  readonly harvestResources: readonly Resource[];
  readonly specials: readonly Special[];
}

export interface ModifierUnit extends UnitBase {
  readonly kind: 'MODIFIER_QUALITY' | 'MODIFIER_ACTION';
  readonly deltas: readonly StatDelta[];
}

/** Only present in units.json "defaults"; no real word currently uses it. */
export interface FactoryUnit extends UnitBase {
  readonly kind: 'FACTORY';
  readonly health: number;
  readonly productionInterval: number;
  readonly outputClass: string;
  readonly inputs: readonly ResourceInput[];
}

/** A cursed word the game lists without any unit data: only its points are known. */
export interface UnknownUnit {
  readonly kind: 'UNKNOWN';
  readonly word: string;
  readonly scrabble: number;
}

export type Unit = TowerUnit | HarvesterUnit | ModifierUnit | FactoryUnit | UnknownUnit;

export interface Definition {
  readonly partOfSpeech: string;
  readonly text: string;
}

export interface WordEntry {
  readonly word: string;
  readonly unit: Unit;
  readonly isCursed: boolean;
  /** False for words shorter than MIN_PLAYABLE_LENGTH. */
  readonly isPlayable: boolean;
  /** Count of each letter a..z (index 0..25). */
  readonly letterCounts: Uint8Array;
}
