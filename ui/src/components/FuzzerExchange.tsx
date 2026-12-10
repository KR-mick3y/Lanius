import { ContextMenu, useContextMenu } from './ContextMenu';
import { useCodegenMenu } from './useCodegenMenu';
import { originOf } from '../tabs/replayModel';
import { useEffect, useState } from 'react';
import { getFlow } from '../api/client';
import type { FlowDetail } from '../api/types';
import { useT } from '../i18n';
import { rawRequest, rawResponse } from './rawHttp';
import { formatMessageBody } from './bodyFormat';
import { essentialMessage, essentialHeaderPairs } from './essentialHeaders';
import { InterceptPacket } from './InterceptPacket';
import { ResponseInspector } from './ResponseInspector';
import { Split } from './Split';

export function FuzzerExchange({ flowId, essential, empty }: { flowId: string | null; essential: boolean; empty: string }) {
  const t = useT();
  const menu = useContextMenu<string>();
  const codegen = useCodegenMenu();
  const [loaded, setLoaded] = useState<{ id: string; detail?: FlowDetail; error?: string } | null>(null);
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (!flowId) return;
    const controller = new AbortController();
    getFlow(flowId, true, {}, controller.signal).then((detail) => {
      if (!controller.signal.aborted) setLoaded({ id: flowId, detail });
    }).catch((error) => { if (!controller.signal.aborted) setLoaded({ id: flowId, error: String(error) }); });
    return () => controller.abort();
  }, [flowId]);
  const detail = loaded?.id === flowId ? loaded.detail : undefined;
  const request = detail ? rawRequest(detail, detail) : '';
  return <><Split direction="horizontal" storageKey="lanius.fuzzer.exchange" label={t('intercept.resizePackets')}
    first={detail ? <InterceptPacket label={t('detail.request')} text={formatMessageBody(essential ? essentialMessage(request) : request, 'pretty')}
      query={query} onQuery={setQuery} onChange={() => {}} readOnly onContextMenu={(event) => menu.open(event, detail.id)} /> : <div className="muted intercept-idle">{loaded?.id === flowId && loaded.error ? loaded.error : flowId ? t('detail.preview.loading') : empty}</div>}
    second={<ResponseInspector essentialHeaders={essential} flowId={detail ? flowId : null} raw={detail ? rawResponse(detail, detail) : undefined}
      bodyOmitted={detail?.response_body_omitted} bodySize={detail?.response_size} empty={empty} pluginLocation="fuzzer" />} />
    <ContextMenu position={menu.position} onClose={menu.close} items={detail ? [codegen.buildMenu({
      url: originOf(detail) + (detail.path ?? '/') + (detail.query ? '?' + detail.query : ''), method: detail.method ?? 'GET',
      headers: essential ? essentialHeaderPairs(detail.request_headers ?? []) : detail.request_headers ?? [], body: detail.request_body ?? '',
    })] : []} />
  </>;
}
