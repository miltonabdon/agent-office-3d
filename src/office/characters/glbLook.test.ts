import { describe, expect, it } from 'vitest';
import { ROLE_IDS } from '../../state/roles.ts';
import { MODEL_FOR, partColor } from './glbLook.ts';
import { lookFor } from './look.ts';

const look = { ...lookFor('a'), outfit: 'none' as const };

describe('glbLook', () => {
  it('gives every role a model', () => {
    for (const role of ROLE_IDS) expect(MODEL_FOR[role]).toBeTruthy();
  });

  it('paints skin, hair, legs and feet with the role look', () => {
    expect(partColor('Body', 'Skin', look, '#000000')).toBe(look.skin);
    expect(partColor('Head', 'Hair', look, '#000000')).toBe(look.hairColor);
    expect(partColor('Legs', 'LightBlue', look, '#000000')).toBe(look.pants);
    expect(partColor('Legs', 'Skin', look, '#000000')).toBe(look.pants);
    expect(partColor('Feet', 'White', look, '#000000')).toBe(look.shoes);
  });

  it('dresses the torso in the agent color, or in the outfit color when the role has one', () => {
    expect(partColor('Body', 'Purple', look, '#123456')).toBe('#123456');
    expect(partColor('Body', 'Suit', { ...look, outfit: 'suit', outfitColor: '#222222' }, '#123456')).toBe('#222222');
  });

  it('keeps eyes and shirt details', () => {
    expect(partColor('Head', 'Eye', look, '#000000')).toBeNull();
    expect(partColor('Body', 'White', look, '#000000')).toBeNull();
  });
});
