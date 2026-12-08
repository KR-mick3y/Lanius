import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithI18n as render, t } from '../test-utils';
import { HashIdentifier } from './HashIdentifier';
afterEach(() => { cleanup();vi.unstubAllGlobals(); });
it('identifies locally through the engine and hides stale candidates after editing', async () => {
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({candidates:[{name:'MD5'},{name:'MD4'}]})})));
 const view=render(<HashIdentifier input="d41d8cd98f00b204e9800998ecf8427e" />);
 fireEvent.click(screen.getByText(t('decoder.identifyHash')));
 expect(await screen.findByText('MD5')).toBeTruthy();
 expect(screen.getByText('MD4')).toBeTruthy();
 view.rerender(<HashIdentifier input="different" />);
 expect(screen.queryByText('MD5')).toBeNull();
});
