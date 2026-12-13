import { describe, expect, it } from 'vitest';
import { hasString, registerStrings, t } from '@/core/i18n';
import { STRINGS } from '@/data/strings';

describe('i18n', () => {
  it('looks up shared strings', () => {
    expect(t('menu.quickplay')).toBe('Quick Play');
    expect(t('menu.tournament')).toBe('Party Tournament');
    expect(t('lobby.press_to_join')).toBe('Press A to join');
  });
  it('interpolates and leaves unknown placeholders', () => {
    expect(t('results.wins', { name: 'Max' })).toBe('Max wins!');
    expect(t('results.wins')).toBe('{name} wins!');
    expect(t('device.xbox', { n: 2 })).toBe('Xbox Controller 2');
  });
  it('returns the key when missing', () => {
    expect(t('nope.missing')).toBe('nope.missing');
  });
  it('registers namespaced strings without double prefixing', () => {
    registerStrings('bomb', { sudden_death: 'Sudden death!', 'bomb.fuse': 'Fuse {n}' });
    expect(t('bomb.sudden_death')).toBe('Sudden death!');
    expect(t('bomb.fuse', { n: 3 })).toBe('Fuse 3');
    expect(hasString('bomb.bomb.fuse')).toBe(false);
  });
  it('table is flat strings with dotted keys', () => {
    for (const [k, v] of Object.entries(STRINGS)) {
      expect(k).toMatch(/^[a-z0-9_]+(\.[A-Za-z0-9_]+)+$/);
      expect(typeof v).toBe('string');
    }
  });
});
