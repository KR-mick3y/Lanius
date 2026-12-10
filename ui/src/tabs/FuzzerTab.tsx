import { essentialMessage, essentialHeaderPairs, mergeHiddenHeaders } from '../components/essentialHeaders';
import { ReplayGroups, replayGroups } from '../components/ReplayGroups';
import { changeRequestMethod } from '../components/changeRequestMethod';
import { HttpModeSelect } from '../components/HttpModeSelect';
import type { HttpMode } from '../api/types';
import { Fragment, Activity, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  getRun,
  listRuns,
  startRun,
  stopRun,
  type RunConfig,
} from '../api/client';
import { connectStream } from '../api/stream';
import type { FuzzRun, RunResult, RunMode, RunSummary } from '../api/types';
import {
  RUN_MODES,
  addMarker,
  clearMarkers,
  countPositions,
  estimateRequests,
  estimateRequestsFromCounts,
  getRunProgress,
  markOutliers,
  parsePayloads,
  requiredSets,
} from './fuzzerModel';
import { formatDuration } from './dashboardModel';
import {
  addFuzzerDraft, duplicateFuzzerDraft, ensureFuzzerDraft, getFuzzerWorkspace, getFuzzerWorkspaceEpoch, newFuzzerDraft, openFuzzerRun,
  updateFuzzerGroup, moveFuzzerDraft, patchFuzzerDraft, removeFuzzerDraft, renameFuzzerDraft, selectFuzzerDraft,
  subscribeFuzzerWorkspace, type FuzzerDraft,
} from './fuzzerStore';
import { ContextMenu, useContextMenu } from '../components/ContextMenu';
import { useCodegenMenu } from '../components/useCodegenMenu';
import { toSendPayload } from './replayModel';
import { PayloadPicker } from '../components/PayloadPicker';
import { RequestEditor } from '../components/RequestEditor';
import { UndoableInput } from '../components/UndoableText';
import { Split } from '../components/Split';
import { FuzzerExchange } from '../components/FuzzerExchange';
import { formatMessageBody, minify, splitMessage } from '../components/bodyFormat';
import { useEditorMenu } from '../components/useEditorMenu';
import { requestMenuItems, requestScopeMenuItems } from '../components/requestMenu';
import { useAddRequestScopeRule } from '../components/requestScope';
import { formatUrl } from './proxyModel';
import { usePluginActions } from '../components/usePluginActions';
import { sendTextToReplay, sendToReplay } from './replayStore';
import { getFlow, getReplayRequest } from '../api/client';
import { copyTextToClipboard } from '../clipboard';
import { errorMessage, rawMsg, renderMessage, useT, type Message } from '../i18n';
import { ResizableFillCell, ResizableFillHeader, ResizableHeader, ResizableTable, useResizableColumns } from '../components/ResizableColumns';
import { useShortcut } from '../useShortcut';
import { EditableTabTitle } from '../components/EditableTabTitle';
import { useTabDragReorder } from '../components/useTabDragReorder';

const PAYLOAD_MARKERS = /\{\{[\s\S]*?\}\}/g;

export function FuzzerTab() {
  const t = useT();
  const tabDrag = useTabDragReorder(moveFuzzerDraft);
  const [workspace, setWorkspace] = useState(getFuzzerWorkspace);
  const [history, setHistory] = useState<RunSummary[]>([]);
  const historyPending = useRef(false);
  const historyDirty = useRef(false);
  const historyMounted = useRef(false);
  useEffect(() => subscribeFuzzerWorkspace(setWorkspace), []);
  useEffect(() => {
    ensureFuzzerDraft();
  }, []);
  const refreshHistory = useCallback(() => {
    if (historyPending.current) { historyDirty.current = true; return; }
    historyPending.current = true;
    void (async () => {
      do {
        historyDirty.current = false;
        try {
          const { items } = await listRuns();
          if (historyMounted.current && !historyDirty.current) setHistory(items ?? []);
        } catch { /* history can be refreshed by the next stream event */ }
      } while (historyDirty.current && historyMounted.current);
      historyPending.current = false;
    })();
  }, []);
  useEffect(() => {
    let timer: number | undefined;
    historyMounted.current = true;
    refreshHistory();
    const dispose = connectStream({
      onState: (state) => { if (state === 'open') refreshHistory(); },
      onEvent: (event) => {
        if (event.type !== 'fuzzer.started' && event.type !== 'fuzzer.finished' && event.type !== 'fuzzer.result') return;
        if (timer !== undefined) return;
        timer = window.setTimeout(() => { timer = undefined; refreshHistory(); }, 1000);
      },
    });
    return () => { historyMounted.current = false; if (timer !== undefined) window.clearTimeout(timer); dispose(); };
  }, [refreshHistory]);
  const openHistory = async (id: string) => {
    if (!id) return;
    try { openFuzzerRun(await getRun(id)); } catch { /* history may have changed */ }
  };
  return <div className="fuzzer-workspace">
    <ReplayGroups tabs={workspace.tabs} active={workspace.tabs.find((tab) => tab.id === workspace.activeId) ?? null}
      assign={(id, group) => patchFuzzerDraft(id, { group })} update={updateFuzzerGroup} />
    <div className="subtabs fuzzer-tabs">
      {[null, ...replayGroups(workspace.tabs)].map((group) => <Fragment key={group?.id ?? 'ungrouped'}>
        {group && <button aria-expanded={!group.collapsed} style={{ borderBottom: `3px solid ${group.color}` }}
          onDragOver={tabDrag.groupOver} onDrop={(event) => tabDrag.groupDrop(event, (id) => patchFuzzerDraft(id, { group }))}
          onClick={() => updateFuzzerGroup(group.id, { collapsed: !group.collapsed })}>{group.collapsed ? '▸' : '▾'} {group.name} ({workspace.tabs.filter((tab) => tab.group?.id === group.id).length})</button>}
      {workspace.tabs.filter((tab) => (tab.group?.id ?? null) === (group?.id ?? null) && !group?.collapsed).map((draft) => {
        const index = workspace.tabs.indexOf(draft);
        const title = draft.title?.trim() || `${index + 1}`;
        return (
          <div
            key={draft.id}
            style={draft.group ? { borderBottom: `3px solid ${draft.group.color}`, backgroundColor: `color-mix(in srgb, ${draft.group.color} 22%, var(--bg))` } : undefined}
            className={[
              'fuzzer-tab-choice',
              'reorderable-subtab',
              draft.id === workspace.activeId ? 'active' : '',
              draft.id === tabDrag.draggedId ? 'dragging' : '',
              tabDrag.dropTarget?.id === draft.id
                ? `drop-${tabDrag.dropTarget.side}`
                : '',
            ].filter(Boolean).join(' ')}
            onDragOver={(event) => tabDrag.over(event, draft.id)}
            onDrop={(event) => { const source = tabDrag.draggedId; tabDrag.drop(event, draft.id); if (source) patchFuzzerDraft(source, { group: draft.group ?? null }); }}
          >
            <EditableTabTitle
              active={draft.id === workspace.activeId}
              ariaLabel={t('common.renameTab', { title })}
              buttonClassName="fuzzer-tab-select"
              displayTitle={title}
              editValue={draft.title ?? draft.url}
              tooltip={draft.title ? `${draft.title} — ${draft.url}` : draft.url}
              dragging={draft.id === tabDrag.draggedId}
              onDragEnd={tabDrag.finish}
              onDragStart={(event) => tabDrag.start(event, draft.id)}
              onRename={(name) => renameFuzzerDraft(draft.id, name)}
              onSelect={() => selectFuzzerDraft(draft.id)}
            />
            <button type="button" className="tab-close" aria-label={`${t('fuzzer.closeTab')} ${index + 1}`}
              onClick={() => removeFuzzerDraft(draft.id)}>×</button>
          </div>
        );
      })}
      </Fragment>)}
      <button className="new-tab" onClick={() => addFuzzerDraft(newFuzzerDraft())} aria-label={t('fuzzer.newTab')}>+</button>
      <select aria-label={t('fuzzer.history')} value="" onChange={(event) => void openHistory(event.target.value)}>
        <option value="">{t('fuzzer.history')}</option>
        {history.map((run) => <option key={run.id} value={run.id}>
          {run.url} · {run.status} · {run.completed}/{run.total}
        </option>)}
      </select>
    </div>
    {workspace.tabs.map((draft) => <Activity key={`${getFuzzerWorkspaceEpoch()}:${draft.id}`} mode={draft.id === workspace.activeId ? 'visible' : 'hidden'}>
      <FuzzerPane draft={draft} />
    </Activity>)}
  </div>;
}

function FuzzerPane({ draft }: { draft: FuzzerDraft }) {
  const [essential, setEssential] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showResults, setShowResults] = useState(Boolean(draft.runId));
  const t = useT();
  const addRequestScopeRule = useAddRequestScopeRule();
  const resultColumns = useResizableColumns('lanius.columns.fuzzer', [70, 340, 85, 90, 110]);
  const [url, setUrl] = useState(draft.url);
  const [template, setRawTemplate] = useState(draft.template);
  const setTemplate = (next: string) => setRawTemplate((previous) => essential ? mergeHiddenHeaders(previous, next) : next);
  const [httpMode, setHttpMode] = useState<HttpMode | null>(draft.httpMode ?? null);
  const [mode, setRunMode] = useState<RunMode>(draft.mode);
  const [payloadText, setPayloadText] = useState(draft.payloadText);
  const [run, setRun] = useState<FuzzRun | null>(null);
  const [selectedResultIndex, setSelectedResultIndex] = useState<number | null>(null);
  // How hard to push. Gentle by default: a run that knocks a service
  // over tells you nothing.
  const [concurrency, setConcurrency] = useState(draft.concurrency);
  const [delay, setDelay] = useState(draft.delay);
  const [autoContentLength, setAutoContentLength] = useState(draft.autoContentLength ?? true);
  const [error, setError] = useState<Message | null>(null);

  const runIdRef = useRef<string | null>(draft.runId);
  const refreshVersionRef = useRef(0);
  useEffect(() => {
    patchFuzzerDraft(draft.id, { url, template, mode, httpMode, payloadText, concurrency, delay, autoContentLength });
  }, [draft.id, url, template, mode, httpMode, payloadText, concurrency, delay, autoContentLength]);

  const positions = countPositions(template);
  const sets = useMemo(
    () => payloadText.map((text) => parsePayloads(text)),
    [payloadText],
  );
  const needed = requiredSets(mode, Math.max(positions, 0));
  const estimate =
    positions > 0 ? estimateRequests(mode, positions, sets) : 0;

  // Keep the payload set count in step with the run type / positions.
  useEffect(() => {
    setPayloadText((prev) => {
      if (prev.length === needed) return prev;
      if (prev.length < needed) {
        return [...prev, ...Array(needed - prev.length).fill('')];
      }
      return prev.slice(0, needed);
    });
  }, [needed]);

  const refresh = useCallback(async (id: string) => {
    const version = ++refreshVersionRef.current;
    try {
      const next = await getRun(id);
      if (runIdRef.current === id && refreshVersionRef.current === version) setRun(next);
    } catch {
      /* run may not exist yet */
    }
  }, []);

  useEffect(() => {
    if (runIdRef.current !== draft.runId) {
      runIdRef.current = draft.runId;
      refreshVersionRef.current += 1;
      setRun(null);
      setSelectedResultIndex(null);
    }
    if (runIdRef.current) void refresh(runIdRef.current);
  }, [draft.runId, refresh]);

  useEffect(
    () =>
      connectStream({
        onState: (state) => {
          if (state === 'open' && runIdRef.current) void refresh(runIdRef.current);
        },
        onEvent: (event) => {
          if (
            event.type !== 'fuzzer.result' &&
            event.type !== 'fuzzer.finished'
          ) {
            return;
          }
          const id = event.type === 'fuzzer.result' ? event.data.run_id : event.data.id;
          if (id !== runIdRef.current) return;
          if (!id) return;
          void refresh(id);
        },
      }),
    [refresh],
  );

  // Right-clicking the template is the natural way to mark a payload
  // position, so the menu offers it alongside the editing actions.
  const codegen = useCodegenMenu();
  // Read from the pane's state: the draft in the store can lag an edit.
  const duplicateCurrent = () => duplicateFuzzerDraft({
    ...draft, url, template, httpMode, mode, payloadText, concurrency, delay,
  });
  // The template carries payload markers, which are not part of the
  // request. They are stripped first, so the generated code is the
  // request as it would be sent with an empty payload rather than one
  // with stray marker braces in it.
  const codegenTarget = () => {
    try {
      const payload = toSendPayload(url, clearMarkers(template));
      return {
        url: payload.url,
        method: payload.method,
        headers: essential ? essentialHeaderPairs(payload.headers) : payload.headers,
        body: payload.body,
      };
    } catch {
      return null;
    }
  };
  const requestTarget = codegenTarget();
  const pluginActions = usePluginActions((message) => setError(rawMsg(message)));
  const pluginMenu = pluginActions.buildMenu(
    ['fuzzer', 'request'],
    {
      url,
      raw_request: template,
      request: requestTarget,
      run_mode: mode,
      payload_sets: sets,
    },
  );

  const editorMenu = useEditorMenu(
    [
      { label: t('request.autoLength') + (autoContentLength ? ' ✓' : ''), onSelect: () => setAutoContentLength((value) => !value) },
      ...(['GET', 'POST'] as const).map((method) => ({
        label: t('editor.changeMethod', { method }),
        disabled: changeRequestMethod(template, method) === (template),
        onSelect: (_selection: string, editor: HTMLTextAreaElement) => { setTemplate(changeRequestMethod(editor.value, method)); },
      })),
      {
        label: t('fuzzer.addMarker'),
        needsSelection: true,
        onSelect: (_selection, editor) =>
          setTemplate(
            addMarker(editor.value, editor.selectionStart, editor.selectionEnd),
          ),
      },
      {
        label: t('fuzzer.clearMarkers'),
        onSelect: () => setTemplate(clearMarkers(template)),
      },
      // Rewrites the template rather than changing how it is shown, so
      // it is an action you ask for and can undo.
      {
        label: t('body.format'),
        onSelect: (_selection, editor) => {
          const next = formatMessageBody(editor.value, 'pretty');
          if (next !== editor.value) setTemplate(next);
        },
      },
      {
        label: t('body.minify'),
        onSelect: (_selection, editor) => {
          const { head, separator, body } = splitMessage(editor.value);
          if (!separator) return;
          const next = `${head}${separator}${minify(body)}`;
          if (next !== editor.value) setTemplate(next);
        },
      },
    ],
    requestMenuItems(t, {
      url: requestTarget?.url ?? null,
      addScopeRule: requestTarget
        ? (kind, target) => void addRequestScopeRule(requestTarget.url, kind, target)
        : undefined,
      sendToReplay: () => sendTextToReplay(
        url, clearMarkers(template), clearMarkers(template).split(/\r?\n/, 1)[0] || url,
      ),
      sendToFuzzer: duplicateCurrent,
      copyAs: codegen.buildMenu(requestTarget),
      pluginActions: pluginMenu,
    }),
  );
  const editorRef = editorMenu.ref;

  // Remembered as the selection is made. Pressing a button moves focus,
  // and a webview may collapse the textarea's selection before the click
  // handler runs, which left the button doing nothing at all.
  const selectionRef = useRef({ start: 0, end: 0 });

  const rememberSelection = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (editor.selectionEnd > editor.selectionStart) {
      selectionRef.current = {
        start: editor.selectionStart,
        end: editor.selectionEnd,
      };
    }
  }, [editorRef]);

  // Also watch the document: React's onSelect does not fire for every way
  // a selection can be made, and this is the event the platform itself
  // raises whenever it changes.
  useEffect(() => {
    document.addEventListener('selectionchange', rememberSelection);
    return () =>
      document.removeEventListener('selectionchange', rememberSelection);
  }, [rememberSelection]);

  const mark = () => {
    const editor = editorRef.current;
    if (!editor) return;
    // Prefer a live selection; fall back to the last one seen.
    const live = editor.selectionEnd > editor.selectionStart;
    const { start, end } = live
      ? { start: editor.selectionStart, end: editor.selectionEnd }
      : selectionRef.current;
    if (end <= start) return;
    setTemplate(addMarker(editor.value, start, end));
    selectionRef.current = { start: 0, end: 0 };
  };

  const launch = async () => {
    setError(null);
    const config: RunConfig = {
      auto_content_length: autoContentLength,
      use_host_header: true,
      url,
      template,
      mode: mode,
      http_mode: httpMode,
      payload_sets: sets,
      concurrency,
      delay,
    };
    try {
      const started = await startRun(config);
      runIdRef.current = started.id;
      refreshVersionRef.current += 1;
      patchFuzzerDraft(draft.id, { runId: started.id });
      setRun({ ...started, template, payload_sets: sets, speed: { concurrency, delay }, results: [] });
      setSelectedResultIndex(null);
      setShowResults(true);
      void refresh(started.id);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const halt = async () => {
    if (!run) return;
    await stopRun(run.id);
    void refresh(run.id);
  };

  const menu = useContextMenu<RunResult>();

  const outliers = useMemo(
    () => markOutliers(run?.results ?? []),
    [run],
  );
  const running = run?.status === 'running' || run?.status === 'pending';
  const [nowSeconds, setNowSeconds] = useState(() => Date.now() / 1000);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNowSeconds(Date.now() / 1000), 1000);
    return () => window.clearInterval(timer);
  }, [running, run?.id]);
  const progress = run ? getRunProgress(run, nowSeconds) : null;
  const selectedResult = run?.results.find((result) => result.index === selectedResultIndex) ?? run?.results[0] ?? null;

  const sendResultToReplay = (id: string | null | undefined) => {
    if (!id) return;
    void getReplayRequest(id, true)
      .then((detail) => sendToReplay(detail, detail))
      .catch((err) => setError(errorMessage(err)));
  };
  useShortcut('request.sendToReplay', () => {
    sendResultToReplay(selectedResult?.flow_id);
  }, Boolean(selectedResult?.flow_id));
  useShortcut('request.sendToFuzzer', duplicateCurrent);

  return (
    <div className="fuzzer-tab">
      <div className="fuzzer-controls">
        <button aria-pressed={essential} onClick={() => setEssential((value) => !value)}>{t("request.essentialHeaders")}</button>
        <label><input type="checkbox" checked={url.startsWith('https:')} onChange={(event) => setUrl(event.target.checked ? 'https://example.com' : 'http://example.com')} /> HTTPS</label>
        <select
          aria-label={t('fuzzer.mode')}
          value={mode}
          onChange={(e) => {
            const next = e.target.value as RunMode;
            setRunMode(next);
            if (next === 'cartesian') setConcurrency(1);
          }}
        >
          {RUN_MODES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.value === 'cartesian' ? t('fuzzer.allCombinations') : type.label}
            </option>
          ))}
        </select>
        <HttpModeSelect value={httpMode} onChange={setHttpMode} disabled={running} />
        <button onClick={mark}>{t('fuzzer.addMarker')}</button>
        <button onClick={() => setTemplate(clearMarkers(template))}>
          {t('fuzzer.clearMarkers')}
        </button>


        <span className="spacer" />
        <span className="muted">
          {positions < 0
            ? t('fuzzer.positionsError')
            : t('fuzzer.positions', {
                count: positions,
                requests: estimate,
              })}
        </span>
        <button className="send" onClick={launch} disabled={running}>
          {running ? t('fuzzer.running') : t('fuzzer.start')}
        </button>
        {running && <button onClick={halt}>{t('fuzzer.stop')}</button>}
      </div>
      {positions < 0 && (
        <div className="banner error">{t('intercept.unbalancedMarker')}</div>
      )}
      {error && <div className="banner error">{renderMessage(error, t)}</div>}

      <div className="fuzzer-workbench">
        <div className="fuzzer-main">
          <div className="subtabs"><button className={!showResults ? 'active' : ''} onClick={() => setShowResults(false)}>{t('fuzzer.template')}</button>
            <button className={showResults ? 'active' : ''} onClick={() => setShowResults(true)}>{t('fuzzer.results')}</button></div>
          <Activity mode={showResults ? 'hidden' : 'visible'}><div className="fuzzer-left">
            <h4>{t('fuzzer.template')}</h4>
            <RequestEditor
              editorRef={editorRef}
              label={t('fuzzer.templateLabel')}
              className="fuzzer-editor mono"
              highlightClassName="fuzzer-highlight-editor"
              highlightPattern={PAYLOAD_MARKERS}
              value={essential ? essentialMessage(template) : template}
              essentialHeaders={essential}
              onChange={setTemplate}
              onContextMenu={editorMenu.open}
              onSelectionChange={rememberSelection}
              pluginLocation="fuzzer"
            />
            {editorMenu.element}
          </div></Activity>
          <Activity mode={showResults ? 'visible' : 'hidden'}><div className="fuzzer-results">
          <div className="results-header">
            {run ? (
              <div className="fuzzer-progress">
                <div className="fuzzer-progress-meta">
                  <span className="mono">{run.status} · {run.completed}/{run.total}</span>
                  <span>{t('fuzzer.progressPercent', { percent: String(progress?.percent ?? 0) })}</span>
                  {progress?.rate !== null && progress?.rate !== undefined && (
                    <span>{t('fuzzer.rate', { rate: progress.rate.toFixed(1) })}</span>
                  )}
                  {progress?.remainingSeconds !== null && progress?.remainingSeconds !== undefined && (
                    <span>{t('fuzzer.eta', { duration: formatDuration(progress.remainingSeconds) })}</span>
                  )}
                </div>
                <progress aria-label={t('fuzzer.progress')} max={Math.max(run.total, 1)}
                  value={Math.min(Math.max(run.completed, 0), Math.max(run.total, 1))} />
              </div>
            ) : (
              <span className="muted">{t('fuzzer.noResults')}</span>
            )}
          </div>
          <Split
            direction="vertical"
            storageKey="lanius.split.fuzzer.response"
            initial={0.30}
            className="fuzzer-response-split"
            first={<div className="fuzzer-results-list">
              <ResizableTable columns={resultColumns} className="flow-table">
                <thead>
                  <tr>
                    {['#', t('fuzzer.payload'), t('flow.status'), t('fuzzer.length'), t('flow.time')].map((label, index) => (
                      <ResizableHeader key={index} label={label} index={index} columns={resultColumns} resizeLabel={t('table.resizeColumn', { column: label })} />
                    ))}
                    <ResizableFillHeader />
                  </tr>
                </thead>
                <tbody>
                  {(run?.results ?? []).map((result) => (
                    <tr
                      key={result.index}
                      className={[outliers.has(result.index) ? 'outlier' : '', selectedResult?.index === result.index ? 'selected' : ''].filter(Boolean).join(' ') || undefined}
                      aria-selected={selectedResult?.index === result.index}
                      tabIndex={0}
                      onClick={() => setSelectedResultIndex(result.index)}
                      onKeyDown={(event) => {
                        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                          event.preventDefault();
                          const results = run?.results ?? [];
                          const index = results.findIndex((item) => item.index === result.index);
                          const next = results[Math.max(0, Math.min(results.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))];
                          if (next) {
                            setSelectedResultIndex(next.index);
                            const row = event.currentTarget.parentElement?.children[results.indexOf(next)] as HTMLElement | undefined;
                            row?.focus({ preventScroll: true }); row?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
                          }
                        } else if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedResultIndex(result.index);
                        }
                      }}
                      onContextMenu={(event) => menu.open(event, result)}
                    >
                      <td className="mono num">{result.index}</td>
                      <td className="mono">{result.payloads.join(' , ')}</td>
                      <td className="mono">
                        {result.error ? 'ERR' : result.status_code}
                      </td>
                      <td className="mono num">{result.length}</td>
                      <td className="mono num">
                        {result.duration_ms === null
                          ? ''
                          : `${Math.round(result.duration_ms)} ms`}
                      </td>
                      <ResizableFillCell />
                    </tr>
                  ))}
                </tbody>
              </ResizableTable>
            </div>}
            second={<FuzzerExchange flowId={selectedResult?.flow_id ?? null} essential={essential}
              empty={selectedResult?.error ?? t('fuzzer.selectResult')} />}
          />
          <ContextMenu
            position={menu.position}
            items={
              menu.target
                ? [
                    {
                      label: t('menu.sendToReplay'),
                      shortcutId: 'request.sendToReplay',
                      // A result only carries a flow id, so the request
                      // has to be fetched before it can be resent.
                      disabled: !menu.target.flow_id,
                      onSelect: () => {
                        sendResultToReplay(menu.target?.flow_id);
                      },
                    },
                    ...(menu.target.flow_id ? requestScopeMenuItems(t, (kind, target) => {
                      const flowId = menu.target?.flow_id;
                      if (!flowId) return;
                      void getFlow(flowId)
                        .then((detail) => addRequestScopeRule(formatUrl(detail), kind, target))
                        .catch((err: unknown) => setError(errorMessage(err)));
                    }) : []),
                    {
                      label: t('menu.copyPayload'),
                      separator: true,
                      onSelect: () => {
                        copyTextToClipboard(
                          (menu.target?.payloads ?? []).join(', '),
                          t('menu.copied'),
                        );
                      },
                    },
                  ]
                : []
            }
            onClose={menu.close}
          />
        </div></Activity>
        </div>
        {sidebarOpen && <aside className="fuzzer-options"><section className="fuzzer-speed">        {/* How hard to push. A fixed rate suits neither a load test nor
            a target that falls over at three requests a second. */}
        <label className="speed-field">
          {t('fuzzer.concurrency')}
          <UndoableInput
            type="number"
            min={1}
            max={64}
            value={String(concurrency)}
            disabled={running}
            onValueChange={(value) =>
              setConcurrency(
                Math.min(64, Math.max(1, Number(value) || 1)),
              )
            }
          />
        </label>
        <label className="speed-field" title={t('fuzzer.delayHint')}>
          {t('fuzzer.delay')}
          <UndoableInput
            type="number"
            min={0}
            max={60000}
            step={1}
            value={String(Math.round(delay * 1000000) / 1000)}
            disabled={running}
            onValueChange={(value) =>
              setDelay(Math.min(60000, Math.max(0, Number(value) || 0)) / 1000)
            }
          />
        </label>
</section><div className="fuzzer-left">
            <h4>
              {t('fuzzer.payloadSets')}{' '}
              <span className="muted">
                {(() => {
                  const hint = RUN_MODES.find(
                    (type) => type.value === mode,
                  )?.hint;
                  return hint ? t(hint) : '';
                })()}
              </span>
            </h4>
            <div className="payload-sets">
              {payloadText.map((text, index) => (
                <PayloadPicker
                  key={index}
                  index={index}
                  idPrefix={`${draft.id}-`}
                  value={text}
                  requestCount={(count) => estimateRequestsFromCounts(mode, positions,
                    sets.map((set, i) => i === index ? count : set.length))}
                  onChange={(next) =>
                    setPayloadText((prev) =>
                      prev.map((existing, i) => (i === index ? next : existing)),
                    )
                  }
                />
              ))}
            </div>
          </div></aside>}
        <nav className="fuzzer-side-tabs"><button aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((value) => !value)}>{t('fuzzer.options')}</button></nav>
      </div>
    </div>
  );
}
