import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithI18n as render, t } from '../test-utils';
import { ReplayGroups } from './ReplayGroups';
import { addTab, getTabs, resetTabs, setTabs, updateReplayGroup, updateTab } from '../tabs/replayStore';
import { emptyTab } from '../tabs/replayModel';
afterEach(() => { cleanup(); resetTabs(); });
it('numbers new tabs and restores the sequence and group metadata', () => {
 const a=addTab(emptyTab()); const b=addTab(emptyTab());
 expect([a.title,b.title]).toEqual(['1','2']);
 const group={id:'group',name:'Login',color:'#ff0000',collapsed:false};
 updateTab(a.id,{group});updateTab(b.id,{group});updateReplayGroup('group',{collapsed:true,name:'Auth'});
 const saved=JSON.parse(JSON.stringify(getTabs()));resetTabs();setTabs(saved);
 expect(getTabs()[0].group).toMatchObject({name:'Auth',collapsed:true});
 expect(addTab(emptyTab()).title).toBe('3');
});
it('creates a group for the selected request', () => {
 const tab=addTab(emptyTab());
 render(<ReplayGroups tabs={getTabs()} active={tab} />);
 fireEvent.click(screen.getByText(t('replay.newGroup')));
 expect(getTabs()[0].group?.name).toBe(t('replay.newGroup'));
});
