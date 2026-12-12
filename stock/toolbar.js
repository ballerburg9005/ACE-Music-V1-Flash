(() => {
  "use strict";
  const get=id=>document.getElementById(id);
  const form=get("form");
  if(!form || get("ace-integrated")) return;
  const style=document.createElement("style");
  style.textContent=`
    #ace-integrated,#ace-sheet .remix-nav,#ace-tags{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    #ace-integrated button,#ace-sheet button,#ace-tags button{border-radius:7px;background:#1b2a31;color:#bcf4e5;
      border:1px solid #416660;padding:7px 10px;cursor:pointer;white-space:nowrap;height:auto;font-size:13px}
    #ace-integrated button:first-child,#ace-integrated button[aria-pressed=true]{background:#85e7cc;color:#102621;font-weight:700}
    #ace-integrated button:hover,#ace-sheet button:hover,#ace-tags button:hover{border-color:#85e7cc}
    #ace-tags{margin:4px 0}#ace-tags button{font-size:12px;padding:4px 7px}
    #ace-sheet{width:96vw;height:95dvh;max-width:1450px;max-height:96dvh;background:#10141b;
      color:#eff7ff;padding:0;border:1px solid #416660;border-radius:14px;overflow:hidden}
    #ace-sheet[open]{display:flex;flex-direction:column}
    #ace-sheet .remix-nav{padding:10px;background:#19232f}
    #ace-sheet::backdrop{background:#05090bd9}
    #ace-sheet iframe{border:0;width:100%;flex:1;min-height:0}
    #ace-sheet small{font-size:12px;color:#ccd6e3;flex:1;min-width:130px}
    #ace-integrated span{color:#85e7cc;font-size:12px}
  `;
  document.head.append(style);
  function button(node,text,action) {
    const b=document.createElement("button");
    b.type="button"; b.textContent=text; b.onclick=action; node.append(b); return b;
  }
  const bar=document.createElement("div");
  bar.id="ace-integrated";
  (document.querySelector("header.top")||form).prepend(bar);
  const dialog=document.createElement("dialog");
  dialog.id="ace-sheet";
  const nav=document.createElement("div");
  nav.className="remix-nav";
  const frame=document.createElement("iframe");
  frame.title="Remix tools";
  const note=document.createElement("small");
  dialog.append(nav,frame);
  document.body.append(dialog);
  let tools;
  const fields=form.elements;
  function inputs(){
    return Object.fromEntries(["caption","lyrics","bpm","steps","duration","seed"].map(k=>[k,fields.namedItem(k)?.value||""]));
  }
  const selected=()=>get("download")?.dataset.session || new URLSearchParams(location.search).get("session");
  function open(){
    if(!dialog.open) dialog.showModal();
    if(!frame.hasAttribute("src")){
      note.textContent="Opening remix tools…";
      frame.onload=()=>{
        tools=frame.contentWindow.remixBridge;
        if(!tools){note.textContent="Unable to open tools. Reload the page.";return;}
        tools.write(inputs());
        note.textContent="Compose text copied. Use Current song → A for the selected recording.";
      };
      frame.src="/remix/";
    }
  }
  button(bar,"Remix",open);
  const toggle=get("dancecore-switch");
  const dance=button(bar,"Dancecore",()=>{
    if(!toggle || toggle.disabled){
      const advanced=form.querySelector("details.advanced");
      if(advanced) advanced.open=true;
      toggle?.scrollIntoView({block:"center"});
      return;
    }
    toggle.click(); sync();
  });
  const steps=document.createElement("span");bar.append(steps);
  function sync(){
    const on=toggle?.getAttribute("aria-pressed")==="true";
    dance.textContent=on?"Dancecore ON":"Dancecore OFF";
    dance.setAttribute("aria-pressed",String(on));
    dance.title="Music repetition penalty 1.15. Switch off to restore the previous value.";
    steps.textContent="DiT · "+(fields.namedItem("steps")?.value||"—");
  }
  sync();setInterval(sync,500);
  const words=fields.namedItem("lyrics");
  if(words){
    const tags=document.createElement("div");
    tags.id="ace-tags";
    (words.closest("label")||words).after(tags);
    for(const part of ["Verse","Chorus","Hook","Build-Up","Drop","Bridge"]){
      button(tags,"["+part+"]",()=>{
        words.setRangeText((words.selectionStart?"\n\n":"")+"["+part+"]\n",words.selectionStart,words.selectionEnd,"end");
        words.dispatchEvent(new Event("input",{bubbles:true}));words.focus();
      });
    }
  }
  // A visible, editable prompt. Applying a preset never edits the lyrics.
  const panel=document.createElement("details");
  panel.id="ace-sound";
  panel.style.cssText="border:1px solid #416660;background:#192a30;border-radius:9px;padding:9px;margin:6px 0;color:#dceff0;font-size:13px";
  const title=document.createElement("summary");
  title.textContent="Dancecore · synth & bass presets";
  title.style.cssText="cursor:pointer;font-weight:bold;color:#85e7cc";
  const choices=document.createElement("div");
  choices.id="ace-patches";
  const hint=document.createElement("p");
  hint.textContent="Choose a lead sound to replace the description. Sets 130 BPM and 4/4. Enter lyrics first for diva vocals or leave blank for an instrumental. Edit the result before generating. Undo preset restores your description. Dancecore OFF only resets sampling.";
  const exactAvailable=!!document.querySelector('meta[name="ace-exact"]');
  const exact=document.createElement("input");
  exact.type="checkbox";
  exact.id="ace-lock";
  exact.disabled=!exactAvailable;
  const lockLabel=document.createElement("label");
  lockLabel.append(exact,exactAvailable?" Keep exact sound prompt through planning":" Stock planner may rewrite your sound prompt");
  const feedback=document.createElement("small");
  feedback.style.display="block";
  panel.append(title,hint,choices,lockLabel,feedback);
  const caption=fields.namedItem("caption");
  (caption.closest("label")||caption).after(panel);
  const prefix="[Keep sound] ";
  // The installed app submits new FormData(form), so preserve the visible text.
  form.addEventListener("formdata",event=>{
    if(!exactAvailable) return;
    let text=String(event.formData.get("caption")||"").trim();
    if(text.startsWith(prefix)) text=text.slice(prefix.length);
    event.formData.set("caption",(exact.checked?prefix:"")+text);
  });
  get("reuse-inputs")?.addEventListener("click",()=>queueMicrotask(()=>{
    if(exactAvailable){
      exact.checked=caption.value.startsWith(prefix);
      if(exact.checked) caption.value=caption.value.slice(prefix.length);
    }
  }));
  let original;
  const patches={
    "Supersaw anthem":"Huge bright detuned supersaw lead dominates the mix from the first beat. A ridiculously catchy two-bar minor-key melody in stacked octaves, doubled by a squeaky toy keyboard. Cheesy plastic saw chords and short screaming rave stabs explode behind the hook on each drop.",
    "Rubber donk":"A loud hollow pitched donk bass plays a syncopated two-note riff between the kicks. Metallic rubbery attack, short bouncing tail, exaggerated octave jumps. A shrill detuned saw fanfare copies the bass riff in the chorus.",
    "Rave siren":"A piercing pitch-bent laser synth slides into each downbeat. Short orchestral rave stabs answer a cartoonish four-note whistle hook. Huge layered saw chords swell underneath and burst into a high octave melody on the drop."
  };
  const rhythm="1990s Eurodance meets German Hands Up. 130 BPM, four-on-the-floor kick, punchy offbeat donk bass, deep sidechain pumping. Dry upfront mix. Every eight bars a rising synth and accelerating snare roll cut to silence, then the full hook slams back in.";
  const singers="Theatrical low spoken verses, crowd shouts, a soaring female diva chorus trading phrases with the lead. Final chorus lifts up a semitone.";
  const changed=["caption","bpm","timesignature"];
  function assign(key,value){
    const el=fields.namedItem(key);
    if(el){el.value=value;el.dispatchEvent(new Event("input",{bubbles:true}));}
  }
  for(const [name,lead] of Object.entries(patches)) button(choices,name,()=>{
    if(!original){
      original={fields:changed.map(k=>[k,fields.namedItem(k)?.value||""]),exact:exact.checked,
        enabled:toggle?.getAttribute("aria-pressed")==="true"};
    }
    if(toggle && !toggle.disabled && toggle.getAttribute("aria-pressed")!=="true") toggle.click();
    const vocal=words?.value.trim() && !/^\[instrumental\]$/i.test(words.value.trim());
    assign("caption",[lead,rhythm,vocal?singers:"Instrumental. The synth carries the entire chorus melody."].join(" "));
    assign("bpm","130");assign("timesignature","4");
    exact.checked=exactAvailable;
    undo.disabled=false;
    feedback.textContent=name+" applied. "+(vocal?"Vocal version.":"Instrumental version. Add lyrics and reapply for vocal cues.")+
      " For a cover, the reference score may constrain timing.";
  });
  const undo=button(choices,"Undo preset",()=>{
    if(!original) return;
    for(const [k,v] of original.fields) assign(k,v);
    exact.checked=original.exact;
    if(toggle && !toggle.disabled && original.enabled!==(toggle.getAttribute("aria-pressed")==="true")) toggle.click();
    original=null;undo.disabled=true;feedback.textContent="Previous prompt and timing restored.";
  });
  undo.disabled=true;
  dance.addEventListener("click",()=>{
    if(toggle?.getAttribute("aria-pressed")==="true"){
      panel.open=true;
      panel.scrollIntoView({block:"nearest"});
    }
  });
  for(const el of choices.children) el.style.cssText="border:1px solid #528780;border-radius:6px;padding:6px;margin:2px;background:#163137;color:#b9ffec;cursor:pointer;font-size:12px;height:auto";
  undo.style.color="#f7ca97";
  for(const key of ["A","B"]){
    button(nav,"Current song → "+key,async e=>{
      if(!tools) return;
      const id=selected();
      if(!id){note.textContent="Select a finished song in the Flash library first.";return;}
      e.target.disabled=true;
      note.textContent="Reading selected audio…";
      try {
        await tools.load(key,id,get("song-title")?.value||id);
        note.textContent="Loaded "+key+". Use the tape slider under A or jump to Shape the drops.";
      } catch(err){note.textContent=err.message;}
      finally{e.target.disabled=false;}
    });
  }
  button(nav,"Copy from Compose",()=>{
    if(tools && confirm("Replace the remix text and generation fields with the current Compose inputs?")){
      tools.write(inputs());note.textContent="Copied from Compose.";
    }
  });
  button(nav,"Send lyrics & notes back",()=>{
    if(!tools || !confirm("Replace the description and lyrics in Compose?")) return;
    for(const [k,value] of Object.entries(tools.read())){
      const el=fields.namedItem(k);
      el.value=value; el.dispatchEvent(new Event("input",{bubbles:true}));
    }
    dialog.close();
  });
  nav.append(note);
  button(nav,"Back to Flash ×",()=>dialog.close());
  dialog.addEventListener("close",()=>frame.contentDocument?.querySelectorAll("audio").forEach(a=>a.pause()));
})();
