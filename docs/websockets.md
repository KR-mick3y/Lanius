# WebSockets

The **WebSockets** view under Proxy records text and binary messages in both
directions. Turn interception on for client messages, server messages, or both,
then edit and forward or drop held messages. A captured message can also be
edited and sent again to either side of its still-active connection. Edit text
directly or edit binary data as Base64. The payload view also offers Hex,
Hexdump (offset, bytes and ASCII), and indented JSON for objects and arrays.
Switching views preserves the editable payload. Hex views page through 4096
bytes at a time.

Binary messages can also be read as Text in a chosen charset (UTF-8, EUC-KR /
CP949, Shift_JIS, EUC-JP, GB18030, Big5, Windows-1251, KOI8-R or
Windows-1252). Auto uses UTF-8 when the bytes are valid UTF-8, and otherwise
the legacy charset of the OS language. A charset picked by hand is remembered
per host, shared with the Inspector.

The **Inspector** button opens the same Inspector used in HTTP history and
Replay beside the payload. Select part of the payload to see it decoded. A
selection in the editable payload can be changed in the Inspector and applied
back, encoded the way it came, before forwarding or sending it again.

The Protocol column shows the subprotocol selected by the server, or a protocol
identified from the connection path and application messages. New captures
retain this information after restart. The viewer recognizes Engine.IO,
Socket.IO, both GraphQL WebSocket dialects, STOMP, SignalR, Phoenix Channels,
Pusher Channels, WAMP, MQTT and SIP. Select the protocol in the payload view
for supported message formats. Binary attachments and opaque binary formats
can be inspected individually in Hexdump.

Enter a literal search term and press Enter to search the entire project's
WebSocket history by host, path, protocol or payload text. Page through matches
with the history controls. Clearing the search restores the full list.

WebSocket message history is stored as raw bytes in the project database. The
view loads 200 at a time and can page through all earlier messages after a
restart. `GET /api/websockets/messages/{id}/raw` returns the exact frame bytes.

The divider between the message list and the detail pane can be dragged to
resize either side, and the position is remembered on this machine.
