import { expect, it } from 'vitest';
import { indentJson, payloadBytes, protocolPreview } from './websocketPayload';

it('preserves JSON keys, escapes and exact numeric tokens when indenting', () => {
  expect(indentJson('{"n":9007199254740993,"n":[1e+05,"a, b",{}]}'))
    .toBe('{\n  "n": 9007199254740993,\n  "n": [\n    1e+05,\n    "a, b",\n    {}\n  ]\n}');
});

it.each([
  ['Socket.IO', '42/game,17["move",{"x":2}]', 'EVENT  /game  id=17'],
  ['Socket.IO', '451-["file",{"_placeholder":true,"num":0}]', 'BINARY_EVENT  attachments=1'],
  ['Engine.IO', '2probe', 'PING\nprobe'],
  ['graphql-transport-ws', '{"type":"next","id":"q"}', 'next\n{'],
  ['graphql-ws', '{"type":"data","id":"q"}', 'data\n{'],
  ['v12.stomp', 'MESSAGE\n\n{"a":2}\0', '"a": 2'],
  ['SignalR/json', '{"type":6}\x1e{"type":6}\x1e', '}\n\n{'],
  ['wamp.2.json', '[48,1,{},"get"]', 'CALL\n['],
  ['Phoenix Channels', '[null,"1","room","message",{}]', '"topic": "room"'],
  ['Pusher Channels', '{"event":"update","data":"{\\"n\\":3}"}', '"n": 3'],
  ['sip', 'SIP/2.0 200 OK\r\n', 'SIP/2.0 200 OK'],
])('interprets a %s message', (protocol, text, expected) => {
  expect(protocolPreview(protocol, text, null, true)).toContain(expected);
});

it('reads MQTT packet boundaries and publish topic from binary data', () => {
  const bytes = Uint8Array.of(0x30, 4, 0, 1, 65, 66, 0xc0, 0);
  expect(protocolPreview('mqtt', null, bytes, false)).toBe('MQTT PUBLISH  (4 B)  QoS=0  A\nMQTT PINGREQ  (0 B)');
  expect(protocolPreview('mqtt', null, bytes.subarray(0, 3), false)).toBeNull();
  expect(payloadBytes('/wA=', 'base64')).toEqual(Uint8Array.of(255, 0));
  expect(payloadBytes('*', 'base64')).toBeNull();
});
