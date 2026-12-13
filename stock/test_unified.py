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
                import math, struct
                wav.writeframes(b"".join(struct.pack("<h",int(8000*math.sin(2*math.pi*440*i/48000))) for i in range(48000)))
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
            page.set_viewport_size({"width":1080,"height":1920})
            page.wait_for_selector("#dancecore-switch:enabled",state="attached")
            compose,library,current=[page.locator(selector).bounding_box() for selector in (".compose",".history",".stage")]
            self.assertAlmostEqual(compose["y"],library["y"],delta=1)
            self.assertGreater(library["x"],compose["x"])
            self.assertGreater(current["y"],library["y"])
            self.assertEqual(page.input_value('[name="steps"]'),"30")
            self.assertEqual(page.input_value("#ace-buffer"),"90")
            speed=page.locator(".playbar #ace-tape")
            speed.fill("300")
            # Render the actual worklet across a chunk boundary, without a sound card.
            result=page.evaluate("""async () => {
              const ctx=new OfflineAudioContext(2,24000,48000);
              await ctx.audioWorklet.addModule("/worklet.js");
              const node=new AudioWorkletNode(ctx,"ace-stream-player",{outputChannelCount:[2]});
              node.connect(ctx.destination);
              for(const start of [0,24000]){
                const samples=new Float32Array(48000);
                for(let i=0;i<24000;i++) samples[2*i]=Math.sin(2*Math.PI*440*i/48000);
                node.port.postMessage({kind:"chunk",samples,start,end:start+24000});
              }
              node.port.postMessage({kind:"speed",value:+document.getElementById("ace-tape").value/100});
              node.port.postMessage({kind:"end"});
              node.port.postMessage({kind:"play",value:true});
              await new Promise(r=>setTimeout(r,100));
              const rendered=await ctx.startRendering();
              const left=rendered.getChannelData(0);
              let crossings=0;
              for(let i=1;i<16000;i++) if(left[i-1]<=0 && left[i]>0) crossings++;
              return [crossings,left.slice(16000).every(v=>v===0),rendered.getChannelData(1).every(v=>v===0)];
            }""")
            self.assertAlmostEqual(result[0],440,delta=1)
            self.assertEqual(result[1:],[True,True])
            page.get_by_role("button",name="300%",exact=True).click()
            self.assertEqual(speed.input_value(),"100")
            page.click("#ace-integrated button:nth-child(2)")
            self.assertEqual(page.input_value('[name="sampling.music.penalty"]'),"1.15")
            aligned=page.eval_on_selector_all('#ace-sound label input[type="checkbox"]',"""boxes=>boxes.map(box=>{
              const range=document.createRange();
              range.selectNodeContents(box.parentNode.lastChild);
              const text=range.getClientRects()[0], b=box.getBoundingClientRect();
              return text.left>=b.right && Math.abs(text.top-b.top)<6;
            })""")
            self.assertEqual(aligned,[True]*5)
            page.fill('[name="caption"]',"Hands Up")
            lyrics='[name="lyrics"]'
            preset=page.get_by_role("button",name="Supersaw anthem")
            preset.click()
            self.assertIn("Supersaw anthem · 1/3",page.inner_text("#ace-current-sound"))
            self.assertEqual(page.inner_text('#ace-patches button[aria-pressed=true]'),"Supersaw anthem")
            first=page.input_value(lyrics)
            self.assertIn("[Verse]",first)
            self.assertEqual(page.input_value('[name="duration"]'),"330")
            self.assertEqual(first.count("[Chorus]"),4)
            self.assertIn("[Rap]",first)
            self.assertNotIn("[Breakdown]",first)
            self.assertNotIn("[Break]",first)
            self.assertIn("[Chant]",first)
            page.get_by_role("button",name="Juno + 303").click()
            self.assertEqual(page.inner_text('#ace-patches button[aria-pressed=true]'),"Juno + 303")
            acid=page.input_value('[name="caption"]')
            for cue in ("Juno-106","TB-303","steady kick","rave lead"):
                self.assertIn(cue,acid)
            self.assertNotIn("silence",acid)
            self.assertEqual(page.locator("#ace-score").count(),0)
            request="""el=>{const v=Object.fromEntries(new FormData(el));window.prepareDanceText(v);return v}"""
            before=page.eval_on_selector("#form",request)
            self.assertNotIn("score",before)
            page.check("#ace-ghost")
            job=page.eval_on_selector("#form",request)
            self.assertIn("melodic bassline",job["caption"])
            self.assertNotIn("steady kick",job["caption"])
            self.assertNotIn("score",job)
            page.uncheck("#ace-ghost")
            page.eval_on_selector("#download","el=>el.dataset.session='a'.repeat(32)")
            page.get_by_text("FL Studio · extra parts from a finished song",exact=True).click()
            page.check("#ace-low")
            page.get_by_role("button",name="Build extras from current song").click()
            page.locator("#ace-stem a").first.wait_for(timeout=10000)
            self.assertEqual(page.locator("#ace-stem a").count(),2)
            self.assertEqual(page.eval_on_selector("#form",request),before)
            page.get_by_role("button",name="Clear extras").click()
            self.assertEqual(page.locator("#ace-stem a").count(),0)
            self.assertEqual(page.eval_on_selector("#form",request),before)
            page.get_by_role("button",name="Peak time",exact=True).click()
            self.assertTrue(page.input_value('[name="caption"]').startswith("Peak-time"))
            self.assertNotEqual(page.input_value(lyrics),first)
            page.check("#ace-pin")
            pinned=page.input_value(lyrics)
            preset.click()
            self.assertEqual(page.input_value(lyrics),pinned)
            page.uncheck("#ace-pin")
            self.assertLess(len(first)+len(page.input_value('[name="caption"]')),4050)
            page.select_option("#ace-length","480")
            self.assertEqual(page.input_value('[name="duration"]'),"480")
            first=page.input_value(lyrics)
            self.assertEqual(page.eval_on_selector("#form","el=>new FormData(el).get('lyrics')"),first)
            page.select_option("#ace-lyrics-mode","de")
            reroll=page.get_by_role("button",name="New lyrics",exact=True)
            reroll.click()
            hooks=set()
            for _ in range(7):
                text=page.input_value(lyrics)
                hooks.add(text.split("[Chorus]\n")[1].split("\n\n")[0])
                self.assertLess(len(text)+len(page.input_value('[name="caption"]')),4050)
                reroll.click()
            self.assertEqual(len(hooks),7)
            page.get_by_role("button",name="Undo preset").click()
            self.assertEqual(page.input_value(lyrics),"")
            self.assertEqual(page.input_value('[name="duration"]'),"")
            page.select_option("#ace-lyrics-mode","off")
            preset.click()
            self.assertEqual(page.input_value(lyrics),"")
            self.assertIn("Instrumental.",page.input_value('[name="caption"]'))
            page.get_by_role("button",name="Undo preset").click()
            page.select_option("#ace-lyrics-mode","en")
            page.get_by_role("button",name="Original BANGER").click()
            raw=page.input_value('[name="caption"]')
            self.assertTrue(raw.startswith("Ridiculously overcooked"))
            self.assertIn("Crunk  Eastside Boyz, LAZERSYNTHS DONK DONK DONK",raw)
            page.check("#ace-happy")
            self.assertTrue(page.input_value('[name="caption"]').endswith(raw))
            page.uncheck("#ace-happy")
            self.assertEqual(page.input_value('[name="caption"]'),raw)
            page.get_by_role("button",name="Undo preset").click()
            page.click("#ace-tags button:nth-child(2)")
            page.get_by_role("button",name="Supersaw anthem").click()
            self.assertEqual(page.input_value('[name="bpm"]'),"130")
            self.assertIn("[Chorus]",page.input_value('[name="lyrics"]'))
            payload=page.eval_on_selector("#form","el=>Object.fromEntries(new FormData(el))")
            self.assertEqual(payload["steps"],"30")
            self.assertTrue(payload["caption"].startswith("[Keep sound] Sweaty, euphoric"))
            self.assertIn("low alto",payload["caption"])
            self.assertIn("JP-8000",payload["caption"])
            self.assertIn("gravelly male MC",payload["caption"])
            preset.click()
            self.assertNotEqual(page.input_value('[name="caption"]'),payload["caption"].removeprefix("[Keep sound] "))
            request="""el=>{const v=Object.fromEntries(new FormData(el));
              try{window.prepareDanceText(v);return v}catch(e){return {error:e.message}}}"""
            # The generated preset can shrink before a single custom lyric changes.
            available=4096-len(page.input_value('[name="caption"]'))
            custom="ü"*(available+80)
            page.fill(lyrics,custom)
            job=page.eval_on_selector("#form",request)
            self.assertEqual(job["lyrics"],custom)
            self.assertLessEqual(len(job["caption"])+len(job["lyrics"]),4096)
            self.assertIn("Auto-fit",page.inner_text("#ace-budget"))
            page.fill('[name="caption"]',"Custom")
            self.assertIn("Edited from",page.inner_text("#ace-current-sound"))
            page.fill(lyrics,"🔥"*4000)
            self.assertNotIn("error",page.eval_on_selector("#form",request))
            oversized="ä"*4100
            page.fill(lyrics,oversized)
            self.assertIn("exceed",page.eval_on_selector("#form",request)["error"])
            self.assertEqual(page.input_value(lyrics),oversized)
            repeated="[Chorus]\nOne\nTwo\nOne\nTwo\n\n"*200
            page.eval_on_selector(lyrics,"(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}",repeated)
            page.get_by_role("button",name="Fit text",exact=True).click()
            self.assertLess(len(page.input_value(lyrics)),len(repeated))
            page.get_by_role("button",name="Undo fit",exact=True).click()
            self.assertEqual(page.input_value(lyrics),repeated)
            page.fill(lyrics,"[Chorus]\nMy own words")
            reroll.click()
            page.get_by_role("button",name="Undo preset").click()
            self.assertEqual(page.input_value(lyrics),"[Chorus]\nMy own words")
            self.assertEqual(page.input_value('[name="caption"]'),"Hands Up")
            page.eval_on_selector("#download","el=>el.dataset.session='a'.repeat(32)")
            page.click("#ace-integrated button:first-child")
            frame=page.frame_locator("#ace-sheet iframe")
            frame.locator("#caption").wait_for()
            frame.get_by_role("button",name="Continuous drive").click()
            self.assertTrue(frame.locator("#drive").is_checked())
            self.assertTrue(frame.locator("#gap").is_disabled())
            self.assertEqual(frame.locator("#gap").input_value(),"0")
            frame.get_by_role("button",name="Peak drive").click()
            self.assertEqual(frame.locator("#reinforce").input_value(),"55")
            self.assertEqual(frame.locator("#acidRoot").input_value(),"")
            frame.locator("#acidRoot").select_option("9")
            frame.get_by_role("button",name="Switchback").click()
            self.assertFalse(frame.locator("#drive").is_checked())
            self.assertTrue(frame.locator("#gap").is_enabled())
            self.assertTrue(frame.locator("#flip").is_checked())
            self.assertTrue(frame.locator("#drops").input_value().startswith("8, 16, 20, 24"))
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
