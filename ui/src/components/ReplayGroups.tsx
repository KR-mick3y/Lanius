import type { ReplayGroup } from '../tabs/replayModel';
import { updateTab, updateReplayGroup } from '../tabs/replayStore';
import { useT } from '../i18n';

export function replayGroups(tabs: { id: string; group?: ReplayGroup | null }[]) {
  return [...new Map(tabs.filter((tab) => tab.group).map((tab) => [tab.group!.id, tab.group!])).values()];
}

export function ReplayGroups({ tabs, active, assign = (id, group) => updateTab(id, { group }), update = updateReplayGroup }: {
  tabs: { id: string; group?: ReplayGroup | null }[]; active: { id: string; group?: ReplayGroup | null } | null;
  assign?: (id: string, group: ReplayGroup | null) => void;
  update?: (id: string, patch: Partial<ReplayGroup>) => void;
}) {
  const t = useT();
  const groups = replayGroups(tabs);
  return <div className="replay-group-controls">
    <label>{t('replay.group')} <select disabled={!active} value={active?.group?.id ?? ''}
      onChange={(event) => { if (active) assign(active.id, groups.find((group) => group.id === event.target.value) ?? null); }}>
      <option value="">{t('replay.ungrouped')}</option>
      {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
    </select></label>
    <button disabled={!active} onClick={() => { if (active) assign(active.id, { id: crypto.randomUUID(), name: t('replay.newGroup'), color: '#648dcc', collapsed: false }); }}>{t('replay.newGroup')}</button>
    {active?.group && <>
      <input aria-label={t('replay.groupName')} value={active.group.name} onChange={(event) => update(active.group!.id, { name: event.target.value })} />
      <input type="color" aria-label={t('replay.groupColor')} value={active.group.color} onChange={(event) => update(active.group!.id, { color: event.target.value })} />
    </>}
  </div>;
}
