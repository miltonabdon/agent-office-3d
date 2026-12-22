import type { RoleId } from './roles.ts';

/**
 * Optional character first names shown next to each role (setting `castNames`, off by default).
 * Parody easter egg, fork only: first names, no logos, faces or official assets.
 */
export const CAST_NAMES: Readonly<Record<RoleId, string>> = {
  dev: 'Richard',
  qa: 'Dinesh',
  architect: 'Bachman',
  designer: 'Jared',
  devops: 'Gilfoyle',
  pm: 'Monica',
  security: 'Big Head',
  analyst: 'Laurie',
  gavin: 'Gavin',
};

/** The character name for a role, or null while the setting is off. */
export function castNameFor(roleId: RoleId, enabled: boolean): string | null {
  return enabled ? CAST_NAMES[roleId] : null;
}
