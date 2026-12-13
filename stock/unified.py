"""One loopback address for the installed ACE Music page and the remix tools."""
import hashlib
import http.client
import os
import re
import signal
import socket
import subprocess
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "remix"))
from studio import Handler, HOST

PORT = 23765


def matching_worker(runtime):
    """Only use a ready managed runtime matching the fork's upstream worker."""
    compatible = []
    for marker in runtime.glob("*/ready"):
        env = marker.parent / "venv"
        python = env / "bin/python"
        if not python.is_file() or marker.read_text() != marker.parent.name:
            continue
        for stage in env.glob("lib/python*/site-packages/acemusic/lm/stages.py"):
            if hashlib.sha256(stage.read_bytes()).hexdigest() == (
                "f30331a242bc18c3c17e5894d2ebd23ad2b29bfdc1e0df16257ec76b177fd32a"
            ):
                compatible.append(python)
    return compatible[0] if len(compatible)==1 else None


def enhance(page, exact=False):
    # Edit the response only. Neither the executable nor model files are rewritten.
    page, count = re.subn(
        rb'(<input\b(?=[^>]*\bname="steps")[^>]*?\bvalue=")15(")',
        lambda m: m[1] + b"30" + m[2], page, count=1,
    )
    if not count and b'name="steps"' not in page:
        print("Unknown page layout. Check DiT steps manually.", flush=True)
    if exact:
        page = page.replace(b"<head>", b'<head><meta name="ace-exact" content="yes">', 1)
    return page.replace(b"</body>", b'<script src="/extras/dancecore.js"></script>'
                        b'<script src="/extras/trance.js"></script>'
                        b'<script src="/extras/toolbar.js"></script></body>', 1)


class Unified(Handler):
    exact = False
    frame_ancestors = "'self'"

    def log_message(self, fmt, *args):
        if len(args) < 2 or not str(args[1]).startswith("2"):
            super().log_message(fmt, *args)

    def do_GET(self):
        origin = f"http://{HOST}:{self.server.server_port}"
        if self.headers.get("Host") != origin[7:] or self.headers.get("Origin", origin) != origin:
            return self.send_error(403)
        if not self.path.startswith("/") or self.headers.get("Transfer-Encoding"):
            return self.send_error(400)
        path = urlsplit(self.path).path
        if path.startswith("/remix/"):
            self.path = self.path[len("/remix"):]
            return super().do_GET()
        if path.startswith(("/flash/", "/ace/")) or path == "/motif":
            return super().do_GET()
        if path in ("/app.js", "/player.js", "/worklet.js"):
            return self.reply(200, (HERE.parent / "src/web" / path[1:]).read_bytes(),
                              "text/javascript; charset=utf-8")
        scripts = {"/extras/trance.js":"trance.js", "/extras/dancecore.js":"dancecore.user.js", "/extras/toolbar.js":"toolbar.js"}
        if path in scripts:
            return self.reply(200, (HERE / scripts[path]).read_bytes(), "text/javascript; charset=utf-8")
        conn = http.client.HTTPConnection(HOST, self.flash_port, timeout=900)
        started = False
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 <= size <= 320_000_000:
                return self.send_error(413)
            conn.putrequest(self.command, self.path)
            for key in ("Content-Type", "X-Filename", "X-Workspace", "Range", "Accept"):
                if key in self.headers:
                    conn.putheader(key, self.headers[key])
            conn.putheader("Content-Length", str(size))
            conn.endheaders()
            while size:
                part = self.rfile.read(min(262144, size))
                if not part:
                    return
                conn.send(part)
                size -= len(part)
            response = conn.getresponse()
            html = path in ("/","/index.html") and response.status == 200
            content = enhance(response.read(), self.exact) if html else None
            self.send_response(response.status)
            started = True
            for name, value in response.getheaders():
                if name.lower() not in ("connection","transfer-encoding","content-length","cache-control","server","date"):
                    self.send_header(name, value)
            length = len(content) if html else response.getheader("Content-Length")
            if length is not None:
                self.send_header("Content-Length", str(length))
            self.send_header("Cache-Control","no-store")
            self.send_header("X-Frame-Options","SAMEORIGIN")
            self.end_headers()
            if html:
                self.wfile.write(content)
            else:
                while chunk := response.read1(65536):
                    self.wfile.write(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except (http.client.HTTPException, OSError, ValueError):
            if not started:
                if path == "/":
                    self.reply(503, b'<meta http-equiv="refresh" content="2">Starting ACE Music...', "text/html")
                else:
                    self.reply(503, b'{"error":"Waiting for ACE Music"}')
        finally:
            conn.close()

    do_POST = do_GET


def main(args):
    if any(arg=="--port" or arg.startswith("--port=") for arg in args):
        raise SystemExit("The integrated launcher assigns the service port automatically.")
    try:
        server = ThreadingHTTPServer((HOST, PORT), Unified)
    except OSError as exc:
        raise SystemExit(f"Cannot open {PORT}. Stop the previous Flash server first. {exc}") from exc
    with server:
        server.timeout = 0.4
        with socket.socket() as sock:
            sock.bind((HOST, 0))
            Unified.flash_port = sock.getsockname()[1]
        # Keep the terminal and child lifecycle together. Only this child owns the GPU.
        runtime = Path(os.environ.get("XDG_DATA_HOME", Path.home()/".local/share"))/"acemusic/runtime"
        worker = matching_worker(runtime)
        wrapper = HERE/"lm.sh"
        if worker and os.access(wrapper,os.X_OK) and not any(
            arg.startswith(("--ar-python","--commands")) for arg in args
        ) and not os.getenv("ACE_STOCK_LM"):
            os.environ["ACE_REMIX_PYTHON"] = str(worker)
            args = [*args, "--ar-python", str(wrapper)]
            Unified.exact = True
        print("Exact caption available" if Unified.exact else "Stock planner • prompt presets available", flush=True)
        child = subprocess.Popen([*args, "--port", str(Unified.flash_port)], start_new_session=True)
        def stop(*_):
            raise KeyboardInterrupt
        signal.signal(signal.SIGTERM, stop)
        print(f"Open http://{HOST}:{PORT}/ • Flash + Remix • 30 DiT steps", flush=True)
        print(f"Port {Unified.flash_port} is internal. Use {PORT} in your browser.", flush=True)
        try:
            while child.poll() is None:
                server.handle_request()
        except KeyboardInterrupt:
            pass
        finally:
            signal.signal(signal.SIGINT, signal.SIG_IGN)
            signal.signal(signal.SIGTERM, signal.SIG_IGN)
            if child.poll() is None:
                child.send_signal(signal.SIGINT)
                try:
                    child.wait(timeout=20)
                except subprocess.TimeoutExpired:
                    os.killpg(child.pid, signal.SIGKILL)
                    child.wait()
        return child.returncode


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
