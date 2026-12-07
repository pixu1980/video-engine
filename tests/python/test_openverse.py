"""Download boundaries in tools/openverse.py (security item S7 / WS2-T5).

The downloader used to write whatever the server returned. These cases start a local HTTP server that answers
with each kind of wrong response and assert the refusal happens before the destination is touched.
"""
import http.server
import threading
from pathlib import Path

import pytest

from tools.openverse import MAX_BYTES, download


class Handler(http.server.BaseHTTPRequestHandler):
    routes = {}

    def do_GET(self):  # noqa: N802 - the name is the protocol
        status, headers, body = self.routes.get(self.path, (404, {}, b""))
        self.send_response(status)
        for key, value in headers.items():
            self.send_header(key, value)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        try:
            self.wfile.write(body)
        except BrokenPipeError:  # the client refused the body and hung up, which is the case under test
            pass

    def log_message(self, *args):  # keep the test output clean
        pass


@pytest.fixture()
def server():
    Handler.routes = {
        "/page": (200, {"content-type": "text/html; charset=utf-8"}, b"<html><body>not a sound</body></html>"),
        "/scan.pdf": (200, {"content-type": "application/pdf"}, b"%PDF-1.4 not media"),
        "/sound.mp3": (200, {"content-type": "audio/mpeg"}, b"ID3" + b"\x00" * 64),
        "/huge.mp3": (200, {"content-type": "audio/mpeg"}, b"\x00" * (MAX_BYTES + 1)),
        "/empty.mp3": (200, {"content-type": "audio/mpeg"}, b""),
    }
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{httpd.server_address[1]}"
    httpd.shutdown()
    httpd.server_close()


def test_an_html_page_is_refused_before_a_byte_is_written(tmp_path, server):
    dest = tmp_path / "sound.mp3"

    with pytest.raises(ValueError, match="refused content type: text/html"):
        download(server + "/page", dest, "audio")

    assert not dest.exists()


def test_a_pdf_under_an_audio_request_is_refused(tmp_path, server):
    dest = tmp_path / "sound.mp3"

    with pytest.raises(ValueError, match="refused content type: application/pdf"):
        download(server + "/scan.pdf", dest, "audio")

    assert not dest.exists()


def test_a_body_over_the_cap_is_refused_and_leaves_no_file(tmp_path, server):
    dest = tmp_path / "sound.mp3"

    with pytest.raises(ValueError, match="refused size"):
        download(server + "/huge.mp3", dest, "audio")

    assert not dest.exists()


def test_an_empty_body_is_refused(tmp_path, server):
    dest = tmp_path / "sound.mp3"

    with pytest.raises(ValueError, match="refused empty body"):
        download(server + "/empty.mp3", dest, "audio")

    assert not dest.exists()


def test_a_real_audio_response_is_written(tmp_path, server):
    dest = tmp_path / "sound.mp3"

    download(server + "/sound.mp3", dest, "audio")

    assert dest.read_bytes().startswith(b"ID3")
    assert dest.stat().st_size < MAX_BYTES
