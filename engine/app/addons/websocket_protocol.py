"""Local protocol hints for the WebSocket history viewer."""

import json
from urllib.parse import parse_qs


def payload_protocol(path: str, sample: bytes) -> str | None:
    """Identify distinctive application handshakes when no subprotocol was selected."""
    if "EIO=" in path:
        query = parse_qs(path.partition("?")[2])
        if query.get("transport") == ["websocket"] and query.get("EIO") in (["3"], ["4"]):
            if sample.startswith((b"40", b"42[", b"42/", b"45")):
                return "Socket.IO"
            return "Engine.IO"
    if sample.startswith((b"CONNECT\n", b"STOMP\n", b"CONNECT\r\n", b"STOMP\r\n")):
        if b"accept-version:" in sample:
            return "STOMP"
    if len(sample) > 16384 or not sample.startswith((b"{", b"[")):
        return None
    try:
        data = json.loads(sample.removesuffix(b"\x1e"))
    except (ValueError, UnicodeError, RecursionError):
        return None
    if isinstance(data, dict):
        if (sample.endswith(b"\x1e") and data.get("protocol") in ("json", "messagepack")
                and data.get("version") == 1):
            return "SignalR/" + data["protocol"]
        if data.get("event") == "pusher:connection_established":
            return "Pusher Channels"
    if (isinstance(data, list) and len(data) == 5 and isinstance(data[2], str)
            and data[3] in ("phx_join", "phx_reply", "phx_leave")):
        return "Phoenix Channels"
    return None
