import type { CharMats } from '../mats.ts';
import type { Look } from '../look.ts';

/**
 * Archetype garment layered over the torso (torso group space: front surface ≈ z 0.176, y 0 .. 0.58; shirt
 * material is the agent color). Role gear (TorsoGear) is drawn after it. Use mats.outfit / mats.outfit2.
 * TODO(archetypes): implement look.outfit 'hoodie' | 'cardigan' | 'suit' | 'tee' | 'vest' ('none' draws nothing).
 */
export function Outfit({ look, mats }: { look: Look; mats: CharMats }) {
  void look;
  void mats;
  return null;
}
