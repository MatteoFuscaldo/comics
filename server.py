#!/usr/bin/env python3
"""Lightweight local HTTP server for two-way live sync with comics.json."""

from __future__ import annotations

import json
import sys
from datetime import datetime
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from sync import (
    atomic_write_text,
    resolve_comics_json_path,
    validate_library,
    write_comics_data_js,
)

BASE_DIR = Path(__file__).resolve().parent
COMICS_JSON_PATH = resolve_comics_json_path(BASE_DIR)
COMICS_JS_PATH = BASE_DIR / "comics-data.js"
MAX_BODY_BYTES = 2 * 1024 * 1024  # 2 MB cap


class ComicsRequestHandler(SimpleHTTPRequestHandler):
    """Serve static assets without caching plus GET/POST /api/library."""

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _send_json(self, status: int, payload: Any) -> None:
        body = json.dumps(payload, indent=2, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path == "/api/library":
            try:
                raw = json.loads(COMICS_JSON_PATH.read_text(encoding="utf-8"))
                data = validate_library(raw)
                self._send_json(HTTPStatus.OK, data)
            except FileNotFoundError:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "comics.json not found"})
            except (json.JSONDecodeError, ValueError) as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc)})
            return

        if parsed.path.startswith("/api/"):
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Unknown API endpoint"})
            return

        super().do_GET()

    def do_POST(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path != "/api/library":
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Unknown API endpoint"})
            return

        content_length_raw = self.headers.get("Content-Length")
        if content_length_raw is None:
            self._send_json(HTTPStatus.LENGTH_REQUIRED, {"error": "Missing Content-Length"})
            return

        try:
            content_length = int(content_length_raw)
        except ValueError:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid Content-Length"})
            return

        if content_length <= 0:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Empty request body"})
            return
        if content_length > MAX_BODY_BYTES:
            self._send_json(
                HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
                {"error": f"Payload exceeds {MAX_BODY_BYTES} bytes"},
            )
            return

        raw_body = self.rfile.read(content_length)
        try:
            payload = json.loads(raw_body.decode("utf-8"))
            data = validate_library(payload)
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Invalid library JSON: {exc}"})
            return

        now_iso = datetime.now().astimezone().isoformat(timespec="seconds")
        meta = data.get("_meta")
        if not isinstance(meta, dict):
            meta = {"schemaVersion": 1}
        meta.setdefault("schemaVersion", 1)
        meta.setdefault(
            "workflow",
            "Update this file via chat, then run `python3 sync.py` to refresh comics-data.js for file:// viewing.",
        )
        meta["updatedAt"] = now_iso
        data["_meta"] = meta

        try:
            pretty = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
            atomic_write_text(COMICS_JSON_PATH, pretty)
            write_comics_data_js(data, COMICS_JS_PATH)
        except OSError as exc:
            self._send_json(
                HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Failed to save library: {exc}"}
            )
            return

        self._send_json(HTTPStatus.OK, {"ok": True, "updatedAt": now_iso})

    def log_message(self, format: str, *args: Any) -> None:
        sys.stderr.write(f"[comics-server] {self.address_string()} - {format % args}\n")


def parse_port(argv: list[str]) -> int:
    if len(argv) < 2:
        return 8787
    try:
        port = int(argv[1])
    except ValueError as exc:
        raise SystemExit(f"Invalid port '{argv[1]}': {exc}") from exc
    if not (1 <= port <= 65535):
        raise SystemExit(f"Port must be between 1 and 65535, got {port}")
    return port


def main() -> None:
    port = parse_port(sys.argv)
    handler = partial(ComicsRequestHandler, directory=str(BASE_DIR))
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    print(f"Serving THE PULL LIST at http://127.0.0.1:{port}/ (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
