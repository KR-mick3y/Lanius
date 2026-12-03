import type { WebSocketMessage } from '../api/types';
import { prettify } from './bodyFormat';

/** Whitespace-only formatting for validated JSON, preserving numeric literals and duplicate keys. */
export function indentJson(text: string) {
  const tokens = text.match(/"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g) ?? [];
  let depth = 0;
  let previous = '';
  const newline = () => '\n' + '  '.repeat(Math.min(depth, 32));
  return tokens.map(token => {
    let prefix = '';
    if (token === '}' || token === ']') {
      depth--;
      if (previous !== '{' && previous !== '[') prefix = newline();
    } else if (previous === '{' || previous === '[' || previous === ',') {
      prefix = newline();
    } else if (previous === ':') {
      prefix = ' ';
    }
    if (token === '{' || token === '[') depth++;
    previous = token;
    return prefix + token;
  }).join('');
}

export function payloadBytes(content: string, encoding: WebSocketMessage['encoding']) {
  if (encoding === 'utf-8') return new TextEncoder().encode(content);
  try {
    return Uint8Array.from(atob(content), (ch) => ch.charCodeAt(0));
  } catch {
    return null; // The user may be midway through editing a Base64 value.
  }
}

export function payloadText(bytes: Uint8Array | null) {
  try {
    return bytes && new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

const engineTypes = ['OPEN', 'CLOSE', 'PING', 'PONG', 'MESSAGE', 'UPGRADE', 'NOOP'];
const socketTypes = ['CONNECT', 'DISCONNECT', 'EVENT', 'ACK', 'CONNECT_ERROR', 'BINARY_EVENT', 'BINARY_ACK'];
const mqttTypes = ['', 'CONNECT', 'CONNACK', 'PUBLISH', 'PUBACK', 'PUBREC', 'PUBREL', 'PUBCOMP',
  'SUBSCRIBE', 'SUBACK', 'UNSUBSCRIBE', 'UNSUBACK', 'PINGREQ', 'PINGRESP', 'DISCONNECT', 'AUTH'];
const wampTypes: Record<number, string> = {
  1: 'HELLO', 2: 'WELCOME', 3: 'ABORT', 4: 'CHALLENGE', 5: 'AUTHENTICATE', 6: 'GOODBYE',
  8: 'ERROR', 16: 'PUBLISH', 17: 'PUBLISHED', 32: 'SUBSCRIBE', 33: 'SUBSCRIBED',
  34: 'UNSUBSCRIBE', 35: 'UNSUBSCRIBED', 36: 'EVENT', 48: 'CALL', 49: 'CANCEL', 50: 'RESULT',
  64: 'REGISTER', 65: 'REGISTERED', 66: 'UNREGISTER', 67: 'UNREGISTERED', 68: 'INVOCATION',
  69: 'INTERRUPT', 70: 'YIELD',
};

function socketPacket(text: string) {
  const match = /^4([0-6])(?:(\d+)-)?(\/[^,]*,)?(\d+)?([\s\S]*)$/.exec(text);
  if (!match) {
    const type = /^[0-6]/.test(text) && engineTypes[Number(text[0])];
    return type ? `Engine.IO ${type}\n${prettify(text.slice(1))}`.trimEnd() : text;
  }
  const [, type, attachments, ns, id, body] = match;
  const parts = [socketTypes[Number(type)]];
  if (ns) parts.push(ns.slice(0, -1));
  if (id) parts.push(`id=${id}`);
  if (attachments) parts.push(`attachments=${attachments}`);
  return [parts.join('  '), prettify(body)].filter(Boolean).join('\n');
}

// A WebSocket message can hold several MQTT packets or part of one packet.
// Only summarize complete packets whose declared length fits the message.
function mqttPackets(bytes: Uint8Array) {
  const packets: string[] = [];
  let offset = 0;
  while (offset < bytes.length) {
    const header = bytes[offset++];
    const type = header >> 4;
    const flags = header & 15;
    if (!mqttTypes[type] || (type === 3 ? ((flags >> 1) & 3) === 3 :
      flags !== ([6, 8, 10].includes(type) ? 2 : 0))) return null;
    let length = 0;
    let digit = 0;
    let value: number;
    do {
      if (offset >= bytes.length || digit === 4) return null;
      value = bytes[offset++];
      length += (value & 127) * 128 ** digit++;
    } while (value >= 128);
    const end = offset + length;
    if (end > bytes.length) return null;
    let label = `MQTT ${mqttTypes[type]}  (${length} B)`;
    if (type === 3) {
      if (length < 2) return null;
      const topicLength = bytes[offset] * 256 + bytes[offset + 1];
      if (offset + 2 + topicLength > end) return null;
      const topic = payloadText(bytes.subarray(offset + 2, offset + 2 + topicLength));
      if (topic === null) return null;
      label += `  QoS=${(flags >> 1) & 3}  ${topic}`;
    }
    packets.push(label);
    offset = end;
  }
  return packets.join('\n');
}

/** Inspect one message. Binary protocols without a text representation use the byte views. */
export function protocolPreview(protocol: string, text: string | null, bytes: Uint8Array | null, isText: boolean) {
  if (/^mqtt(?:v3\.1)?$/i.test(protocol) && bytes?.length) {
    return mqttPackets(bytes);
  }
  if (text === null || !isText) return null;
  if (protocol === 'Socket.IO') return socketPacket(text);
  if (protocol === 'Engine.IO' && /^[0-6]/.test(text)) {
    return [engineTypes[Number(text[0])], prettify(text.slice(1))].filter(Boolean).join('\n');
  }
  if (protocol.startsWith('SignalR/')) {
    return text.split('\x1e').filter(Boolean).map(prettify).join('\n\n');
  }
  if (/stomp/i.test(protocol)) {
    const frame = text.endsWith('\0') ? text.slice(0, -1) : text;
    return frame.replace(/\r?\n\r?\n([\s\S]*)$/, (_, body: string) => '\n\n' + prettify(body));
  }
  if (protocol.toLowerCase() === 'sip') return text;
  try {
    const data = JSON.parse(text);
    if (protocol === 'Phoenix Channels' && Array.isArray(data) && data.length === 5) {
      const [join_ref, ref, topic, event, payload] = data;
      return JSON.stringify({ topic, event, ref, join_ref, payload }, null, 2);
    }
    if (protocol === 'Pusher Channels' && typeof data?.data === 'string') {
      try { data.data = JSON.parse(data.data); } catch { /* Plain string event data. */ }
      return JSON.stringify(data, null, 2);
    }
    if (protocol === 'wamp.2.json' && Array.isArray(data)) {
      return [wampTypes[data[0]], prettify(text)].filter(Boolean).join('\n');
    }
    if (['graphql-ws', 'graphql-transport-ws', 'Pusher Channels'].includes(protocol)) {
      return [data?.type ?? data?.event, prettify(text)].filter(Boolean).join('\n');
    }
  } catch { /* Keep the raw view available for incomplete messages. */ }
  return null;
}

// Engine charset names (INSPECTOR_CHARSETS) as WHATWG labels, for TextDecoder.
const DECODER_LABELS: Record<string, string> = {
  'utf-8': 'utf-8',
  cp949: 'euc-kr',
  cp932: 'shift_jis',
  euc_jp: 'euc-jp',
  gb18030: 'gb18030',
  cp950: 'big5',
  'cp1251': 'windows-1251',
  'koi8-r': 'koi8-r',
  cp1252: 'windows-1252',
};

/** Bytes as text in a chosen charset. Invalid sequences become U+FFFD. */
export function decodePayload(bytes: Uint8Array, charset: string) {
  try {
    return new TextDecoder(DECODER_LABELS[charset] ?? charset).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

/** UTF-8 when the bytes are valid UTF-8, otherwise the legacy charset of the OS language. */
export function guessCharset(bytes: Uint8Array, locale: string) {
  if (payloadText(bytes) !== null) return 'utf-8';
  const lang = locale.toLowerCase();
  if (lang.startsWith('ko')) return 'cp949';
  if (lang.startsWith('ja')) return 'cp932';
  if (/^zh-(tw|hk|mo|hant)/.test(lang)) return 'cp950';
  if (lang.startsWith('zh')) return 'gb18030';
  if (/^(ru|uk|be|bg|sr|mk)\b/.test(lang)) return 'cp1251';
  return 'cp1252';
}
