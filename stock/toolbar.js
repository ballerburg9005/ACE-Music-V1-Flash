(() => {
  "use strict";
  const get=id=>document.getElementById(id);
  const form=get("form");
  if(!form || get("ace-integrated")) return;
  const style=document.createElement("style");
  style.textContent=`
    @media (orientation:portrait) and (min-width:800px){
      body:not(.song-full) .shell{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;overflow:auto}
      body:not(.song-full) .shell .compose{grid-area:1/1/2/2;max-height:82dvh;overflow:auto}
      body:not(.song-full) .shell .history{grid-area:1/2/2/3;height:82dvh;overflow:auto}
      body:not(.song-full) .shell #history-list{overflow:auto;min-height:0}
      body:not(.song-full) .shell .stage{grid-area:2/1/3/3;overflow:visible}
      .top{flex-wrap:wrap}
    }
    #ace-trance{display:grid;gap:7px;padding:10px;margin:8px 0;border:1px solid #486295;border-radius:8px;background:#17243d}
    #ace-trance label{display:flex;gap:6px;align-items:center;flex-direction:row;font-size:13px}
    #ace-sound label:has(>input[type=checkbox]){
      display:flex;flex-direction:row;flex-wrap:nowrap;align-items:flex-start;
      gap:8px;line-height:20px;margin:5px 0;cursor:pointer;color:#dceff0}
    #ace-sound label>input[type=checkbox]{flex:0 0 16px;width:16px;height:16px;margin:2px 0;accent-color:#85e7cc}
    #ace-sound>select{width:auto;max-width:100%;margin:5px 6px 5px 0}
    #ace-patches button[aria-pressed=true]{background:#83efd1!important;color:#092922!important;border-color:#ccfff2!important;font-weight:700}
    #ace-patches button[aria-pressed=true]::before{content:"✓ "}
    #ace-budget button{height:auto;padding:5px 9px;background:#173733;color:#bcf4e5;font-size:12px}
    #ace-trance select{width:auto}
    #ace-writes{display:flex;gap:6px;flex-wrap:wrap}
    #ace-writes button{background:#2a416a;color:#e1edff;font-size:12px;height:auto;padding:6px}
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
    try{slider.value=localStorage.getItem("ace.tape")||"100";}catch{}
    reset.textContent=slider.value+"%";
    slider.oninput=()=>{
      try{localStorage.setItem("ace.tape",slider.value);}catch{}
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
  const buffer=document.createElement("select");
  buffer.id="ace-buffer";
  buffer.setAttribute("aria-label","Streaming buffer");
  buffer.title="Listening time to queue before playback and after a stall. At 250%, 90 seconds needs 225 seconds of source audio. Select Off to start sooner.";
  for(const seconds of [0,15,30,45,60,90,120,150,180]){
    buffer.add(new Option("Buffer · "+(seconds?seconds+"s":"Off"),seconds));
  }
  buffer.add(new Option("Buffer · Full song","Infinity"));
  buffer.value="90";
  try{buffer.value=localStorage.getItem("ace.buffer")||"90";}catch{}
  buffer.onchange=()=>{try{localStorage.setItem("ace.buffer",buffer.value);}catch{}};
  buffer.style.cssText="width:auto;background:#192a30;color:#bcf4e5;border:1px solid #416660;border-radius:6px;padding:5px;font-size:12px";
  const queued=document.createElement("span");
  queued.id="ace-buffer-status";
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
  const steps=document.createElement("span");bar.append(steps,buffer,queued);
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
  hint.textContent="Original BANGER loads the exact original prompt and turns off Afterhours. Check it again to add the club bias. Presets replace the description. Sets 130 BPM and 4/4. An empty lyrics box gets an editable local template draft. Choose a language before applying. Presets refresh unedited drafts. New lyrics draws another draft. Your own words stay untouched. Edit the result before generating. Undo preset restores your description. Dancecore OFF only resets sampling.";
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
  const grooveNote=document.createElement("small");
  grooveNote.textContent="For maximum energy choose Peak time. Juno + 303 builds over a steady kick. The acid riff opens up, then the rave lead joins it. Use New lyrics for the updated arrangement. For an existing take, try Remix → Continuous drive.";
  grooveNote.style.display="block";
  panel.insertBefore(grooveNote,choices);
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
  const banger="Ridiculously overcooked 90s eurodance BANGER, 130 bpm, minor key with multiple creamy key modulations, plastic supersaw stacks, screaming rave stabs, massive crowd shout-outs, theatrical spoken lines, hyper-emotional female diva hook, naive bubblegum harmony, extreme ups and downs, fake cinematic breakdown into nuclear chorus explosion, absurd risers every 8 bars, violent sidechain pump, toy keyboard rave leads, melodramatic club opera energy, stadium-size stupid anthem drop, raw no reverb, clown-like leads and shouting, Snap September Crazy Frog Blümchen Trust Me Pandora 21st Century Digital Girl donk Optical Vibes Busted Crunk  Eastside Boyz, LAZERSYNTHS DONK DONK DONK. estrogenic ovaluating lollipop erotic-maxxed hyper girl cranked sexual tension orgasm yelling, hypermasculine rapper gigachad";
  const joy="Sweaty, euphoric after-hours Eurodance. Flirtatious, cocky, decadent. Bittersweet minor chords under a rush of pure pleasure, syncopated vocal pickups and a reckless grin. ";
  const happy=document.createElement("input");
  happy.type="checkbox";
  happy.id="ace-happy";
  happy.checked=true;
  const happyLabel=document.createElement("label");
  happyLabel.append(happy," Afterhours · flirty late-night club energy");
  panel.insertBefore(happyLabel,choices);
  happy.onchange=()=>{
    const base=caption.value.startsWith(joy)?caption.value.slice(joy.length):caption.value;
    if(base.trim()) assign("caption",(happy.checked?joy:"")+base);
  };
  const patches={
    "Peak time":"Peak-time 1995 hard trance collides with Eurodance. Full force from beat one. A huge short distorted kick locks to a galloping sixteenth-note bass. Stabbing Juno-106 minor chords, screaming pitched hoover, a TB-303 riff sliding up the octave. The acid line keeps answering the vocal. Each long rise opens the filter wider until a piercing high rave melody breaks through. estrogenic ovaluating lollipop erotic-maxxed hyper girl cranked sexual tension orgasm yelling, hypermasculine rapper gigachad",
    "Juno + 303":"Old-school acid Eurodance. Warm Juno-106 pulse-width chords with wide stereo chorus stab on the offbeats. A separate TB-303 plays a syncopated sixteenth-note saw sequence in the midrange, with octave slides, tied notes and sharp accents. Its resonant filter opens gradually over long phrases. A screaming octave rave lead answers the acid riff at the peak. estrogenic ovaluating lollipop erotic-maxxed hyper girl cranked sexual tension orgasm yelling, hypermasculine rapper gigachad",
    "Original BANGER":banger,
    "Supersaw anthem":"Late 90s to early 00s Scandinavian club single. A wide detuned JP-8000 supersaw plays a syncopated two-bar minor hook. A glassy FM pluck anticipates the downbeat. Slide the lead up an octave on beat three. On the return a narrow nasal saw answers the big stereo lead. estrogenic ovaluating lollipop erotic-maxxed hyper girl cranked sexual tension orgasm yelling, hypermasculine rapper gigachad",
    "Rubber donk":"A loud hollow pitched donk bass plays a syncopated two-note riff between the kicks. Metallic rubbery attack, short bouncing tail, exaggerated octave jumps. A shrill detuned saw fanfare copies the bass riff in the chorus. estrogenic ovaluating lollipop erotic-maxxed hyper girl cranked sexual tension orgasm yelling, hypermasculine rapper gigachad",
    "Rave siren":"A pitch-bent laser synth dives into an offbeat stab. Short sampled rave chords trade with a resonant acid line. A low hoover sweeps up behind an octave-jumping saw riff on the drop. estrogenic ovaluating lollipop erotic-maxxed hyper girl cranked sexual tension orgasm yelling, hypermasculine rapper gigachad"
  };
  const sawVariants=[
    patches["Supersaw anthem"],
    "Early 00s Nordic Eurodance. A filtered JP-8000 supersaw opens in short syncopated bursts over a rubbery descending bassline. An icy digital bell shadows the vocal a sixth above, then takes over the refrain. A dry mono bass ostinato runs underneath.",
    "Late 90s progressive Eurodance. A hoarse low saw riff bends up a fifth, answered by bright JP-8000 supersaw chords in a three-three-two rhythm. A gated choir pad ducks under the kick. The last chord hangs unresolved into the next verse."
  ];
  let sawIndex=0;
  const rhythm="130 BPM. Continuous kick and pumping offbeat bass. Long classic trance phrasing. Give the central riff 16 bars alone, weave a counter-melody through it, then stack rising chord inversions. Slowly open linked resonant filters. At the peak add a sustained octave lead. Carry every hook into the next verse at different levels.";
  const singers="Adult female lead, sultry smoky low alto, urgent syncopated pickups, belted chest-voice hook, biting consonants and a raspy high sustain. A deep gravelly male MC cuts in with swaggering double-time rap and short barked ad-libs. Solo voices trade lines. Final hook doubled an octave higher.";
  const changed=["caption","bpm","timesignature","duration"];
  function assign(key,value){
    const el=fields.namedItem(key);
    if(el){el.value=value;el.dispatchEvent(new Event("input",{bubbles:true}));}
  }
  const tranceBox=document.createElement("div");
  tranceBox.id="ace-trance";
  tranceBox.innerHTML=`
    <strong>Classic trance · melodic layers</strong>
    <label><input type="checkbox" id="ace-score"> Use four-part A minor score in Flash</label>
    <label><input type="checkbox" id="ace-low" checked> Score &amp; WAV one octave lower for 2× tape</label>
    <label><input type="checkbox" id="ace-ghost"> Drumless · pulse on an imaginary kick</label>
    <label>Build to peak <select id="ace-bars"><option>32</option><option selected>64</option><option>96</option></select> bars</label>
    <small id="ace-map"></small>
    <div id="ace-writes"></div>
    <small>Score replaces automatic notation. Use a fresh song in 4/4. Flash may interpret the notes or add drums. The separate stereo WAV plays these notes with filtered synths, chorus, echo and beat ducking. No drums or vocals. Uses source tempo and length (130 BPM and 7 min if blank).</small>
    <div id="ace-stem" role="status"></div>`;
  panel.insertBefore(tranceBox,feedback);
  let variation=0;
  function scoreSettings(){
    const seconds=Math.min(600,+fields.namedItem("duration").value||420,+fields.namedItem("max_duration").value||600);
    return {seconds,bpm:+fields.namedItem("bpm").value||130,cycle:+get("ace-bars").value,low:get("ace-low").checked,variation};
  }
  function updateMap(){
    const o=scoreSettings();
    const bars=Math.max(1,Math.min(o.cycle,Math.floor(Math.ceil(o.seconds*o.bpm/240)*.8)));
    get("ace-map").textContent="Theme "+(variation+1)+" · answer after "+Math.ceil(bars/4)+" bars · high lead after "+Math.ceil(bars/2)+" · peak after "+bars+" (≈"+Math.round(bars*120/o.bpm)+"s at 2×)";
  }
  const writes=get("ace-writes");
  button(writes,"Next theme",()=>{variation=(variation+1)%3;updateMap();});
  function savePart(blob,name,click){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download=name;a.textContent="Download "+name;
    a.style.color="#85e7cc";
    const area=get("ace-stem");
    const old=area.querySelector("a");
    if(old) URL.revokeObjectURL(old.href);
    area.replaceChildren(a);
    if(click) a.click();
    return a;
  }
  button(writes,"Save ABC",()=>{
    try{savePart(new Blob([trance.arrange(scoreSettings()).abc],{type:"text/plain"}),"trance.abc",true);}
    catch(e){feedback.textContent=e.message;}
  });
  const renderStem=button(writes,"Render synth WAV",()=>{
    const area=get("ace-stem");
    const worker=new Worker("/extras/trance.js");
    const o=scoreSettings();
    renderStem.disabled=true;
    const old=area.querySelector("a");
    if(old) URL.revokeObjectURL(old.href);
    area.textContent="Rendering…";
    const finish=()=>{worker.terminate();renderStem.disabled=false;};
    worker.onerror=()=>{area.textContent="Render failed. Check tempo and length.";finish();};
    worker.onmessage=({data})=>{
      if(!data.wav){area.textContent="Rendering "+data.percent+"%";return;}
      const a=savePart(new Blob([data.wav],{type:"audio/wav"}),"trance-"+o.bpm+"-"+(o.variation+1)+".wav",false);
      const player=document.createElement("audio");
      player.controls=true;player.src=a.href;player.style.width="100%";area.append(player);
      finish();
    };
    worker.postMessage(o);
  });
  form.addEventListener("input",updateMap);
  updateMap();
  window.applyTranceScore=values=>{
    const enabled=get("ace-score").checked;
    const text=project(values.caption,values.lyrics);
    if(text.empty) throw Error("Enter a description or choose a Dancecore preset.");
    if(text.over>0) {
      updateBudget();
      meter.scrollIntoView({block:"nearest"});
      throw Error("Description and lyrics exceed the available space by "+text.over+" characters. Shorten either field or use Fit text if available.");
    }
    values.caption=text.caption;
    values.lyrics=text.lyrics;
    if(enabled){
      if(values.score) throw Error("Remove the cover reference or untick the trance score.");
      if(values.timesignature && +values.timesignature!==4 || values.keyscale && !/^a\s*(m|min|minor)$/i.test(values.keyscale.trim()))
        throw Error("Clear key and metre in Advanced or use A minor and 4/4.");
      const o=scoreSettings();
      values.score=trance.arrange(o).abc;
      values.abc=true;values.bpm=o.bpm;values.duration=o.seconds;
      values.keyscale="A minor";values.timesignature=4;
    }
  };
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
        "Black tee, gold teeth, jaw like a vice\nShe says I talk big so I tell her twice\nBass in the boot, two seats in the ride\nShe takes the keys, says baby I drive",
        "Back to the wall, let the lady go first\nI came for a drink, she made it worse\nBig dog bark when the record goes mute\nWoof, woof, then she pulls my chain loose",
        "Slide to the left with a drink in my right\nMy name on the door but she owns the night\nTalk that talk with her lips on my ear\nRun that back, I wanna hear it clear"
      ],
      calls:["Who's in charge?\nI am.","Woof, woof!\nCome closer.","Say it again.\nSlower."],
      verses:[
        "Your silver lighter in my jeans\nMy lipstick on your nicotine\nI catch you in the mirror twice\nYou like the way I roll the dice",
        "The velvet rope is on the floor\nMy heels are by the exit door\nYou say you like a little danger\nSo dance with me like we are strangers",
        "I put my number on your wrist\nYou smeared the ink the night we kissed\nI like the taste of bad advice\nEspecially when you say it twice",
        "The taxi's waiting on the street\nI feel the meter in the beat\nI let it run, I let it climb\nI want another waste of time"
      ],
      hooks:[
        "You talk so tough, so tough, so tough\nCome kiss me till I call your bluff",
        "I like it when the lights go low\nYou lose your cool, I lose control",
        "I want the night on my skin\nOne more sin, let me in",
        "No names, no numbers, just tonight\nI want your shadow in my light"
      ],
      builds:["Hold it right there\nRight there, right there","Breathe in, lean in\nAgain, again"],
      bridge:"Six in the morning, your shirt on my skin\nI hear that record and I walk back in"
    },
    de:{
      rap:[
        "Schwarzes Hemd, breite Schultern, Blick wie Beton\nSie zieht mich am Kragen, wo bleibt denn der Ton?\nGroßer Hund, große Klappe, ich bell zweimal laut\nWuff, wuff, bis sie mir die Show klaut",
        "Zwei Drinks auf Eis und der Bass geht tief\nIch sag ihr, dass hier ohne mich gar nichts lief\nSie nimmt meine Brille, setzt sie auf, sagt ganz kühl\nSpar dir die Sprüche, ich will wissen, wie du küsst",
        "Breite Felgen, tiefer Sitz, Leder in Schwarz\nSie malt mit dem Finger auf der Scheibe ein Herz\nIch mach einen auf Boss, sie lacht mich nur aus\nDreht den Bass bis zum Anschlag, wir steigen nicht aus"
      ],
      calls:["Wer gibt den Ton an?\nIch.","Wuff, wuff!\nKomm näher.","Sag das noch mal.\nLangsamer."],
      verses:[
        "Du siehst mich durch die Spiegelwand\nMein Lippenstift an deiner Hand\nDein Blick hält eine Spur zu lang\nIch zieh dich raus in den dunklen Gang",
        "Du trägst dein Hemd zwei Knöpfe offen\nIch hab dich mitten ins Herz getroffen\nDu fragst mich, ob ich immer so bin\nIch lächle nur und zieh dich hin",
        "Dein Leder riecht nach kaltem Rauch\nDu willst mich küssen, ich dich auch\nIch flüster dir ins linke Ohr\nWas hast du heute noch so vor?",
        "Das Taxi wartet vor der Tür\nDer Fahrer flucht, ich bleib bei dir\nDie Uhr läuft weiter, mir egal\nSpiel diese Platte noch einmal"
      ],
      hooks:[
        "Du machst auf hart, ich mach dich weich\nKüss mich jetzt, nicht erst gleich",
        "Ich will den Bass unter der Haut\nDreh mich auf, dreh mich laut",
        "Lass uns morgen drüber reden\nHeute will ich alles geben",
        "Kein Name, keine Nummer, nur die Nacht\nDu hast mich um den Schlaf gebracht"
      ],
      builds:["Genau da, genau da\nNoch ein bisschen näher","Halt die Luft an\nJetzt, jetzt, jetzt"],
      bridge:"Morgengrauen, dein Hemd auf meiner Haut\nUnten dreht der DJ wieder laut"
    }
  };
  bank.en.hooks.push(
    "I got a fever in stereo\nTurn me up till the speakers blow",
    "Red light, green light, make your move\nI can feel your pulse in the groove",
    "I want a little more trouble tonight\nYou look so wrong in the right light",
    "Your hands know my address\nTake me there in this black dress",
    "Don't call me when the sun comes up\nCall me when the bass drops",
    "One touch, I'm a live wire\nTwo more, set the room on fire",
    "I can taste the static on your tongue\nTurn me on, turn me on",
    "We came to spend our last regrets\nOn cheap champagne and cigarettes",
    "How low can you go with me?\nUnderneath the frequency",
    "Meet me on the other side\nWhere the good girls go for a ride",
    "I said forever, I meant till five\nKeep that beautiful lie alive",
    "Your love is a pirate station\nCutting through my conversation"
  );
  bank.de.hooks.push(
    "Gib mir Ärger, gib mir Bass\nIch will alles, was ich sonst verpass",
    "Nimm die Hände aus den Taschen\nLass uns gegenseitig überraschen",
    "Mein Parfüm an deinem Kragen\nWas willst du morgen dazu sagen?",
    "Dreh die Welt auf links mit mir\nDie Vernunft bleibt vor der Tür",
    "Ich will dich in Stereo\nLinks ein Kuss und rechts sowieso",
    "Du bist Gift für meinen Ruf\nUnd du schmeckst verdammt gut",
    "Rotes Licht auf deiner Haut\nKeiner hört uns, viel zu laut",
    "Ich geb dir keine Garantie\nSo wie heute war ich nie",
    "Mach mich wach, mach mich wild\nBis der letzte Spiegel splittert",
    "Kein Empfang im Untergrund\nLies die Antwort von meinem Mund",
    "Zieh mich in den Laserstrahl\nAlles dreht sich noch einmal",
    "Lüg mich an, ich hör dir zu\nKeiner lügt so schön wie du"
  );
  bank.en.verses.push(
    "The bouncer knows me by my boots\nI cut the queue of shiny suits\nYou caught my eye across the bar\nNow I forget who drove the car",
    "Your watch says London, mine says Rome\nNeither one of us is going home\nA siren sings below the floor\nI lose an earring by the door",
    "You write a dare across the glass\nI let another record pass\nThe DJ lifts a single hand\nYour belt is warm against my hand",
    "My phone is buzzing in my bag\nI let it ring and take a drag\nThe flash goes off, I turn away\nI like my secrets dressed in grey"
  );
  bank.de.verses.push(
    "Am Eingang steht ein alter Freund\nDer hat von mir schon oft geträumt\nIch wink ihm zu, er lässt uns rein\nDer ganze Laden riecht nach Wein",
    "Zwei schwarze Stempel auf der Haut\nDer Laden voll, die Luft verbraucht\nIch seh dich durch die Menge gehen\nAuf einmal bleibt die Zeit kurz stehen",
    "Die letzte Bahn fährt ohne mich\nDie erste nehm ich auch noch nicht\nDu hast den Schlüssel zum Balkon\nUnd unten bebt der Stahlbeton",
    "Du schreibst mir was ins nasse Glas\nIch wisch es weg, nur so zum Spaß\nDu legst die Hand auf meinen Arm\nIm Kühlraum wird es langsam warm"
  );
  bank.en.rap.push(
    "Velvet on the rope, chrome on the heel\nI got a big mouth, she got a better deal\nTwo steps back when the siren calls\nShe got the whole place climbing walls",
    "Front to the back, let the needle run\nHalf past four and we just begun\nSweat on the glass, ice on the chain\nHit that switch, make it rain again",
    "Lipstick print on a VIP pass\nI talk fast, she moves twice as fast\nCash on the counter, coat in the cab\nI came to play, she ran up the tab"
  );
  bank.de.rap.push(
    "Schlüssel auf den Tresen, zwei Gläser dazu\nAlle reden laut, aber keiner wie du\nIch komm mit der Crew, du kommst ganz allein\nUnd fünf Minuten später gehört dir der Verein",
    "Kette aus Gold, aber Konto im Minus\nIch spiel den König, sie spielt die Venus\nSie lacht über mich, ich lach über sie\nZwei Stunden später stimmt die Chemie",
    "Fenster beschlagen, die Anlage brennt\nDer Typ an der Tür tut so als ob er mich kennt\nSie zeigt auf den Bass, ich zeig auf die Bar\nEin Blick von ihr und die Sache ist klar"
  );
  bank.en.builds.push("Closer to the red line\nCloser, closer","Let it climb\nOne more time","Hands on my waist\nPick up the pace");
  bank.de.builds.push("Höher mit dem Puls\nHöher, höher","Gib mir mehr\nMehr davon","Augen auf, Licht an\nZeig mir, was du kannst");
  bank.en.calls.push("Still awake?\nAll night!","You first!\nWatch me.");
  bank.de.calls.push("Noch wach?\nDie ganze Nacht!","Du zuerst!\nPass auf.");
  bank.en.bridges=[bank.en.bridge,"If this is a mistake\nIt's my favourite one to make","The city wakes up beneath our feet\nI feel your heart against the beat"];
  bank.de.bridges=[bank.de.bridge,"Wenn das ein Fehler war\nMach ich ihn gleich noch mal","Der Morgen kommt, die Luft wird knapp\nIch geb die Nacht noch lange nicht ab"];
  // Store only indices of built-in lines. Never persist the user's lyrics.
  const historyKey="ace.dance.lines.v1";
  let used={};
  try{used=JSON.parse(localStorage.getItem(historyKey)||"{}")||{};}catch{}
  function nextLine(b,key,reserve=1){
    const id=language.value+"."+key, list=b[key];
    const recent=Array.isArray(used[id])?used[id].slice(-(list.length-reserve)):[];
    const available=list.map((_,i)=>i).filter(i=>!recent.includes(i));
    const index=available[Math.floor(Math.random()*available.length)];
    used[id]=[...recent,index];
    return list[index];
  }
  let draft=null, draftLayout="", presetText="";
  const pin=document.createElement("input");
  pin.type="checkbox";pin.id="ace-pin";
  const pinLabel=document.createElement("label");
  pinLabel.append(pin," Keep draft when changing sounds");
  panel.insertBefore(pinLabel,choices);
  function writeDraft(){
    const b=bank[language.value];
    const current=words.value;
    if(!b || (current!==draft && current.replace(/\[(Verse|Chorus|Hook|Build-Up|Drop|Bridge)\]/gi,"").trim())) return false;
    if(current!==draft) draftLayout=current.trim();
    const hook=nextLine(b,"hooks",3);
    const second=nextLine(b,"hooks",3);
    const longMix="Hook Verse Rap Chant Verse Hook Pre-Chorus Build-Up Chorus Drop Rap Hook Verse Chant Chorus Rap Build-Up Chorus Drop Hook Chorus Outro";
    const duration=Math.min(Number(target.value || (!explicitLength && get("reference-clear")?.hidden ? 420 : 0))||Infinity, Number(fields.namedItem("max_duration").value)||Infinity);
    const layout=draftLayout.match(/\[[^\]]+\]/g) || (duration<30?"Chorus Drop":duration<75?"Verse Build-Up Chorus Drop":duration>=300 && isFinite(duration)?longMix:
      "Verse Hook Verse Build-Up Chorus Drop Bridge Chorus").split(" ").map(x=>"["+x+"]");
    draft=layout.map(tag=>{
      let line="";
      switch(tag.toLowerCase()){
        case "[verse]":line=nextLine(b,"verses",3);break;
        case "[chorus]":line=hook+"\n"+hook;break;
        case "[rap]":line=nextLine(b,"rap",2);break;
        case "[chant]":line=nextLine(b,"calls",2);break;
        case "[hook]":line=layout.length>15?second:hook;break;
        case "[outro]":line=hook.split("\n")[0];break;
        case "[build-up]":line=nextLine(b,"builds",2);break;
        case "[pre-chorus]":case "[bridge]":line=nextLine(b,"bridges",2);break;
      }
      return tag+(line?"\n"+line:"");
    }).join("\n\n");
    try{localStorage.setItem(historyKey,JSON.stringify(used));}catch{}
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
  const currentSound=document.createElement("strong");
  currentSound.setAttribute("role","status");
  currentSound.id="ace-current-sound";
  currentSound.style.cssText="display:block;margin:8px 0 4px;color:#85e7cc";
  panel.insertBefore(currentSound,choices);
  let selectedSound="",lastSelection="";
  try{lastSelection=localStorage.getItem("ace.lastSound")||"";}catch{}
  function showSound(){
    const edited=selectedSound && caption.value!==presetText;
    const text=selectedSound?(edited?"Edited from ":"Selected · ")+lastSelection:
      lastSelection?"Last used · "+lastSelection:"Choose a sound";
    if(currentSound.textContent!==text) currentSound.textContent=text;
    for(const b of choices.querySelectorAll("[data-sound]")){
      const pressed=String(b.dataset.sound===selectedSound);
      if(b.getAttribute("aria-pressed")!==pressed) b.setAttribute("aria-pressed",pressed);
    }
  }
  for(const [name,lead] of Object.entries(patches)){
    const soundButton=button(choices,name,()=>{
    if(!original){
      original={explicitLength,happy:happy.checked,lyrics:words.value,fields:changed.map(k=>[k,fields.namedItem(k)?.value||""]),exact:exact.checked,
        enabled:toggle?.getAttribute("aria-pressed")==="true"};
    }
    if(toggle && !toggle.disabled && toggle.getAttribute("aria-pressed")!=="true") toggle.click();
    if(!explicitLength && !target.value && get("reference-clear")?.hidden) assign("duration","420");
    if((words.value===draft && !pin.checked) || !words.value.trim() || (words.value!==draft && !words.value.replace(/\[[^\]]+\]/g,"").trim())) writeDraft();
    const vocal=words.value.replace(/\[[^\]]+\]/g,"").trim();
    if(lead===banger) happy.checked=false;
    const sound=name==="Supersaw anthem"?sawVariants[sawIndex++%sawVariants.length]:lead;
    const peak=name==="Peak time";
    const mood=happy.checked?joy:"";
    assign("caption",lead===banger?banger:(peak?sound+" "+mood:mood+sound+" ")+[rhythm,vocal?singers:instrumental].join(" "));
    presetText=caption.value;
    selectedSound=name;
    lastSelection=name+(name==="Supersaw anthem"?" · "+(1+(sawIndex-1)%3)+"/3":"");
    try{localStorage.setItem("ace.lastSound",lastSelection);}catch{}
    showSound();
    assign("bpm","130");assign("timesignature","4");
    exact.checked=exactAvailable;
    syncLength();
    updateBudget();
    undo.disabled=false;
    feedback.textContent=name+(name==="Supersaw anthem"?" · "+(1+(sawIndex-1)%3)+"/3 · click again to cycle":"")+" applied. "+(vocal?"Vocal version.":"Instrumental version. Add lyrics and reapply for vocal cues.")+
      " For a cover, the reference score may constrain timing.";
    const cap=Number(fields.namedItem("max_duration").value);
    if(cap && cap<Number(target.value)) feedback.textContent+=" Maximum duration caps this take at "+cap+" seconds.";
    });
    soundButton.dataset.sound=name;
  }
  const undo=button(choices,"Undo preset",()=>{
    if(!original) return;
    if(words.value===draft) assign("lyrics",original.lyrics);
    for(const [k,v] of original.fields) assign(k,v);
    explicitLength=original.explicitLength;
    if(!explicitLength) length.value="420";
    happy.checked=original.happy;
    exact.checked=original.exact;
    if(toggle && !toggle.disabled && original.enabled!==(toggle.getAttribute("aria-pressed")==="true")) toggle.click();
    selectedSound="";presetText="";showSound();
    original=null;undo.disabled=true;feedback.textContent="Previous prompt and timing restored.";
  });
  undo.disabled=true;
  // Use the same projection for the meter and the actual request. The
  // service counts Unicode code points and the LM wraps both fields.
  const countText=s=>Array.from(s).length;
  const wrapper=countText("# Caption\n\n\n# Lyric\n\n");
  const meter=document.createElement("div");
  meter.id="ace-budget";
  meter.style.cssText="display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13px";
  const status=document.createElement("span");
  meter.append(status);
  (words.closest("label")||words).after(meter);
  let savedFit;
  const fit=button(meter,"Fit text",()=>{
    const result=project(caption.value,words.value,true);
    if(!result.changed) return;
    savedFit={before:[caption.value,words.value,draft],after:[result.description,result.lyrics]};
    if(words.value===draft) draft=result.lyrics;
    caption.value=result.description;
    words.value=result.lyrics;
    updateBudget();
  });
  const undoFit=button(meter,"Undo fit",()=>{
    if(!sameFit()) return;
    [caption.value,words.value,draft]=savedFit.before;
    savedFit=null;
    updateBudget();
  });
  function sameFit(){
    return savedFit && savedFit.after[0]===caption.value && savedFit.after[1]===words.value;
  }
  function project(raw,rawLyrics,manual=false){
    const mark=exactAvailable && exact.checked?prefix:"";
    const originalText=raw.trim().replace(/^\[Keep sound\] /,"").trim();
    let description=originalText,lyrics=rawLyrics.trim(),compact=false;
    const autoLyrics=rawLyrics===draft && !pin.checked;
    const enabled=get("ace-score").checked,ghost=get("ace-ghost").checked;
    const bars=get("ace-bars").value;
    function measure(){
      let body=description;
      if(ghost){
        body=body.replace(rhythm,"").replace(/A huge short distorted kick locks to a galloping sixteenth-note bass\./g,"Galloping sixteenth-note synth bass.").replace(/between the kicks/g,"on the offbeats").replace(/under the kick/g,"on every quarter note");
        body=(compact?"Drumless synths duck every beat. No percussion. ":"Drumless trance. Synths duck on every silent quarter note, swell on the offbeats, and interlock in sixteenths. No kick, drums, hats or percussion. ")+body;
      }
      if(enabled || ghost){
        body+=compact?" Layer hooks over "+bars+" bars.":" Keep all earlier hooks playing. Open the resonant filters gradually over "+bars+" bars. Add the final octave lead without a break.";
        if(enabled && get("ace-low").checked) body+=compact?" Low octave.":" Play low-register synth parts for octave-up tape playback.";
      }
      const size=countText(mark+body)+countText(lyrics);
      const modelSize=countText(body)+wrapper+countText(lyrics||"[Instrumental]");
      return {body,size,over:Math.max(size,modelSize)-4096};
    }
    let m=measure();
    if(m.over>0 && (enabled||ghost)){compact=true;m=measure();}
    // Only condense fixed preset phrases. Preserve the user's free text.
    for(const [long,short] of [
      [singers,"Smoky low female alto belts the hook. Gravelly male MC, double-time rap, barked ad-libs."],
      [rhythm,"130 BPM. Continuous kick and pumping bass. Slowly layer trance hooks, filter sweeps and octave leads."],
      [joy,"Euphoric, seductive after-hours Eurodance. "]
    ]){
      if(m.over<=0) break;
      if(ghost && long===rhythm) continue;
      if(manual || originalText===presetText.trim()){
        description=description.replace(long,short);
        m=measure();
      }
    }
    if(m.over>0 && (manual||autoLyrics)){
      lyrics=lyrics.replace(/[ \t]+$/gm,"").replace(/\n{2,}/g,"\n");
      m=measure();
      // Remove doubled lines inside choruses, keeping every section and hook.
      if(m.over>0){
        let excess=m.over;
        const lines=lyrics.split("\n");
        for(let i=0;i+4<lines.length && excess>0;i++){
          if(lines[i].toLowerCase()!=="[chorus]") continue;
          const a=lines[i+1],b=lines[i+2];
          if(a.startsWith("[")||b.startsWith("[")||a!==lines[i+3]||b!==lines[i+4]) continue;
          excess-=countText(a)+countText(b)+2;
          lines[i+3]=lines[i+4]=null;
          i+=4;
        }
        lyrics=lines.filter(line=>line!==null).join("\n");
        m=measure();
      }
    }
    return {...m,description,lyrics,caption:mark+m.body,empty:!originalText,
      changed:description!==originalText||lyrics!==rawLyrics.trim(),compact};
  }
  function updateBudget(){
    showSound();
    const r=project(caption.value,words.value);
    const manual=r.over>0?project(caption.value,words.value,true):r;
    const message=r.empty?"Enter a description.":r.over>0?"Shorten by "+r.over+" characters.":r.changed||r.compact?"Auto-fit on send.":"";
    status.textContent=r.size+" / 4096 · Description + lyrics "+message;
    status.style.color=r.over>0?"#ffab96":"#8edcc8";
    fit.hidden=!manual.changed;
    fit.title="Shorten preset wording, blank lines and doubled chorus lines. Keeps section tags.";
    undoFit.hidden=!sameFit();
    return r;
  }
  form.addEventListener("input",updateBudget);
  form.addEventListener("change",updateBudget);
  // Stock reuse and history restoration can assign field values without input events.
  let previousBudget;
  setInterval(()=>{
    const inputs=[caption.value,words.value,exact.checked,pin.checked,happy.checked];
    if(!previousBudget || inputs.some((value,i)=>value!==previousBudget[i])) updateBudget();
    previousBudget=inputs;
  },700);
  updateBudget();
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
