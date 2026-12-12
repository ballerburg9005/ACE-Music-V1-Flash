"""Optional local integration test. Needs Playwright and Chromium, no weights."""
import json
import io
import wave
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from shutil import which

import studio
from test_motif import DRAFT, HEADER

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None


class Fixture(BaseHTTPRequestHandler):
    def do_GET(self):
        body = self.rfile.read(int(self.headers.get('Content-Length', '0')))
        result = {}
        if self.path.endswith('/upload'):
            result = {'id': 'a'*32}
        elif self.path.endswith('/score'):
            result = {'abc': HEADER+'C2E2G4|' if 'a'*32 in self.path else DRAFT}
        elif '/events?' in self.path:
            result = {'events':[{'event':'metadata','metadata':{'duration':73}}]}
        elif self.path == '/api/sessions':
            self.server.jobs.append(json.loads(body))
            result = {'id':'b'*32,'status':'complete'}
        elif self.path == '/release_task':
            self.server.jobs.append(body)
            result = {'data':{'task_id':'example'}}
        elif self.path == '/query_result':
            result = {'data':[{'status':1,'result':'[{"file":"/v1/audio?path=example"}]'}]}
        elif self.path.endswith('/flac') or self.path.startswith('/v1/audio?'):
            result = b'fLaC'
        else:
            return self.send_error(404)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(result if isinstance(result,bytes) else json.dumps(result).encode())

    do_POST = do_GET


@unittest.skipUnless(sync_playwright and which('chromium'), 'Needs Playwright and Chromium')
class BrowserTest(unittest.TestCase):
    def test_workflow(self):
        for port in [23765, 8001, studio.PORT]:
            server = ThreadingHTTPServer((studio.HOST, port), studio.Handler if port == studio.PORT else Fixture)
            self.addCleanup(server.server_close)
            server.jobs = []
            if port == 23765:
                flash = server.jobs
            if port == 8001:
                classic = server.jobs
            threading.Thread(target=server.serve_forever, daemon=True).start()
            self.addCleanup(server.shutdown)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=which('chromium'))
            page = browser.new_page()
            page.set_default_timeout(6000)
            errors = []
            page.on('pageerror', lambda exc: errors.append(str(exc)))
            page.goto(f'http://127.0.0.1:{studio.PORT}')
            page.locator('input[type=file]').first.set_input_files(
                {'name':'test.wav','mimeType':'audio/wav','buffer':b'RIFF'})
            page.fill('#caption','German rap')
            page.fill('#words','[Verse]\nEins\n[Chorus]\nZwei')
            page.get_by_text('Repeat chorus',exact=True).click()
            self.assertEqual(page.input_value('#words').count('[Chorus]'),2)
            page.click('#go')
            page.wait_for_selector('article')
            self.assertFalse(flash[0]['music'])
            self.assertEqual(flash[1]['duration'],73)
            self.assertIn('C2z2 E2F2',flash[1]['score'])
            self.assertIn('[Verse]',flash[1]['lyrics'])
            self.assertEqual(flash[1]['steps'],30)
            page.locator('article').get_by_text('→ B').click()
            page.get_by_text('Loose remix',exact=True).click()
            page.click('#go')
            page.wait_for_selector('article:nth-child(2)')
            for field in [b'src_audio',b'reference_audio',b'0.35',b'0.05',b'[Chorus]']:
                self.assertIn(field,classic[0])
            page.select_option('#engine','style')
            page.click('#go')
            page.wait_for_selector('article:nth-child(3)')
            self.assertNotIn(b'src_audio',classic[1])
            self.assertIn(b'text2music',classic[1])
            data=io.BytesIO()
            with wave.open(data,"wb") as wav:
                wav.setparams((1,2,48000,0,'NONE','NONE'))
                wav.writeframes((b'\x00\x30'*1200+b'\x00\x00'*22800)*24)
            page.locator('input[type=file]').first.set_input_files(
                {'name':'kick.wav','mimeType':'audio/wav','buffer':data.getvalue()})
            page.click('#detect')
            page.get_by_text('Rough pulse',exact=False).wait_for()
            self.assertEqual(page.input_value('#bpm'),'120')
            page.fill('#first','4')
            page.fill('#rise','2')
            page.click('#preview')
            page.wait_for_selector('#audition audio')
            page.click('#bounce')
            page.wait_for_selector('article:nth-child(4)')
            self.assertTrue(page.locator('article a').first.get_attribute('download').endswith('.wav'))
            self.assertEqual(errors,[])
            browser.close()
