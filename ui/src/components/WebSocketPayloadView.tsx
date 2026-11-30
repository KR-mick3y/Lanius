import { useMemo, useState } from 'react';
import type { WebSocketMessage } from '../api/types';
import { useT } from '../i18n';
import { toHexDump } from '../tabs/decoderModel';
import { isFormattable } from './bodyFormat';
import { UndoableTextarea } from './UndoableText';
import { indentJson, payloadBytes, payloadText, protocolPreview } from './websocketPayload';

const PAGE_BYTES = 4096;

export function WebSocketPayloadView({ message, content, onChange }: {
  message: WebSocketMessage;
  content: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const [view, setView] = useState('raw');
  const [page, setPage] = useState(0);
  const bytes = useMemo(() => payloadBytes(content, message.encoding), [content, message.encoding]);
  const text = useMemo(() => message.encoding === 'utf-8' ? content : payloadText(bytes),
    [message.encoding, content, bytes]);
  const json = useMemo(() => text !== null && isFormattable(text), [text]);
  const protocol = message.protocol;
  const decoded = useMemo(() => protocol ? protocolPreview(protocol, text, bytes, message.is_text) : null,
    [protocol, text, bytes, message.is_text]);
  const pages = Math.max(1, Math.ceil((bytes?.length ?? 0) / PAGE_BYTES));
  const current = Math.min(page, pages - 1);
  const offset = current * PAGE_BYTES;
  const effective = (view === 'json' && !json) || (view === 'protocol' && decoded === null)
    || (!bytes && (view === 'hex' || view === 'dump')) ? 'raw' : view;
  const hex = effective === 'hex' || effective === 'dump';
  const slice = bytes?.subarray(offset, offset + PAGE_BYTES);
  let preview = '';
  if (effective === 'protocol') preview = decoded ?? '';
  if (effective === 'json') preview = indentJson(text ?? '');
  if (effective === 'dump' && slice) preview = toHexDump(slice, 16, offset);
  if (effective === 'hex' && slice) preview = Array.from(slice, b => b.toString(16).padStart(2, '0')).join(' ');
  return <>
    <div className="websocket-editor-head">
      <select aria-label={t('websocket.view')} value={effective} onChange={event => setView(event.target.value)}>
        <option value="raw">{message.encoding === 'base64' ? 'Base64' : t('websocket.text')}</option>
        <option value="hex" disabled={!bytes}>Hex</option>
        <option value="dump" disabled={!bytes}>Hexdump</option>
        {json && <option value="json">JSON</option>}
        {decoded !== null && <option value="protocol">{protocol}</option>}
      </select>
      {hex && pages > 1 && <>
        <button disabled={!current} aria-label={t('websocket.prevBytes')} onClick={() => setPage(current - 1)}>‹</button>
        <span>{current + 1} / {pages}</span>
        <button disabled={current + 1 >= pages} aria-label={t('websocket.nextBytes')} onClick={() => setPage(current + 1)}>›</button>
      </>}
    </div>
    <div className="websocket-raw-editor" hidden={effective !== 'raw'}>
      <UndoableTextarea className="mono" value={content} historyKey={message.id} spellCheck={false} onValueChange={onChange} />
    </div>
    {effective !== 'raw' && <pre className={'mono websocket-preview ' + (effective === 'dump' ? 'dump' : '')}>{preview}</pre>}
  </>;
}
