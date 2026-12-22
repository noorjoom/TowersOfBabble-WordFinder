import type { Unit } from '../data/types';

/** Readable names for each unit kind. Stats are formatted in statCells.ts. */
export const KIND_LABELS: Readonly<Record<Unit['kind'], string>> = {
  TOWER: 'Tower',
  HARVESTER: 'Harvester',
  MODIFIER_QUALITY: 'Mod (quality)',
  MODIFIER_ACTION: 'Mod (action)',
  FACTORY: 'Factory',
  UNKNOWN: 'Unknown',
};
