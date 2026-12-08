import { useEffect, useRef } from 'react';
import { getInterceptState, patchInterceptRules, forwardFlow } from './api/client';
import { editsFromText } from './tabs/interceptModel';
import { useShortcuts } from './useShortcut';

let heldDrafts: Record<string, string> = {};
let selectedId: string | null = null;
export function cacheInterceptDrafts(drafts: Record<string, string>, selected: string | null) {
  heldDrafts = drafts;
  selectedId = selected;
}

/** Fallback outside Proxy; visible editors register higher-priority handlers. */
export function useGlobalInterceptShortcuts(onError: (message: string) => void) {
  const busy = useRef(false);
  useEffect(() => { cacheInterceptDrafts({}, null); return () => cacheInterceptDrafts({}, null); }, []);
  const act = async (kind: 'toggle' | 'forward') => {
    if (busy.current) return;
    busy.current = true;
    try {
      const state = await getInterceptState();
      if (kind === 'toggle') await patchInterceptRules({ enabled: !state.rules.enabled });
      else {
        const held = state.paused.find((flow) => flow.id === selectedId) ?? state.paused[0];
        if (!held) return;
        const key = `${held.id}:${held.phase}`;
        const draft = heldDrafts[key];
        await forwardFlow(held.id, draft === undefined ? {} : editsFromText(held.phase, draft));
        heldDrafts = { ...heldDrafts }; delete heldDrafts[key];
      }
    } catch (error) { onError(String(error)); }
    finally { busy.current = false; }
  };
  useShortcuts({ 'intercept.toggle': () => void act('toggle'), 'intercept.forward': () => void act('forward') }, true, -1);
}
