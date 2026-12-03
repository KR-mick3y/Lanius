import { useEffect, useMemo, useRef, useState } from 'react';

import {
  clearWebSocketMessages,
  dropWebSocketMessage,
  forwardWebSocketMessage,
  getWebSocketState,
  listWebSocketMessages,
  patchWebSocketIntercept,
  repeatWebSocketMessage,
} from '../api/client';
import { connectStream } from '../api/stream';
import type {
  WebSocketConnection,
  WebSocketInterceptRules,
  WebSocketMessage,
} from '../api/types';
import { errorMessage, renderMessage, useT, type Message } from '../i18n';
import { InspectorPanel } from './InspectorPanel';
import { replaceSelection } from './inspectorModel';
import { ResizableFillCell, ResizableFillHeader, ResizableHeader, ResizableTable, useResizableColumns } from './ResizableColumns';
import { Split } from './Split';
import { WebSocketPayloadView } from './WebSocketPayloadView';
import { useInspectorOpen, useInspectorSelection, type InspectorSelection } from './useInspector';
import { payloadBytes } from './websocketPayload';

// SQLite lower() folds ASCII. Use the same literal matching for incoming messages.
function matchesSearch(message: WebSocketMessage, query: string) {
  if (!query) return true;
  const fold = (value: string) => value.replace(/[A-Z]/g, ch => ch.toLowerCase());
  const needle = fold(query);
  if ([message.host, message.path, message.protocol ?? ''].some(value => fold(value).includes(needle))) return true;
  const body = message.encoding === 'utf-8' ? message.content
    : new TextDecoder().decode(payloadBytes(message.content, message.encoding) ?? new Uint8Array());
  return fold(body).includes(needle);
}

function mergeHead(incoming: WebSocketMessage[], stored: WebSocketMessage[]) {
  const ids = new Set(incoming.map(item => item.id));
  return [...incoming, ...stored.filter(item => !ids.has(item.id))];
}

const DEFAULT_RULES: WebSocketInterceptRules = {
  enabled: false,
  client_messages: true,
  server_messages: true,
};

export function WebSocketPanel() {
  const t = useT();
  const columns = useResizableColumns('lanius.columns.websocket', [110, 300, 80, 100, 150]);
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [connections, setConnections] = useState<WebSocketConnection[]>([]);
  const [messages, setMessages] = useState<WebSocketMessage[]>([]);
  const [page, setPage] = useState(0);
  const [pageStarts, setPageStarts] = useState<(number | undefined)[]>([undefined]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const requestId = useRef(0);
  const pending = useRef<{ query: string; items: WebSocketMessage[] } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ id: string; content?: string; toClient?: boolean } | null>(null);
  const [error, setError] = useState<Message | null>(null);
  const selected = useMemo(
    () => messages.find((message) => message.id === selectedId) ?? null,
    [messages, selectedId],
  );
  const active = selected
    ? connections.some((connection) => connection.id === selected.connection_id && connection.active)
    : false;
  if (draft && draft.id !== selectedId) setDraft(null);
  const content = draft?.content ?? selected?.content ?? '';
  const toClient = draft?.toClient ?? !selected?.from_client;
  const [inspectorOpen, toggleInspector] = useInspectorOpen();
  const inspectorHost = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const [selection, setSelection] = useInspectorSelection(inspectorHost, selectedId, editorRef);

  useEffect(() => {
    const initial = ++requestId.current;
    pending.current = { query: '', items: [] };
    let mounted = true;
    getWebSocketState()
      .then((state) => {
        if (!mounted) return;
        setRules(state.rules ?? DEFAULT_RULES);
        setConnections(state.connections ?? []);
        if (initial !== requestId.current) return;
        const all = mergeHead(pending.current?.items ?? [], [...(state.messages ?? [])].reverse());
        const head = all.slice(0, 200);
        setMessages(head);
        setHasMore(all.length > 200 || !!state.has_more);
        setNextBefore(head.at(-1)?.seq ?? state.next_before ?? null);
      })
      .catch((err) => { if (mounted && initial === requestId.current) setError(errorMessage(err)); })
      .finally(() => { if (initial === requestId.current) pending.current = null; });
    return () => { mounted = false; };
  }, []);

  useEffect(
    () =>
      connectStream({
        onEvent: (event) => {
          switch (event.type) {
            case 'websocket.started':
            case 'websocket.ended':
              setConnections((current) => [
                event.data,
                ...current.filter((item) => item.id !== event.data.id),
              ]);
              return;
            case 'websocket.message':
            case 'websocket.intercepted':
              if (pending.current && matchesSearch(event.data, pending.current.query)) {
                pending.current.items = [event.data, ...pending.current.items].slice(0, 201);
              }
              if (page === 0 && matchesSearch(event.data, query)) {
                setMessages((current) => {
                  const next = [event.data, ...current.filter((item) => item.id !== event.data.id)].slice(0, 200);
                  if (current.length >= 200) setHasMore(true);
                  setNextBefore((before) => next.at(-1)?.seq ?? before);
                  return next;
                });
                setSelectedId((id) => id ?? event.data.id);
              }
              return;
            case 'websocket.resolved':
              if (pending.current) {
                pending.current.items = pending.current.items.map(message => message.id === event.data.id
                  ? { ...message, paused: false, dropped: event.data.action === 'drop' } : message);
              }
              setMessages((current) =>
                current.map((message) =>
                  message.id === event.data.id
                    ? {
                        ...message,
                        paused: false,
                        dropped: event.data.action === 'drop',
                      }
                    : message,
                ),
              );
              return;
            case 'websocket.rules':
              setRules(event.data);
              return;
            case 'websocket.cleared':
              ++requestId.current;
              pending.current = null;
              setPageLoading(false);
              setMessages([]);
              setSelectedId(null);
              setPage(0);
              setPageStarts([undefined]);
              setNextBefore(null);
              setHasMore(false);
              return;
            default:
              return;
          }
        },
      }),
    [page, query],
  );

  const loadPage = async (start: number | undefined, target: number, search = query) => {
    const id = ++requestId.current;
    pending.current = target === 0 ? { query: search, items: [] } : null;
    setPageLoading(true);
    try {
      const result = await listWebSocketMessages(start, search);
      if (requestId.current !== id) return;
      const all = mergeHead(pending.current?.items ?? [], result.items);
      const items = all.slice(0, 200);
      setMessages(items);
      setHasMore(all.length > 200 || result.has_more);
      setNextBefore(items.at(-1)?.seq ?? result.next_before);
      setQuery(search);
      if (target === 0) setPageStarts([undefined]);
      setPage(target);
      setSelectedId(items[0]?.id ?? null);
      setError(null);
    } catch (err) {
      if (requestId.current === id) setError(errorMessage(err));
    } finally {
      if (requestId.current === id) {
        pending.current = null;
        setPageLoading(false);
      }
    }
  };

  const older = () => {
    if (nextBefore === null) return;
    const starts = pageStarts.slice(0, page + 1);
    starts.push(nextBefore);
    setPageStarts(starts);
    void loadPage(nextBefore, page + 1);
  };

  const newer = () => {
    if (page === 0) return;
    void loadPage(pageStarts[page - 1], page - 1);
  };

  const patchRules = async (patch: Partial<WebSocketInterceptRules>) => {
    setRules((current) => ({ ...current, ...patch }));
    try {
      setRules(await patchWebSocketIntercept(patch));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  // The Inspector reads charset hints from a request. Without the query, so
  // a selection's offset in the payload is never mistaken for a form value.
  const inspectorRequest = selected
    ? `GET ${selected.path.split('?')[0] || '/'} HTTP/1.1\r\nHost: ${selected.host}\r\n\r\n`
    : '';

  const applyInspected = (picked: InspectorSelection, value: string): boolean => {
    if (!selected || picked.start === undefined || picked.end === undefined) return false;
    const replaced = replaceSelection(content, { text: picked.text, start: picked.start, end: picked.end }, value);
    if (!replaced) return false;
    setDraft({ ...draft, id: selected.id, content: replaced.text });
    const next = { text: value.replace(/\r\n/g, '\n'), start: picked.start, end: replaced.end };
    setSelection(next);
    requestAnimationFrame(() => editorRef.current?.setSelectionRange(next.start, next.end));
    return true;
  };

  const forward = async () => {
    if (!selected) return;
    try {
      await forwardWebSocketMessage(selected.id, content, selected.encoding);
      const edited = { ...selected, content, paused: false, size: payloadBytes(content, selected.encoding)?.length ?? selected.size };
      setMessages(current => current.map(item => item.id === selected.id ? edited : item).filter(item => matchesSearch(item, query)));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const drop = async () => {
    if (!selected) return;
    try {
      await dropWebSocketMessage(selected.id);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const repeat = async () => {
    if (!selected) return;
    try {
      await repeatWebSocketMessage({
        connection_id: selected.connection_id,
        to_client: toClient,
        content,
        encoding: selected.encoding,
        is_text: selected.is_text,
      });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="websocket-panel">
      <div className="websocket-controls">
        <button
          type="button"
          className={rules.enabled ? 'toggle on' : 'toggle'}
          onClick={() => void patchRules({ enabled: !rules.enabled })}
        >
          {rules.enabled ? t('websocket.interceptOn') : t('websocket.interceptOff')}
        </button>
        <label><input type="checkbox" checked={rules.client_messages} onChange={(event) => void patchRules({ client_messages: event.target.checked })} />{t('websocket.clientMessages')}</label>
        <label><input type="checkbox" checked={rules.server_messages} onChange={(event) => void patchRules({ server_messages: event.target.checked })} />{t('websocket.serverMessages')}</label>
        <span className="spacer" />
        <span className="muted">{t('websocket.active', { count: connections.filter((item) => item.active).length })}</span>
        <button
          type="button"
          className={inspectorOpen ? 'inspector-toggle active' : 'inspector-toggle'}
          aria-pressed={inspectorOpen}
          aria-label={t('inspector.toggleLabel')}
          title={t('inspector.toggleLabel')}
          onClick={toggleInspector}
        >
          {t('inspector.toggle')}
        </button>
        <button type="button" onClick={() => void clearWebSocketMessages()}>{t('common.clear')}</button>
      </div>
      {error && <div className="banner error">{renderMessage(error, t)}</div>}
      <form className="websocket-search" onSubmit={event => {
        event.preventDefault();
        void loadPage(undefined, 0, searchInput);
      }}>
        <input type="search" value={searchInput} aria-label={t('websocket.searchHint')}
          placeholder={t('websocket.searchHint')} onChange={event => {
            setSearchInput(event.target.value);
            if (!event.target.value) void loadPage(undefined, 0, '');
          }} />
        <button type="submit">{t('websocket.search')}</button>
      </form>
      <Split
        direction="horizontal"
        storageKey="lanius.split.websocket"
        className="websocket-split"
        first={<div className="websocket-list">
          <ResizableTable columns={columns} className="websocket-table">
            <thead><tr>
              {[t('websocket.direction'), t('flow.host'), t('flow.size'), t('common.status'), t('websocket.protocol')].map((label, index) => (
                <ResizableHeader key={index} label={label} index={index} columns={columns} resizeLabel={t('table.resizeColumn', { column: label })} />
              ))}
              <ResizableFillHeader />
            </tr></thead>
            <tbody>
              {messages.map((message) => (
                <tr key={message.id} className={message.id === selectedId ? 'selected' : undefined} onClick={() => setSelectedId(message.id)}>
                  <td>{message.from_client ? t('detail.toServer') : t('detail.toClient')}</td>
                  <td className="mono">{message.host}{message.path}</td>
                  <td>{message.size}</td>
                  <td>{message.paused ? t('websocket.held') : message.dropped ? t('websocket.dropped') : message.injected ? t('websocket.repeated') : ''}</td>
                  <td>{message.protocol ?? '—'}</td>
                  <ResizableFillCell />
                </tr>
              ))}
            </tbody>
          </ResizableTable>
          {messages.length === 0 && <p className="muted websocket-empty">{t(query ? 'websocket.noMatches' : 'websocket.empty')}</p>}
          <div className="history-pages">
            <button type="button" disabled={page === 0 || pageLoading} onClick={newer}>{t('proxy.newerHistory')}</button>
            <span>{t('proxy.historyPageLabel')} {page + 1}</span>
            <button type="button" disabled={!hasMore || pageLoading} onClick={older}>{t('proxy.olderHistory')}</button>
          </div>
        </div>}
        second={<Split
          direction="horizontal"
          storageKey="lanius.split.websocket.inspector"
          initial={0.65}
          secondHidden={!inspectorOpen}
          first={<div className="websocket-editor" ref={inspectorHost}>
            {selected ? (
              <>
                <div className="websocket-editor-head">
                  <select aria-label={t('websocket.direction')} value={toClient ? 'client' : 'server'} onChange={(event) =>
                    setDraft({ ...draft, id: selected.id, toClient: event.target.value === 'client' })}>
                    <option value="server">{t('detail.toServer')}</option>
                    <option value="client">{t('detail.toClient')}</option>
                  </select>
                  <span className="muted">{selected.protocol ?? (selected.is_text ? t('websocket.text') : t('websocket.binary'))}</span>
                  <span className="spacer" />
                  {selected.paused && <button type="button" onClick={() => void forward()}>{t('intercept.forward')}</button>}
                  {selected.paused && <button type="button" className="danger" onClick={() => void drop()}>{t('intercept.drop')}</button>}
                  <button type="button" disabled={!active} onClick={() => void repeat()}>{t('websocket.repeat')}</button>
                </div>
                <WebSocketPayloadView key={selected.id} message={selected} content={content}
                  editorRef={editorRef} onChange={value => setDraft({ ...draft, id: selected.id, content: value })} />
              </>
            ) : <p className="muted">{t('websocket.select')}</p>}
          </div>}
          second={<InspectorPanel
            selection={selection}
            request={inspectorRequest}
            onApply={selection?.start !== undefined ? applyInspected : undefined}
          />}
        />}
      />
    </div>
  );
}
