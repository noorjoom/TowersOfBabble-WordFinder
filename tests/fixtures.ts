/** Small hand-made units.json-shaped data for unit tests. */

export const DEFAULTS = [
  { word: '__default__', kind: 'TOWER', budget: 127.1, scrabble: 11, damage: 5, range: 4, attackInterval: 1, health: 100, armor: 1, targeting: 'nearest', specials: [], deltas: [] },
  { word: '__default__', kind: 'HARVESTER', budget: 127.1, scrabble: 11, health: 120, armor: 0, harvestAmount: 2, harvestInterval: 3.2, harvestTypes: 1, harvestRange: 3, harvestResources: ['wood'], specials: [], deltas: [] },
  { word: '__default__', kind: 'FACTORY', budget: 127.1, scrabble: 11, health: 120, productionInterval: 25, outputClass: 'ANY', inputs: [{ resource: 'wood', amount: 8 }], specials: [], deltas: [] },
];

export const tower = (word: string, extra: Record<string, unknown> = {}) => ({
  word, kind: 'TOWER', budget: 10, scrabble: 5, damage: 3, range: 4, attackInterval: 1, health: 100, armor: 1, targeting: 'nearest', ...extra,
});

export const harvester = (word: string, resources: string[], extra: Record<string, unknown> = {}) => ({
  word, kind: 'HARVESTER', budget: 12, scrabble: 4, health: 120, harvestAmount: 2, harvestInterval: 3.2, harvestTypes: resources.length, harvestRange: 3, harvestResources: resources, ...extra,
});

export const modifier = (word: string, kind: 'MODIFIER_QUALITY' | 'MODIFIER_ACTION', deltas: unknown[] = []) => ({
  word, kind, budget: 4, scrabble: 2, deltas,
});

export const unitsFile = (units: unknown[]) => ({ units, defaults: DEFAULTS });

/** A tiny dictionary used across search tests. */
export const SAMPLE_UNITS = [
  tower('to'), // 2 letters: in dictionary but not playable
  tower('cat', { specials: [{ name: 'splash', value: 3 }] }),
  tower('act'),
  tower('tact'),
  harvester('axe', ['wood']),
  harvester('ore', ['ore', 'crystal'], { specials: [{ name: 'harvest_aura', value: 4 }] }),
  modifier('cute', 'MODIFIER_QUALITY', [{ stat: 'armor', op: 'add', value: 1.4 }]),
  modifier('acting', 'MODIFIER_ACTION', [{ stat: 'slow', op: 'grant', value: 47 }]),
  tower('casting'),
  tower('damn'), // cursed in tests
  tower('slur'), // blacklisted in tests
];
