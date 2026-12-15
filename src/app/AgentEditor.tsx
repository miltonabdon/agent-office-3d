import { useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { AgentSnapshot } from '../../shared/protocol.ts';
import { useT } from '../i18n/index.ts';
import { MAX_NAME, MAX_TITLE, ROLE_IDS, ROLES, isRoleId, projectKeyOf, type RoleId } from '../state/roles.ts';
import { profileFor, useOfficeStore } from '../state/store.ts';
import { CastCard } from './CastCard.tsx';
import { useIdentity } from './identity.ts';

/** Inline form to rename an agent and choose its role (or let the role follow what it does). */
export function AgentEditor({ agent, onDone }: { agent: AgentSnapshot; onDone: () => void }) {
  const t = useT();
  const uid = useId();
  const setProfile = useOfficeStore((s) => s.setProfile);
  const profile = useOfficeStore((s) => s.profiles[agent.key]);
  const setProjectProfile = useOfficeStore((s) => s.setProjectProfile);
  const project = projectKeyOf(agent.projectName);
  const canProject = agent.kind === 'main' && !!project;
  const projectDefault = useOfficeStore((s) => (project ? s.projectProfiles[project] : undefined));
  const shown = useOfficeStore((s) => profileFor(s, s.baseAgents[agent.key] ?? agent, agent.key)) ?? profile;
  const [forProject, setForProject] = useState(false);
  const baseName = useOfficeStore((s) => s.baseAgents[agent.key]?.name ?? agent.name);
  const live = useIdentity(agent);
  const [name, setName] = useState(shown?.name ?? '');
  const [role, setRole] = useState<'auto' | RoleId>(profile?.role ?? 'auto');
  const [title, setTitle] = useState(shown?.title ?? '');

  const save = (e: FormEvent) => {
    e.preventDefault();
    const next = { name, role: role === 'auto' ? undefined : role, title };
    setProfile(agent.key, next);
    if (canProject && forProject) setProjectProfile(project ?? undefined, next);
    onDone();
  };
  const reset = () => {
    setProfile(agent.key, null);
    onDone();
  };
  const clearProject = () => {
    setProjectProfile(project ?? undefined, null);
    onDone();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onDone();
    }
  };

  const field = 'w-full rounded-md border border-ink-700 bg-ink-950 px-2.5 py-1.5 text-sm text-ink-100 outline-none placeholder:text-ink-500 focus:border-brand/70';
  const label = 'mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-400';
  const liveRole = t(`role.${live.roleId}`);

  return (
    <form onSubmit={save} onKeyDown={onKey} aria-label={t('app.edit.title')} className="space-y-3 border-b border-ink-700 bg-ink-950/50 px-4 py-3">
      <div>
        <label htmlFor={`${uid}-name`} className={label}>
          {t('app.edit.name')}
        </label>
        <input id={`${uid}-name`} value={name} maxLength={MAX_NAME} autoFocus onChange={(e) => setName(e.target.value)} placeholder={t('app.edit.namePlaceholder', { name: baseName })} className={field} />
      </div>
      <div>
        <label htmlFor={`${uid}-role`} className={label}>
          {t('app.edit.role')}
        </label>
        <select
          id={`${uid}-role`}
          value={role}
          onChange={(e) => setRole(isRoleId(e.target.value) ? e.target.value : 'auto')}
          className={field}
        >
          <option value="auto">{t('app.edit.roleAuto')}</option>
          {ROLE_IDS.map((id) => (
            <option key={id} value={id}>
              {t(`role.${id}`)}
            </option>
          ))}
        </select>
        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-400">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ROLES[role === 'auto' ? live.roleId : role].color }} aria-hidden="true" />
          {role === 'auto' ? t('app.edit.roleNow', { role: liveRole }) : t(`role.${role}`)}
        </p>
      </div>
      <CastCard agentKey={agent.key} roleId={role === 'auto' ? live.roleId : role} color={agent.color} />
      <div>
        <label htmlFor={`${uid}-title`} className={label}>
          {t('app.edit.customTitle')}
        </label>
        <input id={`${uid}-title`} value={title} maxLength={MAX_TITLE} onChange={(e) => setTitle(e.target.value)} placeholder={t('app.edit.customTitlePlaceholder')} className={field} />
      </div>
      {canProject && (
        <div className="space-y-1">
          <label className="flex items-center gap-2 text-[12px] text-ink-200">
            <input type="checkbox" checked={forProject} onChange={(e) => setForProject(e.target.checked)} />
            {t('app.edit.forProject', { project: project ?? '' })}
          </label>
          {projectDefault && (
            <button type="button" onClick={clearProject} className="text-[11px] text-ink-300 underline hover:text-state-error">
              {t('app.edit.clearProject', { project: project ?? '' })}
            </button>
          )}
        </div>
      )}
      <p className="text-[11px] text-ink-500">{t('app.edit.hint')}</p>
      <div className="flex gap-2">
        <button type="submit" className="flex-1 rounded-md border border-brand bg-brand px-2.5 py-1.5 text-sm font-medium text-ink-950 hover:brightness-110">
          {t('app.edit.save')}
        </button>
        <button type="button" onClick={onDone} className="rounded-md border border-ink-700 px-2.5 py-1.5 text-sm text-ink-200 hover:border-ink-500">
          {t('app.edit.cancel')}
        </button>
        {profile && (
          <button type="button" onClick={reset} className="rounded-md border border-ink-700 px-2.5 py-1.5 text-sm text-ink-300 hover:border-state-error/60 hover:text-state-error">
            {t('app.edit.reset')}
          </button>
        )}
      </div>
    </form>
  );
}
