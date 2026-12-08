import type { ReplayTab } from '../tabs/replayModel';
import { updateTab, updateReplayGroup } from '../tabs/replayStore';
import { useT } from '../i18n';

export function replayGroups(tabs: ReplayTab[]) {
  return [...new Map(tabs.filter((tab) => tab.group).map((tab) => [tab.group!.id, tab.group!])).values()];
}

export function ReplayGroups({ tabs, active }: { tabs: ReplayTab[]; active: ReplayTab | null }) {
  const t = useT();
  const groups = replayGroups(tabs);
  return <div className="replay-group-controls">
    <label>{t('replay.group')} <select disabled={!active} value={active?.group?.id ?? ''}
      onChange={(event) => { if (active) updateTab(active.id, { group: groups.find((group) => group.id === event.target.value) ?? null }); }}>
      <option value="">{t('replay.ungrouped')}</option>
      {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
    </select></label>
    <button disabled={!active} onClick={() => { if (active) updateTab(active.id, { group: { id: crypto.randomUUID(), name: t('replay.newGroup'), color: '#648dcc', collapsed: false } }); }}>{t('replay.newGroup')}</button>
    {active?.group && <>
      <input aria-label={t('replay.groupName')} value={active.group.name} onChange={(event) => updateReplayGroup(active.group!.id, { name: event.target.value })} />
      <input type="color" aria-label={t('replay.groupColor')} value={active.group.color} onChange={(event) => updateReplayGroup(active.group!.id, { color: event.target.value })} />
    </>}
  </div>;
}
