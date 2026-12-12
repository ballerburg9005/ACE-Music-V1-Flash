"""Loopback-only companion for the stock Flash and ACE-Step 1.5 services."""
import http.client
import json
import re
import shutil
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from motif import transform

HOST = "127.0.0.1"
PORT = 23880
ROOT = Path(__file__).resolve().parent
ROUTES = {
    "GET": r"/flash/api/sessions(?:/[a-f0-9]{32}(?:/flac|/events)?)?|/ace/v1/audio",
    "POST": r"/flash/api/(?:sessions(?:/[a-f0-9]{32}/(?:score|stop))?|library/upload)|/ace/(?:release_task|query_result)",
}


class Handler(BaseHTTPRequestHandler):
    flash_port = 23765
    frame_ancestors = "'none'"

    def reply(self, status, content, kind="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; media-src 'self' blob:; frame-ancestors " + self.frame_ancestors)
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        origin = f"http://{HOST}:{self.server.server_port}"
        if self.headers.get("Host") != origin[7:] or self.headers.get("Origin", origin) != origin:
            return self.send_error(403)
        path = urlsplit(self.path).path
        if self.command == "GET" and path in ("/", "/app.js", "/style.css", "/build.js"):
            name = path[1:] or "index.html"
            kind = {"html": "text/html", "js": "text/javascript", "css": "text/css"}[name.split(".")[-1]]
            return self.reply(200, (ROOT / name).read_bytes(), kind + "; charset=utf-8")
        if self.headers.get("X-Remix") != "1":
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 <= size <= 610_000_000:
                return self.send_error(413)
            if self.command == "POST" and path == "/motif":
                if size > 1_000_000:
                    return self.send_error(413)
                return self.reply(200, json.dumps(transform(json.loads(self.rfile.read(size)))).encode())
            if not re.fullmatch(ROUTES[self.command], path):
                return self.send_error(404)
            service, endpoint = self.path[1:].split("/", 1)
            port = self.flash_port if service == "flash" else 8001
            headers = {k: self.headers[k] for k in ("Content-Type", "X-Filename", "X-Workspace") if k in self.headers}
            conn = http.client.HTTPConnection(HOST, port, timeout=900)
            try:
                conn.putrequest(self.command, "/" + endpoint)
                for k, v in headers.items():
                    conn.putheader(k, v)
                conn.putheader("Content-Length", str(size))
                conn.endheaders()
                while size:
                    piece = self.rfile.read(min(size, 262144))
                    if not piece:
                        return
                    conn.send(piece)
                    size -= len(piece)
                res = conn.getresponse()
                self.send_response(res.status)
                self.send_header("Content-Type", res.getheader("Content-Type", "application/json"))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                shutil.copyfileobj(res, self.wfile)
            finally:
                conn.close()
        except ConnectionRefusedError:
            self.reply(502, json.dumps({"error": f"Start the {service} service on {port} first."}).encode())
        except (ValueError, TypeError, KeyError, OSError, http.client.HTTPException) as exc:
            self.reply(400, json.dumps({"error": str(exc)}).encode())

    do_POST = do_GET


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"Remix • http://{HOST}:{PORT}", flush=True)
    server.serve_forever()
