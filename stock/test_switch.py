"""Run from the repo root with python -m unittest discover -s stock."""
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None


class StockTest(unittest.TestCase):
    def test_clean_launch(self):
        with tempfile.TemporaryDirectory() as temp:
            fake = Path(temp) / ".local/bin/acemusic"
            fake.parent.mkdir(parents=True)
            for folder in ("lm","dit","decoder"):
                (Path(temp)/"models"/folder).mkdir(parents=True)
            fake.write_text("""#!/bin/bash
set -eu
[[ -z ${CONDA_PREFIX:-} && -z ${PYTHONPATH:-} && -z ${OPENSSL_CONF:-} ]]
[[ $HOME == "$PWD" && $PYTHONFAULTHANDLER == 1 ]]
echo "$@"
""")
            fake.chmod(0o700)
            env = dict(os.environ, ACE_FLASH_DIR=temp, CONDA_PREFIX="other",
                       PYTHONPATH="other", OPENSSL_CONF="other")
            result = subprocess.check_output(["bash", ROOT/"launch.sh"],env=env,text=True)
            self.assertIn(f"serve --models {temp}/models --out {temp}/songs --precision bf16",result)

    @unittest.skipUnless(sync_playwright and shutil.which("chromium"),"Requires Chromium and Playwright")
    def test_bookmark(self):
        from acemusic.options import validate_sampling, SAMPLING_DEFAULTS
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            page = browser.new_page()
            page.set_default_timeout(3000)
            page.goto((ROOT/"bookmark.html").as_uri())
            url = page.locator("#bookmark").get_attribute("href")
            self.assertTrue(url.startswith("javascript:"))
            html = (ROOT.parent/"src/web/index.html").read_text().split('<form id="form"')[1].split("</form>")[0]
            page.route("**/*",lambda r:r.fulfill(content_type="text/html",body='<form id="form"'+html+'</form>'))
            page.goto("http://127.0.0.1:23765/")
            page.evaluate("url => location.href=url",url)
            page.wait_for_selector("#dancecore-switch")
            self.assertTrue(page.is_disabled("#dancecore-switch"))
            page.evaluate("""defaults=>{
              function fill(){
                for(const [stage,fields] of Object.entries(defaults))
                  for(const [name,value] of Object.entries(fields))
                    document.forms[0].elements['sampling.'+stage+'.'+name].value=value;
              }
              fill();
              document.getElementById('sampling-reset').onclick=fill;
            }""", SAMPLING_DEFAULTS)
            def values():
                return validate_sampling(page.evaluate("Object.fromEntries(new FormData(document.forms[0]))"))
            page.check("#dancecore-steps")
            self.assertEqual(page.input_value('[name="steps"]'),"30")
            page.uncheck("#dancecore-steps")
            self.assertEqual(page.input_value('[name="steps"]'),"15")
            page.click("#dancecore-switch")
            expected = validate_sampling({"sampling.music.penalty":"1.15"})
            self.assertEqual(values(), expected)
            page.click("#dancecore-switch")
            self.assertEqual(values(), SAMPLING_DEFAULTS)
            page.fill('[name="sampling.music.penalty"]',"1.175")
            page.click("#dancecore-switch")
            page.click("#dancecore-switch")
            self.assertEqual(values()["music"]["penalty"],1.175)
            page.click("#dancecore-switch")
            page.click("#sampling-reset")
            self.assertEqual(values(), SAMPLING_DEFAULTS)
            page.fill('[name="sampling.music.window"]',"0")
            self.assertTrue(page.is_disabled("#dancecore-switch"))
            browser.close()
