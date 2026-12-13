"""Integration of the real stock frontend with a local Flash API fixture."""
import io
import json
import shutil
import threading
import unittest
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from unified import HERE, HOST, Unified, enhance

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None

WEB = HERE.parent / "src/web"


class Flash(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        mime = "application/json"
        if path == "/api/info":
            from acemusic.options import SAMPLING_DEFAULTS
            body = json.dumps(dict(mode="live",readiness="ready",sampling_defaults=SAMPLING_DEFAULTS)).encode()
        elif path == "/examples.json":
            body=(HERE.parent/"acemusic/data/examples.json").read_bytes()
        elif path == "/locale.js":
            body=(WEB.parent/"desktop/launcher/locale.js").read_bytes()
            mime="text/javascript"
        elif path.endswith("/flac"):
            data = io.BytesIO()
            with wave.open(data,"wb") as wav:
                wav.setparams((1,2,48000,0,"NONE","NONE"))
                wav.writeframes(b"\0\0"*48000)
            mime,body = "audio/wav",data.getvalue()
        elif path.startswith("/api/"):
            body = b'{"workspaces":[{"id":"default","name":"Local"}],"playlists":[],"sessions":[],"more":false}'
        else:
            filename = {"/":"index.html","/abcjs.js":"vendor/abcjs-basic-min.js"}.get(path,path[1:])
            source = WEB/filename
            if not source.is_file() or WEB not in source.resolve().parents:
                return self.send_error(404)
            mime = {".js":"text/javascript",".css":"text/css",".jpg":"image/jpeg"}.get(source.suffix,"text/html")
            body=source.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class TestUnified(unittest.TestCase):
    def test_default(self):
        page = enhance((WEB/"index.html").read_bytes())
        self.assertIn(b'name="steps" type="number" min="1" max="100" step="1" value="30"',page)
        self.assertIn(b'/extras/toolbar.js',page)

    @unittest.skipUnless(sync_playwright and shutil.which("chromium"),"Requires Chromium and Playwright")
    def test_one_page(self):
        class Front(Unified):
            exact=True
        for handler in [Flash,Front]:
            server = ThreadingHTTPServer((HOST,0),handler)
            if handler is Flash:
                Front.flash_port=server.server_port
            self.addCleanup(server.server_close)
            self.addCleanup(server.shutdown)
            threading.Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            page = browser.new_page()
            page.set_default_timeout(5000)
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(f"http://{HOST}:{server.server_port}/")
            page.wait_for_selector("#dancecore-switch:enabled",state="attached")
            self.assertEqual(page.input_value('[name="steps"]'),"30")
            page.click("#ace-integrated button:nth-child(2)")
            self.assertEqual(page.input_value('[name="sampling.music.penalty"]'),"1.15")
            page.fill('[name="caption"]',"Hands Up")
            lyrics='[name="lyrics"]'
            preset=page.get_by_role("button",name="Supersaw anthem")
            preset.click()
            first=page.input_value(lyrics)
            self.assertIn("[Verse]",first)
            self.assertEqual(first.count("[Chorus]"),3)
            self.assertEqual(page.eval_on_selector("#form","el=>new FormData(el).get('lyrics')"),first)
            page.select_option("#ace-lyrics-mode","de")
            reroll=page.get_by_role("button",name="New lyrics",exact=True)
            reroll.click()
            self.assertIn("Wenn die ganze Straße",page.input_value(lyrics))
            page.get_by_role("button",name="Undo preset").click()
            self.assertEqual(page.input_value(lyrics),"")
            page.select_option("#ace-lyrics-mode","off")
            preset.click()
            self.assertEqual(page.input_value(lyrics),"")
            self.assertIn("Instrumental.",page.input_value('[name="caption"]'))
            page.get_by_role("button",name="Undo preset").click()
            page.select_option("#ace-lyrics-mode","en")
            page.click("#ace-tags button:nth-child(2)")
            page.get_by_role("button",name="Supersaw anthem").click()
            self.assertEqual(page.input_value('[name="bpm"]'),"130")
            self.assertIn("[Chorus]",page.input_value('[name="lyrics"]'))
            payload=page.eval_on_selector("#form","el=>Object.fromEntries(new FormData(el))")
            self.assertEqual(payload["steps"],"30")
            self.assertTrue(payload["caption"].startswith("[Keep sound] Huge bright detuned supersaw"))
            self.assertIn("female diva",payload["caption"])
            page.fill(lyrics,"[Chorus]\nMy own words")
            reroll.click()
            page.get_by_role("button",name="Undo preset").click()
            self.assertEqual(page.input_value(lyrics),"[Chorus]\nMy own words")
            self.assertEqual(page.input_value('[name="caption"]'),"Hands Up")
            page.eval_on_selector("#download","el=>el.dataset.session='a'.repeat(32)")
            page.click("#ace-integrated button:first-child")
            frame=page.frame_locator("#ace-sheet iframe")
            frame.locator("#caption").wait_for()
            self.assertEqual(frame.locator("#caption").input_value(),"Hands Up")
            self.assertIn("[Chorus]",frame.locator("#words").input_value())
            page.get_by_text("Current song → A",exact=True).click()
            frame.locator("#originalA").wait_for()
            frame.locator("#speed").fill("300")
            with page.expect_download() as out:
                frame.locator("#tapeSave").click()
            with wave.open(str(out.value.path()),"rb") as wav:
                self.assertEqual(wav.getnframes(),16000)
            page.get_by_text("Back to Flash ×").click()
            self.assertFalse(page.is_visible("#ace-sheet"))
            self.assertEqual(errors,[])
            browser.close()
