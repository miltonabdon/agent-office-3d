/**
 * Identity of an agent in the UI: display name (already overridden in the store), resolved role
 * id and the label to show for it (custom title > fixed role > the agent's own specific role >
 * the role derived from what it is doing right now).
 */
import type { AgentSnapshot } from '../../shared/protocol.ts';
import { useT } from '../i18n/index.ts';
import { profileFor, roleIdOf, useOfficeStore } from '../state/store.ts';
import { isGenericRole, ROLES, type RoleDef, type RoleId } from '../state/roles.ts';

export interface Identity {
  roleId: RoleId;
  def: RoleDef;
  /** Long label ("Arquiteto", "Tech Lead", "Backend Developer"). */
  label: string;
  /** Short badge ("ARQ"); the custom title is not shortened. */
  short: string;
}

export function useIdentity(agent: Pick<AgentSnapshot, 'key' | 'kind' | 'role' | 'projectName'>): Identity {
  const t = useT();
  const roleId = useOfficeStore((s) => roleIdOf(s, agent.key));
  const profile = useOfficeStore((s) => profileFor(s, s.baseAgents[agent.key] ?? agent, agent.key));
  const baseRole = useOfficeStore((s) => s.baseAgents[agent.key]?.role ?? agent.role);
  const fixed = profile?.role && profile.role !== 'auto';
  const label = profile?.title ?? (!fixed && baseRole && !isGenericRole(baseRole) ? baseRole : t(`role.${roleId}`));
  return { roleId, def: ROLES[roleId], label, short: profile?.title ?? t(`role.short.${roleId}`) };
}
