# Replay

Send a request again, as many times as you like, tweaking it between attempts.
Open several tabs to compare different variations side by side.

Send the active request with **⌘+Enter** on macOS or **Ctrl+Enter** on Linux
and Windows. Replay also has shortcuts for creating, duplicating, closing, and
moving between request tabs; change, disable, or restore them under
**Settings > Shortcuts**.

The request editor wraps long lines without changing the bytes sent. After a
send, the arrows beside **Send** browse that tab's request and response pairs.
Editing an older request creates a draft, so browsing does not overwrite the
saved exchange. The latest 50 sends per tab are saved with the project.
Replay keeps the complete response in HTTP History, while its immediate UI
response is capped at 256 KiB before JSON serialization. This prevents a large
download from freezing the editor or being copied into every autosaved Replay
snapshot.

Responses with a valid `Location` header and status 301, 302, 303, 307, or 308
show **Follow redirect**. Each click sends one more request through the normal
Replay path and keeps both exchanges in the tab's send history. Enable
**Auto-follow redirects** to follow up to 10 hops after a send; loops stop
early. For browser-compatible behavior, 301 and 302 change POST to GET, 303
changes methods other than GET and HEAD to GET, and 307 and 308 preserve the
method and body. Credentials and cookies are not copied to another origin.
The option is saved on this device and is off by default.

**Copy as** reflects your edits, so the generated curl, `fetch` or Python
`requests` code repeats exactly what you are about to send. See
[proxy history](proxy.md) for details.

**Export** and **Import**, beside the request editor's search buttons, pass a
request between Lanius installations as one line of text. Export copies the
request, its target URL, HTTP version choice and tab title to the clipboard as
`lanius:replay:v1:` followed by base64url-encoded JSON. Import reads that line
from the clipboard and opens it in a new tab without sending it, so the current
draft is never replaced. Responses and send history are not included. Both are
also in the editor's context menu and have shortcuts under
**Settings > Shortcuts**. Export is also on the request pane of
[HTTP history](proxy.md) and in [Intercept](intercept.md), where it copies the
complete captured request or the held draft. Import is only in Replay, since a
request can only be opened there.

Use the HTTP version selector beside HTTPS to inherit the project
default or choose Auto, forced HTTP/1.0, HTTP/1.1, or HTTP/2. The choice is saved
with each draft and sent exchange, including redirect hops. A forced mode takes
precedence over the request-line version; changing that line alone does not
force HTTP/2 negotiation. Responses show the protocol used toward the server.
Forced HTTP/2 requires HTTPS and fails if the server does not negotiate h2.

## Numbered tabs and groups

New requests and duplicates receive sequential numeric titles (1, 2, 3…).
Double-click a title to rename it. Saved names remain unchanged.
Use **New group** to group the selected request, then edit the group name and
colour above the tabs. Use the Group selector or a tab's context menu to move
requests between groups. Click a group heading to collapse or expand its tabs.
Group metadata is saved with the project. Removing the last member removes the group.

The request editor's context menu offers **Change method to GET/POST**. For form
requests, this moves encoded parameters between the query and body and updates
content headers without decoding percent escapes. Conversion that would discard
JSON or multipart data is disabled.

## Packet destination and body editing

The packet `Host` header (including an optional port) and request-line path
determine the destination. Use the **HTTPS** checkbox to select TLS; there is no
separate target address field. JSON opens formatted and editable with different
key/value colors. Viewing Pretty alone does not rewrite captured body bytes.
Content-Length is calculated from the encoded wire body by default. Right-click
the request editor to disable **Automatic Content-Length** for that tab.

Numbered request tabs use compact widths. Drag a tab onto a group heading
(including a collapsed group) to move it into that group. Expanded members carry
the group's color. Dragging onto a tab also adopts that tab's group.

**Essential headers only** folds recognized browser metadata such as User-Agent,
Accept-Language, Accept-Encoding, Sec-CH and Sec-Fetch headers. Host, authentication,
cookies, content metadata, Origin/Referer and unknown application headers remain.
Editing or sending preserves folded headers; **Copy as** (curl, fetch, Python,
etc.) and request export include only the visible headers while enabled.
