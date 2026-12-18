import { describe, expect, test } from 'vitest';
import { CURSED_COLOR, INK, KIND_COLORS, RESOURCE_COLORS, statColor } from '../src/theme/palette';

describe('palette (colors taken from the game code)', () => {
  test('kind colors match Building.TitleColor', () => {
    expect(KIND_COLORS.TOWER).toBe('#FF9711');
    expect(KIND_COLORS.HARVESTER).toBe('#B3D21A');
    expect(KIND_COLORS.FACTORY).toBe('#5A8CE6');
  });

  test('both mod kinds use the same pink, like the game', () => {
    expect(KIND_COLORS.MODIFIER_QUALITY).toBe('#E858A8');
    expect(KIND_COLORS.MODIFIER_ACTION).toBe('#E858A8');
  });

  test('resource and cursed colors', () => {
    expect(RESOURCE_COLORS).toEqual({ wood: '#7FBF88', ore: '#9C9C9C', crystal: '#80BEF1' });
    expect(CURSED_COLOR).toBe('#B04FE0');
  });

  test('stats the game colors get their color; others fall back to ink', () => {
    expect(statColor('crit')).toBe('#DCA600');
    expect(statColor('slow')).toBe('#00B3ED');
    expect(statColor('splash')).toBe(INK);
  });
});
