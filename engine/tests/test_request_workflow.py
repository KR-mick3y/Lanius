"""Packet destination, framing and opt-in browser inspection regressions."""
import gzip
import pytest
from mitmproxy import http
from app.addons.fuzzer import FuzzerError, _render_request, parse_request_template
from app.addons.replay import build_flow
from app.addons.reveal_hidden import MARKER, SETTING, RevealHiddenAddon
from app.db.store import FlowStore

@pytest.mark.parametrize('body', ['abc', '한글', ''])
def test_content_length_uses_wire_bytes_and_can_be_disabled(body):
    headers = [('Host', 'example.test'), ('Content-Length', '999')]
    automatic = build_flow(url='http://example.test/', method='POST', headers=headers, body=body)
    manual = build_flow(url='http://example.test/', method='POST', headers=headers, body=body, auto_content_length=False)
    assert automatic.request.headers['content-length'] == str(len(body.encode()))
    assert manual.request.headers['content-length'] == '999'
    assert manual.request.raw_content == body.encode()

def test_compressed_content_length():
    flow = build_flow(url='http://example.test/', method='POST', headers=[('Content-Encoding', 'gzip'), ('Content-Length', '1')], body='한글')
    assert gzip.decompress(flow.request.raw_content) == '한글'.encode()
    assert int(flow.request.headers['content-length']) == len(flow.request.raw_content)

def test_fuzzer_substitutes_host_and_endpoint_before_resolving_destination():
    payload = _render_request('https://old.test', 'GET /{{path}}?q=1 HTTP/1.1\nHost: {{host}}\n\n', ['next', 'new.test:8443'], True)
    assert payload['url'] == 'https://new.test:8443/next?q=1'
    absolute = parse_request_template('http://old.test', 'GET http://ignored.test/path HTTP/1.1\nHost: [::1]:8080\n\n', True)
    assert absolute['url'] == 'http://[::1]:8080/path'

@pytest.mark.parametrize('headers', ['', 'Host: one\nHost: two', 'Host: user@site', 'Host: a/b', 'Host: a\tb'])
def test_fuzzer_rejects_ambiguous_destination(headers):
    with pytest.raises((FuzzerError, ValueError)):
        parse_request_template('https://old.test', f'GET / HTTP/1.1\n{headers}\n\n', True)

def test_reveal_is_opt_in_and_handles_compressed_html(tmp_path):
    store = FlowStore(tmp_path / 'project.sqlite')
    try:
        addon = RevealHiddenAddon(store)
        flow = build_flow(url='https://example.test/')
        html = b'<html><head><meta http-equiv="Content-Security-Policy" content="script-src none"></head><body><input type="hidden"></body></html>'
        flow.response = http.Response.make(200, html, {'Content-Type': 'text/html', 'Content-Security-Policy': "script-src 'none'"})
        flow.response.encode('gzip')
        original = flow.response.raw_content
        addon.response(flow)
        assert flow.response.raw_content == original
        store.set_setting(SETTING, 'true')
        addon.reload()
        addon.response(flow)
        text = flow.response.text
        assert MARKER in text and 'MutationObserver' in text
        assert 'http-equiv=' not in text
        assert 'content-security-policy' not in flow.response.headers
        assert int(flow.response.headers['content-length']) == len(flow.response.raw_content)
        assert gzip.decompress(flow.response.raw_content).decode() == text
        addon.response(flow)
        assert flow.response.text == text
        assert RevealHiddenAddon(store).enabled
        flow.response = http.Response.make(200, b'{"x":1}', {'Content-Type': 'application/json'})
        addon.response(flow)
        assert flow.response.content == b'{"x":1}'
    finally:
        store.close()

def test_fuzzer_framing_and_destination_options_survive_reload(tmp_path):
    from app.addons.fuzzer import FuzzRun
    store = FlowStore(tmp_path / 'project.sqlite')
    try:
        run = FuzzRun(id='saved', mode='sniper', url='http://old.test', template='GET / HTTP/1.1\nHost: new.test\n\n', total=1, auto_content_length=False, use_host_header=True)
        store.save_fuzzer_run(run.as_dict())
        restored = store.list_fuzzer_runs()[0]
        assert restored['auto_content_length'] is False
        assert restored['use_host_header'] is True
    finally:
        store.close()
