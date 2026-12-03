import { useMemo, useState } from 'react';
import type { WebSocketMessage } from '../api/types';
import { useT } from '../i18n';
import { toHexDump } from '../tabs/decoderModel';
import { isFormattable } from './bodyFormat';
import { INSPECTOR_CHARSETS, rememberCharset, rememberedCharset, systemLocale } from './inspectorModel';
import { UndoableTextarea } from './UndoableText';
import { decodePayload, guessCharset, indentJson, payloadBytes, payloadText, protocolPreview } from './websocketPayload';

const PAGE_BYTES = 4096;

export function WebSocketPayloadView({ message, content, onChange, editorRef }: {
  message: WebSocketMessage;
  content: string;
  onChange: (value: string) => void;
  editorRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const t = useT();
  const [view, setView] = useState('raw');
  // A site that uses a legacy charset uses it everywhere; shared with the Inspector.
  const [charset, setCharset] = useState(() => rememberedCharset(message.host.toLowerCase()));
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
  // Text frames are UTF-8 by definition; only binary frames can carry another charset.
  const binary = message.encoding === 'base64';
  const effective = (view === 'json' && !json) || (view === 'protocol' && decoded === null)
    || (!bytes && (view === 'hex' || view === 'dump' || view === 'text'))
    || (view === 'text' && !binary) ? 'raw' : view;
  const autoCharset = useMemo(() => bytes ? guessCharset(bytes, systemLocale()) : 'utf-8', [bytes]);
  const hex = effective === 'hex' || effective === 'dump';
  const slice = bytes?.subarray(offset, offset + PAGE_BYTES);
  let preview = '';
  if (effective === 'text' && bytes) preview = decodePayload(bytes, charset || autoCharset);
  if (effective === 'protocol') preview = decoded ?? '';
  if (effective === 'json') preview = indentJson(text ?? '');
  if (effective === 'dump' && slice) preview = toHexDump(slice, 16, offset);
  if (effective === 'hex' && slice) preview = Array.from(slice, b => b.toString(16).padStart(2, '0')).join(' ');
  return <>
    <div className="websocket-editor-head">
      <select aria-label={t('websocket.view')} value={effective} onChange={event => setView(event.target.value)}>
        <option value="raw">{binary ? 'Base64' : t('websocket.text')}</option>
        {binary && <option value="text" disabled={!bytes}>{t('websocket.text')}</option>}
        <option value="hex" disabled={!bytes}>Hex</option>
        <option value="dump" disabled={!bytes}>Hexdump</option>
        {json && <option value="json">JSON</option>}
        {decoded !== null && <option value="protocol">{protocol}</option>}
      </select>
      {effective === 'text' && <select aria-label={t('websocket.charset')} value={charset} onChange={event => {
        setCharset(event.target.value);
        rememberCharset(message.host.toLowerCase(), event.target.value || null);
      }}>
        <option value="">{t('detail.charsetAuto', { charset: INSPECTOR_CHARSETS.find(([name]) => name === autoCharset)?.[1] ?? autoCharset })}</option>
        {INSPECTOR_CHARSETS.map(([name, label]) => <option key={name} value={name}>{label}</option>)}
      </select>}
      {hex && pages > 1 && <>
        <button disabled={!current} aria-label={t('websocket.prevBytes')} onClick={() => setPage(current - 1)}>‹</button>
        <span>{current + 1} / {pages}</span>
        <button disabled={current + 1 >= pages} aria-label={t('websocket.nextBytes')} onClick={() => setPage(current + 1)}>›</button>
      </>}
    </div>
    <div className="websocket-raw-editor" hidden={effective !== 'raw'}>
      <UndoableTextarea className="mono" value={content} historyKey={message.id} textareaRef={editorRef} spellCheck={false} onValueChange={onChange} />
    </div>
    {effective !== 'raw' && <pre className={'mono websocket-preview ' + (effective === 'dump' ? 'dump' : '')}>{preview}</pre>}
  </>;
}
