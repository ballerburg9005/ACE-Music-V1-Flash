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
  const transport=document.querySelector(".playbar .bar-buttons");
  if(transport){
    const tape=document.createElement("div");
    tape.id="ace-speed";
    tape.innerHTML='<label for="ace-tape">Tape</label><input id="ace-tape" type="range" min="100" max="300" step="1" value="100" aria-label="Tape speed">';
    const slider=tape.querySelector("input");
    const reset=button(tape,"100%",()=>{
      slider.value="100";
      slider.dispatchEvent(new Event("input",{bubbles:true}));
    });
    reset.title="Reset tape speed to 100%";
    tape.title="Live playback only. Pitch rises with speed. Click the percentage to reset.";
    slider.oninput=()=>{
      reset.textContent=slider.value+"%";
      slider.setAttribute("aria-valuetext",reset.textContent);
    };
    transport.append(tape);
    style.textContent+=`
      #ace-speed{display:flex;align-items:center;gap:6px;color:#85e7cc;font-size:12px;font-weight:600}
      #ace-speed label{display:inline;color:inherit;font:inherit;margin:0}
      #ace-speed input{width:clamp(82px,10vw,166px);height:24px;cursor:pointer;accent-color:#85e7cc;padding:0;margin:0}
      #ace-speed button{width:50px;height:26px;background:#173733;color:#b9ffec;border:1px solid #416660;font-size:12px;font-variant-numeric:tabular-nums;border-radius:6px}
      @media(max-width:1150px){.playbar .bar-buttons{gap:6px}#ace-speed input{width:80px}}
      @media(max-width:700px){#ace-speed label{display:none}#ace-speed input{width:65px}}
    `;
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
  hint.textContent="Original BANGER loads the exact original prompt and turns off Happy & silly. Check it again to add the playful bias. Presets replace the description. Sets 130 BPM and 4/4. An empty lyrics box gets an editable local template draft. Choose a language before applying. New lyrics rolls another draft. Your own words stay untouched. Edit the result before generating. Undo preset restores your description. Dancecore OFF only resets sampling.";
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
  const banger="Ridiculously overcooked 90s eurodance BANGER, 130 bpm, minor key with multiple creamy key modulations, plastic supersaw stacks, screaming rave stabs, massive crowd shout-outs, theatrical spoken lines, hyper-emotional female diva hook, naive bubblegum harmony, extreme ups and downs, fake cinematic breakdown into nuclear chorus explosion, absurd risers every 8 bars, violent sidechain pump, toy keyboard rave leads, melodramatic club opera energy, stadium-size stupid anthem drop, raw no reverb, clown-like leads and shouting, Snap September Crazy Frog Blümchen Trust Me Pandora 21st Century Digital Girl donk Optical Vibes Busted Crunk  Eastside Boyz, LAZERSYNTHS DONK DONK DONK";
  const joy="Giddy, mischievous bubblegum Eurodance. Bouncy staccato synth hops, goofy pitch scoops and a cheeky call-and-response riff. A minor-key tease springs into a sunny relative-major singalong with handclaps and a huge grinning crowd. ";
  const happy=document.createElement("input");
  happy.type="checkbox";
  happy.id="ace-happy";
  happy.checked=true;
  const happyLabel=document.createElement("label");
  happyLabel.append(happy," Happy & silly · add playful cues to the description");
  panel.insertBefore(happyLabel,choices);
  happy.onchange=()=>{
    const base=caption.value.startsWith(joy)?caption.value.slice(joy.length):caption.value;
    if(base.trim()) assign("caption",(happy.checked?joy:"")+base);
  };
  const patches={
    "Original BANGER":banger,
    "Supersaw anthem":"Huge bright detuned supersaw lead dominates the mix from the first beat. A ridiculously catchy two-bar minor-key melody in stacked octaves, doubled by a squeaky toy keyboard. Cheesy plastic saw chords and short screaming rave stabs explode behind the hook on each drop.",
    "Rubber donk":"A loud hollow pitched donk bass plays a syncopated two-note riff between the kicks. Metallic rubbery attack, short bouncing tail, exaggerated octave jumps. A shrill detuned saw fanfare copies the bass riff in the chorus.",
    "Rave siren":"A piercing pitch-bent laser synth slides into each downbeat. Short orchestral rave stabs answer a cartoonish four-note whistle hook. Huge layered saw chords swell underneath and burst into a high octave melody on the drop."
  };
  const rhythm="1990s Eurodance meets German Hands Up. 130 BPM, four-on-the-floor kick, punchy offbeat donk bass, deep sidechain pumping. Dry upfront mix. Change the groove every four bars. Strip to kick and donk, fire back with a second toy-brass melody. One-bar reverse sweeps, snare rolls doubling twice, a fake drop, half a beat of silence. Switch to breakbeats, then bring both hooks together over pounding straight kicks.";
  const singers="A cheeky male MC rattles off double-time nonsense over bare drums. Crowd shouts cut him off. A soaring female diva chorus trades phrases with the lead. Final chorus lifts up a semitone.";
  const changed=["caption","bpm","timesignature","duration"];
  function assign(key,value){
    const el=fields.namedItem(key);
    if(el){el.value=value;el.dispatchEvent(new Event("input",{bubbles:true}));}
  }
  const language=document.createElement("select");
  language.id="ace-lyrics-mode";
  language.setAttribute("aria-label","Dancecore lyrics");
  for(const [key,label] of [["en","Auto lyrics · English"],["de","Auto lyrics · Deutsch"],["off","Instrumental when empty"]]){
    language.add(new Option(label,key));
  }
  panel.insertBefore(language,choices);
  const length=document.createElement("select");
  length.id="ace-length";
  length.setAttribute("aria-label","Dancecore target length");
  for(const [seconds,label] of [["420","7 min · 3:30 at 2×"],["360","6 min · 3:00 at 2×"],["480","8 min · 4:00 at 2×"],["","Auto"],["custom","Custom · see Advanced"]]){
    length.add(new Option(label,seconds));
  }
  const target=fields.namedItem("duration");
  const syncLength=()=>{length.value=["360","420","480",""].includes(target.value)?target.value:"custom";};
  let explicitLength=!!target.value;
  if(explicitLength) syncLength();
  target.addEventListener("input",()=>{explicitLength=true;syncLength();});
  length.onchange=()=>{
    if(length.value==="custom"){
      target.closest("details").open=true;
      target.focus();
      return;
    }
    assign("duration",length.value);
    if(words.value===draft && !draftLayout) feedback.textContent="Length updated. New lyrics creates a fresh draft for this length.";
  };
  panel.insertBefore(length,choices);
  const bank={
    en:{
      rap:[
        "Tickety tack, little man in the back\nGot a cake on a plate and a train on the track\nWho brought the spoon? Who brought the moon?\nWho put a trampoline in the room?",
        "Zip it, flip it, tip it in the punch\nHalf past midnight, time for lunch\nLeft foot, right foot, both in the air\nBack it up, back it up, who put that there?"
      ],
      calls:["Too much?\nMore!","One slice?\nThe whole thing!","Go! Go! Go!\nWait!"],
      verses:[
        "Last bus gone, my shoes are cheap\nThe whole damn town is fast asleep\nI hit the bell on number nine\nYou bring the speakers, I'll bring mine",
        "Somebody call the lost and found\nI lost my head inside that sound\nA little red light begins to blink\nThe kitchen sink is full of pink",
        "The floor goes up, the rent comes down\nWe got the loudest flat in town\nThe man upstairs is banging back\nWe put his hammer on the track",
        "Two paper cups, a plastic crown\nYou spin the ceiling upside down\nThe disco ball is running hot\nGive me everything you've got"
      ],
      hooks:[
        "Ring ring, baby, let me in\nTurn the whole world round again",
        "Boom boom, heartbeat on the wall\nOne more kiss and down we fall",
        "Hey hey, satellite\nTake my heart for a ride tonight",
        "La la louder, shake the floor\nLove me like a dinosaur"
      ],
      builds:["One more floor, one more floor\nEverybody through the door!","Higher, higher, let it fly\nThree, two, one, goodbye!"],
      bridge:"When the lights go out\nI can hear you sing"
    },
    de:{
      rap:[
        "Ratter di ratter, die Torte macht Krach\nDer Bäcker fährt rückwärts aufs Garagendach\nWer hat die Sahne, wer hat den Sekt?\nWer hat die Oma im Kuchen versteckt?",
        "Zicke zacke Zucker, die Kirsche fliegt weg\nErst in die Kurve, dann quer übers Eck\nLinks rum, rechts rum, alle im Kreis\nRückwärts, vorwärts, wer will noch Eis?"
      ],
      calls:["Zu viel?\nMehr!","Ein Stück?\nDie ganze Torte!","Los! Los! Los!\nHalt!"],
      verses:[
        "Der letzte Bus ist längst schon weg\nMein linker Schuh liegt noch im Dreck\nIch klingel Sturm im vierten Stock\nDer ganze Block hat wieder Bock",
        "Der Nachbar hämmert an die Wand\nMit einer Pfanne in der Hand\nIch nehm das auf, ich bau das ein\nSo muss ein guter Rückschlag sein",
        "Die Oma ruft den Hauswart an\nDer kommt im Trainingsanzug an\nEr stellt die Leiter in den Flur\nUnd tanzt darauf bis sieben Uhr",
        "Der Kühlschrank hüpft im Viervierteltakt\nDer Dackel hat den Koffer gepackt\nDie ganze Küche hebt gleich ab\nIch geb dir alles, was ich hab"
      ],
      hooks:[
        "Balla balla, wunderbar\nPlötzlich ist der Sommer da",
        "Klingeling, ich steh vor dir\nDer ganze Block tanzt heut mit mir",
        "Herz aus Plastik, voll auf Strom\nFlieg mit mir zum Mond, zum Mond",
        "Hoch die Tassen, tief der Bass\nLiebe macht die Fenster nass"
      ],
      builds:["Immer höher, immer weiter\nAlle rauf auf meine Leiter!","Noch ein Stockwerk, dann ist Schluss\nDrei, zwei, eins, ein Kuss!"],
      bridge:"Wenn die ganze Straße schweigt\nUnd der erste Vogel singt"
    }
  };
  let draft=null, lastHook="", draftLayout="";
  function writeDraft(){
    const b=bank[language.value];
    const current=words.value;
    if(!b || (current!==draft && current.replace(/\[(Verse|Chorus|Hook|Build-Up|Drop|Bridge)\]/gi,"").trim())) return false;
    if(current!==draft) draftLayout=current.trim();
    const pick=list=>list[Math.floor(Math.random()*list.length)];
    const hook=pick(b.hooks.filter(h=>h!==lastHook));
    lastHook=hook;
    const pool=b.verses.slice();
    const second=pick(b.hooks.filter(h=>h!==hook));
    let rap=0, call=0;
    const longMix="Hook Verse Rap Build-Up Chorus Drop Break Verse Hook Rap Build-Up Drop Chorus Breakdown Bridge Build-Up Hook Drop Verse Rap Break Build-Up Chorus Drop Hook Chorus Outro";
    const duration=Math.min(Number(target.value || (!explicitLength && get("reference-clear")?.hidden ? 420 : 0))||Infinity, Number(fields.namedItem("max_duration").value)||Infinity);
    const layout=draftLayout.match(/\[[^\]]+\]/g) || (duration<30?"Chorus Drop":duration<75?"Verse Build-Up Chorus Drop":duration>=300 && isFinite(duration)?longMix:
      "Verse Build-Up Chorus Drop Verse Build-Up Chorus Drop Bridge Chorus").split(" ").map(x=>"["+x+"]");
    draft=layout.map(tag=>{
      let line="";
      switch(tag.toLowerCase()){
        case "[verse]":
          if(!pool.length) pool.push(...b.verses);
          line=pool.splice(Math.floor(Math.random()*pool.length),1)[0];break;
        case "[chorus]":line=hook+"\n"+hook;break;
        case "[rap]":line=b.rap[rap++%b.rap.length];break;
        case "[break]":line=b.calls[call++%b.calls.length];break;
        case "[hook]":line=layout.length>15?second:hook;break;
        case "[outro]":line=hook.split("\n")[0];break;
        case "[build-up]":line=pick(b.builds);break;
        case "[bridge]":line=b.bridge;break;
      }
      return tag+(line?"\n"+line:"");
    }).join("\n\n");
    assign("lyrics",draft);
    return true;
  }
  const instrumental="Instrumental. The synth carries the entire chorus melody.";
  function syncVoice(){
    if(!original) return;
    const vocal=words.value.replace(/\[[^\]]+\]/g,"").trim();
    const old=vocal?instrumental:singers;
    if(caption.value.endsWith(old)) assign("caption",caption.value.slice(0,-old.length)+(vocal?singers:instrumental));
  }
  words.addEventListener("input",syncVoice);
  language.addEventListener("change",()=>{
    if(words.value!==draft && words.value.trim()) return;
    if(language.value==="off"){
      if(words.value===draft) assign("lyrics",draftLayout);
    }else if(original || words.value===draft) writeDraft();
    feedback.textContent=words.value.trim()?"Check your draft below.":"Lyrics left blank.";
  });
  button(choices,"New lyrics",()=>{
    feedback.textContent=writeDraft()?"New editable draft. Repeated choruses share the same hook.":
      "Select an auto language and clear existing lyrics first. Your text was kept.";
  });
  for(const [name,lead] of Object.entries(patches)) button(choices,name,()=>{
    if(!original){
      original={explicitLength,happy:happy.checked,lyrics:words.value,fields:changed.map(k=>[k,fields.namedItem(k)?.value||""]),exact:exact.checked,
        enabled:toggle?.getAttribute("aria-pressed")==="true"};
    }
    if(toggle && !toggle.disabled && toggle.getAttribute("aria-pressed")!=="true") toggle.click();
    if(!explicitLength && !target.value && get("reference-clear")?.hidden) assign("duration","420");
    if(!words.value.trim() || (words.value!==draft && !words.value.replace(/\[[^\]]+\]/g,"").trim())) writeDraft();
    const vocal=words.value.replace(/\[[^\]]+\]/g,"").trim();
    if(lead===banger) happy.checked=false;
    assign("caption",lead===banger?banger:(happy.checked?joy:"")+[lead,rhythm,vocal?singers:instrumental].join(" "));
    assign("bpm","130");assign("timesignature","4");
    exact.checked=exactAvailable;
    syncLength();
    undo.disabled=false;
    feedback.textContent=name+" applied. "+(vocal?"Vocal version.":"Instrumental version. Add lyrics and reapply for vocal cues.")+
      " For a cover, the reference score may constrain timing.";
    const cap=Number(fields.namedItem("max_duration").value);
    if(cap && cap<Number(target.value)) feedback.textContent+=" Maximum duration caps this take at "+cap+" seconds.";
  });
  const undo=button(choices,"Undo preset",()=>{
    if(!original) return;
    if(words.value===draft) assign("lyrics",original.lyrics);
    for(const [k,v] of original.fields) assign(k,v);
    explicitLength=original.explicitLength;
    if(!explicitLength) length.value="420";
    happy.checked=original.happy;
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
