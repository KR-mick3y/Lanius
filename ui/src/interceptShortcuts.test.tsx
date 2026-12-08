import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { cacheInterceptDrafts, useGlobalInterceptShortcuts } from './interceptShortcuts';
import * as api from './api/client';
vi.mock('./api/client', () => ({ getInterceptState: vi.fn(), patchInterceptRules: vi.fn(), forwardFlow: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
function Harness() { useGlobalInterceptShortcuts(() => {}); return null; }
it('forwards one selected edited packet from another workspace tab', async () => {
 vi.mocked(api.getInterceptState).mockResolvedValue({ rules: { enabled: true }, paused: [{ id:'first',phase:'request' },{ id:'second',phase:'request' }] } as Awaited<ReturnType<typeof api.getInterceptState>>);
 render(<Harness />);
 cacheInterceptDrafts({ 'second:request': 'GET /edited HTTP/1.1\r\nHost: example.test\r\n\r\n' }, 'second');
 fireEvent.keyDown(window, {key:'f',code:'KeyF',ctrlKey:true});
 await waitFor(() => expect(api.forwardFlow).toHaveBeenCalledTimes(1));
 expect(api.forwardFlow).toHaveBeenCalledWith('second', expect.objectContaining({path:'/edited'}));
 fireEvent.keyDown(window, {key:'t',code:'KeyT',ctrlKey:true});
 await waitFor(() => expect(api.patchInterceptRules).toHaveBeenCalledWith({enabled:false}));
});
