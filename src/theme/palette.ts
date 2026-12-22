/**
 * Colors taken from the game's own code (Assembly-CSharp.dll):
 * - KIND_COLORS: Building.TitleColor (both mod kinds share the same pink in the game)
 * - STAT_COLORS: UIDamageMeter.NameTint (the game only colors these stats)
 * - RESOURCE_COLORS: resource label tints
 * - CURSED_COLOR: "CURSED WORD" text color
 * - UI colors: accent orange and ink used across the game's HUD text
 */
import type { Resource, Unit } from '../data/types';

export const ACCENT_ORANGE = '#FF8E12';
export const INK = '#526A93';
export const CURSED_COLOR = '#B04FE0';

export const KIND_COLORS: Readonly<Record<Unit['kind'], string>> = {
  TOWER: '#FF9711',
  HARVESTER: '#B3D21A',
  FACTORY: '#5A8CE6',
  MODIFIER_QUALITY: '#E858A8',
  MODIFIER_ACTION: '#E858A8',
  /** Not a game color: neutral grey for words without game data. */
  UNKNOWN: '#6F7580',
};

export const RESOURCE_COLORS: Readonly<Record<Resource, string>> = {
  wood: '#7FBF88',
  ore: '#9C9C9C',
  crystal: '#80BEF1',
};

const STAT_COLORS: Readonly<Record<string, string>> = {
  crit: '#DCA600',
  damage: '#FF8200',
  range: '#00D9D8',
  slow: '#00B3ED',
  heal_aura: '#00CC9B',
  armor_buff_aura: '#7A68CF',
  dmg_buff_aura: '#CA6933',
  armor: '#5A6C82',
  burn_aura: '#FE6856',
};

/** Color for a stat name; stats the game doesn't color use the ink color. */
export const statColor = (stat: string): string => STAT_COLORS[stat] ?? INK;
