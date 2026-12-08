# Decoder and Diff

## Decoder

Enter a value on the left and choose encoding/decoding or hash identification
from the top selector. Encoding/decoding exposes the codec and direction
dropdowns (URL, Base64, hex, HTML, gzip and JWT); the right pane shows the final
result as text or hex. Hash generation algorithms are no longer codec choices.
Multiple transformation steps can still be chained.

The Decoder keeps several payloads open at once, each with its own chain, so
you can work through a handful of tokens without losing the one before.

## Diff

Compare two requests or responses word by word or byte by byte. The divider
between the two panes can be dragged to resize them, and the position is
remembered on this machine.

## Hash identification

Paste a hash into Decoder and click **Identify hash**. The engine uses hashID
3.1.4 locally and lists matching algorithm candidates, including its extended
matches. Format matching cannot establish which algorithm actually produced a
hash; a 32-character hexadecimal string, for example, can match several algorithms.
The value is not sent to an external service. Input is limited to 4,096 characters.
