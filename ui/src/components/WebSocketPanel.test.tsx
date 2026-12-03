import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { renderWithI18n as render, t } from '../test-utils';
import { WebSocketPanel } from './WebSocketPanel';

let repeated: Record<string, unknown> | null = null;

beforeEach(() => {
  repeated = null;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/websockets/repeat')) {
        repeated = JSON.parse(String(init?.body));
        return { ok: true, status: 200, json: async () => ({ ok: true }) } as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          rules: { enabled: false, client_messages: true, server_messages: true },
          connections: [{ id: 'c1', host: 'example.com', path: '/socket', url: 'wss://example.com/socket', active: true, started_at: 1 }],
          messages: [{ id: 'm1', connection_id: 'c1', host: 'example.com', path: '/socket', from_client: true, is_text: true, timestamp: 1, size: 5, content: 'hello', encoding: 'utf-8', injected: false, dropped: false, paused: false }],
          paused: [],
        }),
      } as Response;
    }),
  );
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

it('loads captured messages and repeats the edited payload', async () => {
  const user = userEvent.setup();
  render(<WebSocketPanel />);
  await user.click(await screen.findByText('example.com/socket'));
  const editor = screen.getByRole('textbox') as HTMLTextAreaElement;
  await user.clear(editor);
  await user.type(editor, 'changed');
  await user.click(screen.getByRole('button', { name: t('websocket.repeat') }));
  await waitFor(() => expect(repeated).not.toBeNull());
  expect(repeated?.content).toBe('changed');
  expect(repeated?.to_client).toBe(false);
});

it('pages through persisted older messages', async () => {
  const message = (id: string, seq: number) => ({
    id, seq, connection_id: 'c1', host: 'example.com', path: `/${id}`,
    from_client: true, is_text: true, timestamp: seq, size: 1,
    content: id, encoding: 'utf-8', injected: false, dropped: false, paused: false,
  });
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const data = url.includes('before=2')
      ? { items: [message('old', 1)], has_more: false, next_before: 1 }
      : url.includes('/messages?')
        ? { items: [message('new', 2)], has_more: true, next_before: 2 }
        : { rules: { enabled: false, client_messages: true, server_messages: true },
          connections: [], messages: [message('new', 2)],
          has_more: true, next_before: 2, paused: [] };
    return { ok: true, status: 200, json: async () => data } as Response;
  }));
  const user = userEvent.setup();
  render(<WebSocketPanel />);
  await screen.findByText('example.com/new');
  await user.click(screen.getByRole('button', { name: t('proxy.olderHistory') }));
  await screen.findByText('example.com/old');
  await user.click(screen.getByRole('button', { name: t('proxy.newerHistory') }));
  await screen.findByText('example.com/new');
});

it('inspects formatted and hex views without changing the repeat payload', async () => {
  const user = userEvent.setup();
  render(<WebSocketPanel />);
  await user.click(await screen.findByText('example.com/socket'));
  const editor = screen.getByRole('textbox');
  await user.clear(editor);
  await user.paste('{"n":9007199254740993}');
  const views = screen.getByRole('combobox', { name: t('websocket.view') });
  await user.selectOptions(views, 'json');
  expect(screen.getByText(/"n": 9007199254740993/, { selector: 'pre' })).toBeTruthy();
  await user.selectOptions(views, 'dump');
  expect(screen.getByText(/00000000\s+7b 22 6e/, { selector: 'pre' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: t('websocket.repeat') }));
  expect(repeated?.content).toBe('{"n":9007199254740993}');
});

it('searches stored history, pages within matches, and clears the filter', async () => {
  const calls: URL[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), 'http://localhost');
    calls.push(url);
    const term = url.searchParams.get('q');
    const older = url.searchParams.has('before');
    const path = term ? (older ? '/old-match' : '/match') : '/recent';
    const item = { id: path, host: 'example.com', path, seq: older ? 1 : 8, content: 'a+b', encoding: 'utf-8' };
    const data = url.pathname.endsWith('/messages')
      ? { items: [item], has_more: !older, next_before: item.seq }
      : { messages: [item], connections: [] };
    return { ok: true, status: 200, json: async () => data } as Response;
  }));
  const user = userEvent.setup();
  render(<WebSocketPanel />);
  await screen.findByText('example.com/recent');
  const input = screen.getByRole('searchbox');
  await user.type(input, 'a+b{Enter}');
  await screen.findByText('example.com/match');
  await user.click(screen.getByRole('button', { name: t('proxy.olderHistory') }));
  await screen.findByText('example.com/old-match');
  expect(calls.at(-1)?.searchParams.get('q')).toBe('a+b');
  expect(calls.at(-1)?.searchParams.get('before')).toBe('8');
  await user.clear(input);
  await screen.findByText('example.com/recent');
});

const binaryState = {
  rules: { enabled: false, client_messages: true, server_messages: true },
  connections: [{ id: 'c1', host: 'example.kr', path: '/ws', url: 'wss://example.kr/ws', active: true, started_at: 1 }],
  messages: [{ id: 'b1', connection_id: 'c1', host: 'example.kr', path: '/ws', from_client: true, is_text: false,
    timestamp: 1, size: 6, content: btoa('\xc8\xab\xb1\xe6\xb5\xbf'), encoding: 'base64',
    injected: false, dropped: false, paused: false }],
  paused: [],
};

it('shows a binary payload as text in a chosen charset', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => binaryState }) as Response));
  const user = userEvent.setup();
  render(<WebSocketPanel />);
  await user.click(await screen.findByText('example.kr/ws'));
  await user.selectOptions(screen.getByRole('combobox', { name: t('websocket.view') }), 'text');
  await user.selectOptions(screen.getByRole('combobox', { name: t('websocket.charset') }), 'cp949');
  expect(screen.getByText('홍길동', { selector: 'pre' })).toBeTruthy();
  expect(JSON.parse(window.localStorage.getItem('lanius.inspector.charsets') ?? '{}')).toEqual({ 'example.kr': 'cp949' });
});

it('applies an Inspector edit to the payload that is sent again', async () => {
  const inspected: Record<string, unknown>[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    let data: unknown = binaryState;
    if (url.endsWith('/api/inspect')) {
      inspected.push(body);
      data = { text: '홍길동', hex: null, editable: true, layers: [{ kind: 'base64' }],
        charset: { name: 'cp949', label: 'EUC-KR', confidence: 'high', reasons: [], candidates: [] } };
    } else if (url.endsWith('/api/inspect/apply')) {
      data = { value: 'x6/AzLjn' };
    } else if (url.endsWith('/api/websockets/repeat')) {
      repeated = body;
      data = { ok: true };
    }
    return { ok: true, status: 200, json: async () => data } as Response;
  }));
  const user = userEvent.setup();
  render(<WebSocketPanel />);
  await user.click(await screen.findByText('example.kr/ws'));
  await user.click(screen.getByRole('button', { name: t('inspector.toggleLabel') }));
  const editor = screen.getAllByRole('textbox')[0] as HTMLTextAreaElement;
  editor.focus();
  editor.setSelectionRange(0, editor.value.length);
  fireEvent(document, new Event('selectionchange'));
  const decoded = await screen.findByRole('textbox', { name: t('inspector.decoded') });
  await waitFor(() => expect((decoded as HTMLTextAreaElement).value).toBe('홍길동'));
  expect(inspected[0]?.form).toBe(false);
  expect(String(inspected[0]?.request)).toContain('Host: example.kr');
  await user.clear(decoded);
  await user.type(decoded, '이순신');
  await user.click(screen.getByRole('button', { name: t('inspector.apply') }));
  await waitFor(() => expect(editor.value).toBe('x6/AzLjn'));
  await user.click(screen.getByRole('button', { name: t('websocket.repeat') }));
  await waitFor(() => expect(repeated?.content).toBe('x6/AzLjn'));
  expect(repeated?.encoding).toBe('base64');
});
