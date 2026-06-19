from __future__ import annotations

import json
import os
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict
from urllib.parse import urlparse

from engine import build_response

HOST = os.getenv("AI_RECOMMENDER_HOST", "0.0.0.0")
PORT = int(os.getenv("AI_RECOMMENDER_PORT", "8010"))
MAX_BODY_BYTES = int(os.getenv("AI_RECOMMENDER_MAX_BODY_BYTES", str(1024 * 1024)))
SHARED_KEY = os.getenv("AI_RECOMMENDER_SHARED_KEY", "").strip()
RATE_LIMIT_PER_MINUTE = max(0, int(os.getenv("AI_RECOMMENDER_RATE_LIMIT_PER_MINUTE", "180")))
TRUST_PROXY = str(os.getenv("AI_RECOMMENDER_TRUST_PROXY", "")).strip().lower() in {"1", "true", "yes", "on"}

_RATE_STATE: Dict[str, Dict[str, int]] = {}
_RATE_LOCK = threading.Lock()


# Handles client ip.
def client_ip(handler: BaseHTTPRequestHandler) -> str:
    if TRUST_PROXY:
        forwarded = str(handler.headers.get("x-forwarded-for", "")).strip()
        if forwarded:
            return forwarded.split(",")[0].strip() or "unknown"
    return handler.client_address[0] if handler.client_address else "unknown"


# Handles is rate limited.
def is_rate_limited(ip: str) -> bool:
    if RATE_LIMIT_PER_MINUTE <= 0:
        return False

    now_minute = int(time.time() // 60)
    with _RATE_LOCK:
        state = _RATE_STATE.get(ip)
        if state is None or state.get("minute") != now_minute:
            _RATE_STATE[ip] = {"minute": now_minute, "count": 1}
            return False

        state["count"] = int(state.get("count", 0)) + 1
        if state["count"] > RATE_LIMIT_PER_MINUTE:
            return True
        return False


class RecommenderHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "HestiaAI/1.0"

    # Handles log message.
    def log_message(self, fmt: str, *args: Any) -> None:
        # Keep logs concise and structured for container logs.
        message = fmt % args
        print(f"[ai-server] {self.address_string()} - {message}")

    # Handles write json.
    def _write_json(self, status: int, payload: Dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(body)

    # Handles authorized.
    def _authorized(self) -> bool:
        if not SHARED_KEY:
            return True
        provided = self.headers.get("x-ai-recommender-key", "")
        return secrets.compare_digest(str(provided), SHARED_KEY)

    # Reads json body.
    def _read_json_body(self) -> Dict[str, Any]:
        raw_length = self.headers.get("Content-Length", "").strip()
        if not raw_length:
            raise ValueError("Missing Content-Length")

        try:
            length = int(raw_length)
        except ValueError as exc:
            raise ValueError("Invalid Content-Length") from exc

        if length < 0:
            raise ValueError("Invalid payload size")
        if length > MAX_BODY_BYTES:
            raise OverflowError("Payload too large")

        raw = self.rfile.read(length)
        if len(raw) != length:
            raise ValueError("Incomplete payload")

        try:
            data = json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError as exc:
            raise ValueError("Invalid JSON payload") from exc

        if not isinstance(data, dict):
            raise ValueError("Payload must be an object")
        return data

    # Handles do get.
    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/health":
            self._write_json(
                200,
                {
                    "ok": True,
                    "service": "ai_recommender",
                    "timestamp": int(time.time()),
                },
            )
            return

        self._write_json(404, {"ok": False, "error": "Not found"})

    # Handles do post.
    def do_POST(self) -> None:
        path = urlparse(self.path).path
        if path != "/v1/recommend":
            self._write_json(404, {"ok": False, "error": "Not found"})
            return

        ip = client_ip(self)
        if is_rate_limited(ip):
            self._write_json(429, {"ok": False, "error": "Rate limit exceeded"})
            return

        if not self._authorized():
            self._write_json(401, {"ok": False, "error": "Unauthorized"})
            return

        content_type = str(self.headers.get("Content-Type", "")).lower()
        if "application/json" not in content_type:
            self._write_json(415, {"ok": False, "error": "Content-Type must be application/json"})
            return

        try:
            payload = self._read_json_body()
        except OverflowError:
            self._write_json(413, {"ok": False, "error": "Payload too large"})
            return
        except ValueError as error:
            self._write_json(400, {"ok": False, "error": str(error)})
            return

        try:
            response = build_response(payload)
        except Exception:
            self._write_json(500, {"ok": False, "error": "Internal recommendation error"})
            return

        if not isinstance(response, dict):
            self._write_json(500, {"ok": False, "error": "Invalid response shape"})
            return

        self._write_json(200, response)

    # Handles do put.
    def do_PUT(self) -> None:
        self._write_json(405, {"ok": False, "error": "Method not allowed"})

    # Handles do delete.
    def do_DELETE(self) -> None:
        self._write_json(405, {"ok": False, "error": "Method not allowed"})

    # Handles do patch.
    def do_PATCH(self) -> None:
        self._write_json(405, {"ok": False, "error": "Method not allowed"})


# Handles main.
def main() -> None:
    httpd = ThreadingHTTPServer((HOST, PORT), RecommenderHandler)
    print(f"[ai-server] listening on http://{HOST}:{PORT}")
    httpd.serve_forever()


if __name__ == "__main__":
    main()
