"""Opt-in, project-owned visual inspection of HTML passing through the proxy."""
import re
from mitmproxy import http
from ..response_history import remember_original, remember_auto_modified

SETTING = 'reveal_hidden_elements'
MARKER = 'data-lanius-reveal-hidden'
SCRIPT = r'''<script data-lanius-reveal-hidden="1">
(() => {
  const skip = new Set(['SCRIPT','STYLE','LINK','META','TITLE','HEAD','TEMPLATE']);
  let scheduled = false;
  const reveal = () => {
    scheduled = false;
    if (!document.body) return;
    for (const node of [document.body, ...document.body.querySelectorAll('*')]) {
      if (!(node instanceof HTMLElement) || skip.has(node.tagName)) continue;
      if (node instanceof HTMLInputElement && node.type === 'hidden') node.type = 'text';
      if (node.hidden) node.hidden = false;
      if (node.hasAttribute('inert')) node.removeAttribute('inert');
      if (node.getAttribute('aria-hidden') === 'true') node.removeAttribute('aria-hidden');
      if (node instanceof HTMLDetailsElement && !node.open) node.open = true;
      const style = getComputedStyle(node);
      if (style.display === 'none') node.style.setProperty('display', 'block', 'important');
      if (style.visibility === 'hidden' || style.visibility === 'collapse') node.style.setProperty('visibility', 'visible', 'important');
      if (style.opacity === '0') node.style.setProperty('opacity', '1', 'important');
    }
  };
  const schedule = () => { if (!scheduled) { scheduled = true; requestAnimationFrame(reveal); } };
  const start = () => {
    new MutationObserver(schedule).observe(document.documentElement, { subtree: true, childList: true, attributes: true });
    reveal();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
</script>'''

# Handle quoted > characters while recognizing the complete meta tag.
META = re.compile(r'<meta\b(?:[^>"\']|"[^"]*"|\'[^\']*\')*>', re.I)
CSP_META = re.compile(r'http-equiv\s*=\s*(?:"content-security-policy"|\'content-security-policy\'|content-security-policy(?=\s|/?>))', re.I)

class RevealHiddenAddon:
    def __init__(self, store):
        self.store = store
        self.reload()

    def reload(self) -> None:
        self.enabled = self.store.get_setting(SETTING) == 'true'

    def response(self, flow: http.HTTPFlow) -> None:
        response = flow.response
        if not self.enabled or response is None or flow.request.method == 'HEAD':
            return
        if response.headers.get('content-type', '').split(';')[0].strip().lower() != 'text/html':
            return
        if len(response.raw_content or b'') > 4 * 1024 * 1024:
            return
        text = response.get_text(strict=False)
        if not text or MARKER in text or len(text) > 4 * 1024 * 1024:
            return
        remember_original(flow)
        text = META.sub(lambda match: '' if CSP_META.search(match[0]) else match[0], text)
        position = re.search(r'</body\s*>', text, re.I)
        text = text[:position.start()] + SCRIPT + text[position.start():] if position else text + SCRIPT
        response.text = text
        # An opt-in modified page must allow the inspection script to run.
        for header in ('content-security-policy', 'content-security-policy-report-only', 'etag', 'content-md5'):
            response.headers.pop(header, None)
        response.headers['cache-control'] = 'no-store'
        remember_auto_modified(flow)
