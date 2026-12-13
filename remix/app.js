"use strict";
const $ = id => document.getElementById(id);
const api = "/flash/api/sessions";
const slots = {};
let busy = false, cancelled = false, current = "", pending = null;
function status(text, bad = false) {
  $("status").textContent = text;
  $("status").classList.toggle("bad", bad);
}
async function request(path, data, headers = {}, binary = false) {
  const config = {headers: {"X-Remix":"1", ...headers}};
  if (data !== undefined) {
    config.method = "POST";
    if (data instanceof FormData || data instanceof Blob) config.body = data;
    else {
      config.headers["Content-Type"] = "application/json";
      config.body = JSON.stringify(data);
    }
  }
  const res = await fetch(path, config);
  if (binary && res.ok) return res.blob();
  const raw = await res.text();
  let result;
  try { result = JSON.parse(raw); } catch { throw Error(raw.slice(0,250) || res.statusText); }
  if (!res.ok || result.error || result.code >= 400)
    throw Error(result.error || result.message || JSON.stringify(result.detail) || res.statusText);
  return result;
}
function button(container, title, action) {
  const el = document.createElement("button");
  el.textContent = title;
  el.onclick = () => Promise.resolve().then(action).catch(e => status(e.message,true));
  container.append(el);
  return el;
}
function player(container, file) {
  const audio = document.createElement("audio");
  audio.controls = true;
  audio.src = URL.createObjectURL(file);
  container.append(audio);
}
function actions(el, item) {
  for (const key of ["A","B"]) button(el,"→ "+key, () => select(key,item));
}
function updateTape(){
  const a=$("previewA").firstChild, rate=+$("speed").value/100;
  $("speedValue").textContent=$("speed").value+"%";
  $("speed").setAttribute("aria-valuetext",$("speedValue").textContent);
  $("tapeSave").disabled=!slots.A || processing;
  if(a){
    a.preservesPitch=false;
    a.mozPreservesPitch=false;
    if(a.defaultPlaybackRate!==rate) a.defaultPlaybackRate=rate;
    if(a.playbackRate!==rate) a.playbackRate=rate;
  }
  const bpm=+$("sourceBpm").value || +$("bpm").value;
  const length=Number.isFinite(a?.duration)?(a.duration/rate).toFixed(1)+" s out":"";
  $("timing").textContent=[length,bpm?(bpm*rate).toFixed(1)+" BPM out":"",(12*Math.log2(rate)).toFixed(2)+" semitones"].filter(Boolean).join(" · ");
}
let processing=false;
for(const speed of [75,100,125,150,175,200,250,300]){
  button($("ratios"),speed+"%",()=>{ $("speed").value=speed; updateTape(); draw(); });
}
$("speed").oninput=updateTape;
function select(key,item) {
  slots[key] = item;
  if(key==="B") $("chopStart").value=0;
  const preview = $("preview"+key);
  if (preview.firstChild) URL.revokeObjectURL(preview.firstChild.src);
  preview.replaceChildren();
  $("label"+key).textContent = item?.name || "Empty";
  if (item?.file) { player(preview,item.file); if(key==="A") preview.firstChild.onloadedmetadata=()=>draw(); }
  const original=$("original"+key);
  original.hidden=!item?.file;
  if(item?.file){
    original.href=preview.firstChild.src;
    original.download=item.file.name || (item.name.replace(/[^a-z0-9äöüß _-]/gi,"_")+".flac");
  } else original.removeAttribute("href");
  if(key==="A"){
    if(item?.bakedSpeed) $("speed").value=100;
    $("tapeNote").textContent=item?"Ready to export "+item.name:"Load a recording in A first.";
    updateTape();draw();
  }
}
for (const key of ["A","B"]) {
  const el = document.createElement("div");
  el.className = "deck";
  el.innerHTML = '<b>'+key+'</b> · '+(key==="A"?"Source":"Donor (optional)")+
    '<small id="label'+key+'">Empty</small><div id="preview'+key+'"></div>';
  const input = document.createElement("input");
  input.type = "file"; input.accept = "audio/*,.flac,.wav,.mp3"; input.hidden = true;
  input.onchange = () => {
    const file = input.files[0];
    if (file) select(key,{file,name:file.name});
    input.value = "";
  };
  el.append(input);
  button(el,"Choose file",()=>input.click());
  button(el,"Clear",()=>select(key,null));
  const original=document.createElement("a");
  original.id="original"+key; original.hidden=true; original.className="original";
  original.textContent="↓ Download "+key+" original"; el.append(original);
  el.ondragover = e => e.preventDefault();
  el.ondrop = e => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) select(key,{file,name:file.name});
  };
  $("decks").append(el);
}
$("search").onclick = async () => {
  try {
    const {sessions} = await request(api+"?q="+encodeURIComponent($("query").value));
    $("library").replaceChildren();
    for(const song of sessions.filter(s=>s.status==="complete" && s.seconds>0)) {
      const row = document.createElement("div"), label = document.createElement("span");
      row.className = "item"; label.textContent = song.title || song.id;
      row.append(label); for (const key of ["A","B"]) button(row,"→ "+key,async()=>{
        const item={name:label.textContent,id:song.id};
        await audio(item);
        select(key,item);
      }); $("library").append(row);
    }
    if (!$("library").children.length) $("library").textContent = "No completed audio on the first page.";
  } catch(e) { status(e.message,true); }
};
const words = $("words");
function sections(){
  $("structure").textContent = [...words.value.matchAll(/^\s*\[([^\]\n]+)\]/gm)].map(m=>m[1]).join(" → ");
}
function insert(text) {
  words.setRangeText((words.selectionStart ? "\n\n" : "")+text+"\n",words.selectionStart,words.selectionEnd,"end");
  words.focus(); sections();
}
words.oninput = sections;
for (const tag of ["Intro","Verse","Pre-Chorus","Chorus","Hook","Build-Up","Breakdown","Drop","Bridge","Outro"])
  button($("tags"),"["+tag+"]",()=>insert("["+tag+"]"));
button($("tags"),"Repeat chorus",()=>{
  const matches = [...words.value.matchAll(/^\[Chorus(?: \d+)?\][ \t]*\n([^\[]+)/gim)];
  const lines = matches.at(-1)?.[1].trim();
  if(!lines) throw Error("Write a [Chorus] first.");
  words.selectionStart = words.selectionEnd = words.value.length;
  insert("[Chorus]\n"+lines);
});
function slider(panel,id,title,value) {
  const label = document.createElement("label");
  label.innerHTML = title+'<output></output><input type="range" min="0" max="100" id="'+id+'">';
  $(panel).append(label);
  $(id).oninput = () => label.querySelector("output").textContent = $(id).value+"%";
  $(id).value = value; $(id).oninput();
}
slider("flashSliders","strength","Melodic contour",70);
slider("flashSliders","blend","Chance of B per bar",35);
slider("flashSliders","shuffle","Shuffle source bars",15);
slider("audioSliders","follow","Follow A · cover strength",45);
slider("audioSliders","retain","Keep A audio · higher can leak old words",10);
function mode() {
  const m = $("engine").value;
  $("editor").hidden = m!=="flash";
  $("flash").hidden = m!=="flash"; $("classic").hidden = m==="flash";
  $("audioSliders").hidden = m!=="cover";
  $("steps").value = m==="flash"?30:8;
  $("seconds").placeholder = m==="cover"?"Source length":"Auto";
  $("seconds").disabled = m==="cover";
  $("help").textContent = {
    flash:"Fresh phrasing for your lyrics. Borrow pitch movement from A and optionally B. No source timbre. Requires Flash and SheetSage2 for uploads.",
    style:"Use A as a sound reference with new timing. B is ignored. Requires the 1.5 API. Set seconds for a longer verse.",
    cover:"A drives timing and content. B supplies style. Lower both sliders for replacement lyrics. Requires the 1.5 API."
  }[m];
}
$("engine").onchange = mode; mode();
function preset(m,values){
  $("engine").value=m; mode();
  for (const [key,value] of Object.entries(values)){
    $(key).value=value; $(key).oninput?.();
  }
}
button($("presets"),"Parody hook",()=>preset("flash",{role:"hook",destination:"main",scope:"hook",strength:85,shuffle:0,blend:0}));
button($("presets"),"Dance riff",()=>preset("flash",{role:"riff",destination:"main",scope:"all",strength:75,shuffle:40,blend:40}));
button($("presets"),"Loose remix",()=>preset("cover",{follow:35,retain:5}));
button($("presets"),"Close remix",()=>preset("cover",{follow:80,retain:42}));
function readForm(){
  const inputs = [...document.querySelectorAll("input[id],select,textarea")];
  const skip = ["localRise","localGap","localAmount","score","query","recipeName","recipes"];
  return Object.fromEntries(inputs.filter(el=>!skip.includes(el.id)).map(el=>[el.id,
    el.type==="checkbox"?el.checked:el.type==="range"?+el.value:el.value.trim()]));
}
function restore(p,keepFiles=false) {
  const build=p.engine==="Build" || p.engine==="Tape";
  if(!build){$("engine").value=p.engine;mode();}
  if(!keepFiles) {select("A",p.a);select("B",p.b);}
  if(p.engine!=="Tape") overrides=structuredClone(p.overrides || {});
  for(const [k,v] of Object.entries(p)){
    if(["a","b","engine","pick","overrides","dry"].includes(k)) continue;
    const el=$(build && k==="bpm"?"sourceBpm":k);
    if(!el) continue;
    if(el.type==="checkbox") el.checked=v;
    else el.value=v;
    el.oninput?.();
  }
  draw(p.pick);sections();
  status(build?"Restored build and audio references.":"Restored generation inputs and seed.");
}
function settings() {
  for (const id of ["bpm","seconds","seed","steps",...($("engine").value==="flash"?["start","bStart","length"]:[])]){
    if(!$(id).reportValidity()) throw Error("Check the numeric fields.");
  }
  const p = {...readForm(),overrides:structuredClone(overrides)};
  p.a=slots.A; p.b=slots.B;
  p.seed=p.seed?+p.seed:Math.floor(Math.random()*1e9);
  if (p.engine==="style") p.b=null;
  if(!p.a || !p.caption) throw Error("Choose A and enter production notes.");
  return p;
}
function check() { if(cancelled) throw Error("Stopped waiting. Any submitted 1.5 job may still finish."); }
async function audio(ref) {
  if(!ref.file) ref.file = await request(api+"/"+ref.id+"/flac",undefined,{},true);
  return ref.file;
}
async function reference(ref) {
  if(!ref.id) {
    const info = await request("/flash/api/library/upload",ref.file,{"X-Filename":encodeURIComponent(ref.name),"X-Workspace":"default"});
    ref.id=info.id;
  }
  if(!ref.abc) ref.abc=(await request(api+"/"+ref.id+"/score",{})).abc;
  return ref.abc;
}
const sleep = () => new Promise(resolve=>setTimeout(resolve,1500));
async function flashJob(opts) {
  check();
  let song = await request(api,opts);
  current=api+"/"+song.id;
  while(["created","queued","running","pausing"].includes(song.status)){
    check(); await sleep(); song=await request(current);
  }
  check();
  if(song.status!=="complete") throw Error("Flash "+song.status+" · inspect "+song.id+" in the WebUI.");
  current="";
  return song.id;
}
async function flash(p) {
  if(p.scope==="hook" && !/^\s*\[(?:chorus|hook|drop|refrain)\b/im.test(p.words))
    throw Error("Add [Chorus], [Hook] or [Drop], or choose All sections for an instrumental.");
  if(description(p).length+p.words.length>4096) throw Error("Flash accepts up to 4096 characters of lyrics and description combined.");
  const opts={caption:description(p),lyrics:p.words,seed:p.seed,abc:true,steps:+p.steps,streaming:false};
  if(p.bpm) opts.bpm=+p.bpm;
  if(p.seconds) opts.duration=+p.seconds;
  status("Reading source scores…");
  const a=await reference(p.a), b=p.b?await reference(p.b):"";
  status("Writing a new score around the lyrics · "+p.seed);
  const draftId=await flashJob({...opts,music:false});
  if (!opts.duration) {
    const page=await request(api+"/"+draftId+"/events?since=0");
    const meta=page.events.find(e=>e.event==="metadata");
    const seconds=Number(meta?.condition?.duration_seconds || meta?.metadata?.duration);
    if (seconds>0) opts.duration=seconds;
  }
  const draft=(await request(api+"/"+draftId+"/score",{})).abc;
  const draftInfo={p,opts,a,b,draft};
  const result=await applyMotif(draftInfo);
  pending=draftInfo;
  if(p.review || !result.changed.some(Boolean)) {
    status("Review the score. "+(!result.changed.some(Boolean)?"No pitch changes. Try another reference or phrase.":"Press Render when ready."));
    return;
  }
  return render(result.abc);
}
async function applyMotif({p,a,b,draft}){
  const result=await request("/motif",{...p,a,b,draft,lyrics:p.words,score:undefined});
  $("score").value=result.abc;
  $("stats").textContent="Changed bars from A / B · "+result.changed.join(" / ")+" of "+result.eligible+
    " eligible. Voices "+result.voices.join(" / ")+" → "+result.target+
    (result.estimated?". Section timing estimated from lyric lines.":".");
  $("editor").open=true;
  return result;
}
$("reapply").onclick=async()=>{
  if(!pending || busy) return;
  const p={...pending.p}, values=readForm();
  for(const key of ["strength","blend","shuffle","lockHook","start","bStart","length","scope","role","destination"])
    p[key]=values[key];
  const candidate={...pending,p};
  $("go").disabled=$("variants").disabled=$("reapply").disabled=$("render").disabled=true;
  try {
    await applyMotif(candidate);
    pending=candidate;
    status("Borrowing updated using the same draft and original references.");
  } catch(e){ status(e.message,true); }
  finally { $("go").disabled=$("variants").disabled=$("reapply").disabled=$("render").disabled=false; }
};
async function render(score) {
  if (!score.trim()) throw Error("Score is empty.");
  const {p,opts}=pending;
  status("Rendering Flash · "+p.seed);
  if(new Blob([JSON.stringify({...opts,score,music:true})]).size>64000) throw Error("Score and lyrics exceed the Flash API limit. Try a shorter draft.");
  const id=await flashJob({...opts,score,music:true});
  return {id,abc:score,file:await audio({id}),name:"Flash-"+p.seed+".flac"};
}
async function classic(p) {
  status("Preparing 1.5 audio · "+p.seed);
  const form=new FormData(), cover=p.engine==="cover";
  const fields={prompt:description(p),lyrics:p.words,task_type:cover?"cover":"text2music",
    thinking:false,use_format:false,use_cot_caption:false,use_cot_language:false,
    batch_size:1,inference_steps:+p.steps,use_random_seed:false,seed:p.seed,
    audio_format:"flac",vocal_language:p.lang,instrumental:!p.words};
  if(p.bpm) fields.bpm=p.bpm;
  if(!cover && p.seconds) fields.audio_duration=p.seconds;
  if(cover){
    fields.audio_cover_strength=p.follow/100;
    fields.cover_noise_strength=p.retain/100;
    form.append("src_audio",await audio(p.a),p.a.file.name||"source.flac");
  }
  const donor=cover?p.b:p.a;
  if(donor) form.append("reference_audio",await audio(donor),donor.file.name||"reference.flac");
  for(const [key,value] of Object.entries(fields)) form.append(key,value);
  check();
  const id=(await request("/ace/release_task",form)).data?.task_id;
  if(!id) throw Error("Missing 1.5 task ID.");
  status("Rendering 1.5 · "+p.seed+" · "+id);
  while(true){
    check(); await sleep();
    const job=(await request("/ace/query_result",{task_id_list:[id]})).data[0];
    if(+job.status===2) throw Error(job.error||job.result||"1.5 failed");
    if(+job.status!==1) continue;
    const tracks=typeof job.result==="string"?JSON.parse(job.result):job.result;
    const path=tracks[0].file;
    if(!path.startsWith("/v1/audio?")) throw Error("Unexpected audio URL. Check the 1.5 output folder.");
    return {file:await request("/ace"+path,undefined,{},true),name:"ACE-"+p.seed+".flac"};
  }
}
function take(item,p) {
  const el=document.createElement("article"), info=document.createElement("small");
  info.textContent=item.name+" · "+p.engine+" · "+p.a.name+(p.b?" + "+p.b.name:"");
  el.append(info); player(el,item.file);
  const row=document.createElement("div"); row.className="row"; el.append(row);
  actions(row,item);
  const link=document.createElement("a");
  link.href=el.querySelector("audio").src; link.download=item.name; link.className="download";
  link.textContent="↓ Download "+item.name.split(".").pop().toUpperCase(); row.append(link);
  const latest=$("latest");
  latest.href=link.href; latest.download=item.name; latest.title=item.name;
  latest.removeAttribute("aria-disabled");
  if(p.engine==="Build"){
    $("buildDownload").href=link.href; $("buildDownload").download=item.name; $("buildDownload").hidden=false;
  }
  if(p.engine==="Tape") link.click();
  button(row,"Restore",()=>restore(p));
  $("takes").prepend(el);
}
async function run(n,editing=false) {
  if(busy) return;
  busy=true; cancelled=false;
  $("go").disabled=$("variants").disabled=$("render").disabled=true; $("stop").disabled=false;
  try {
    const base=editing?pending.p:settings();
    if(!editing) { pending=null; $("editor").open=false; $("score").value=""; $("stats").textContent=""; }
    if(n>1 && base.engine==="flash" && base.review) throw Error("Uncheck score review for variations.");
    for(let i=0;i<n;i++){
      check();
      const p={...base,seed:base.seed+i};
      const result=await (editing?render($("score").value):p.engine==="flash"?flash(p):classic(p));
      if(!result) return;
      take(result,p);
    }
    status("Done. Send any take back to A or B.");
  } catch(e) { status(e.message,true); }
  finally {
    busy=false; current="";
    $("go").disabled=$("variants").disabled=false; $("reapply").disabled=$("render").disabled=!pending; $("stop").disabled=true;
  }
}
$("go").onclick=()=>run(1);
$("variants").onclick=()=>run(3);
$("render").onclick=()=>run(1,true);
$("stop").onclick=()=>{
  cancelled=true;
  status("Stopping after the current request…");
  if(current) request(current+"/stop",{}).catch(e=>status(e.message,true));
};


for(const [id,title,value] of [["ladder","Climb across successive builds",55],["pump","Beat pumping",35],["filter","Bass cut before drop",90],["riser","Noise sweep + accelerating roll",50]]) {
  slider("fx",id,title,value);
}
slider("driveLevels","reinforce","Kick + hats reinforcement",0);
slider("driveLevels","acidMix","Acid sequence",40);
for(const [index,note] of "C C♯ D D♯ E F F♯ G G♯ A A♯ B".split(" ").entries()){
  $("acidRoot").add(new Option(note,String(index)));
}
function description(p) {
  if(!p.cue) return p.caption;
  if(p.drive) return p.caption+". Keep kick and offbeat bass pumping continuously. Build for "+p.rise+" bars by opening a sliding TB-303 acid riff over Juno chorus chords. Add a high rave lead on the downbeat while the rhythm continues.";
  if(p.flip) return p.caption+". Fast reverse fills, repeated vocal cuts and accelerating rolls. Alternate four-bar and eight-bar builds with space for a rap verse.";
  return p.caption+". "+p.rise+"-bar crescendos "+(p.drops?"leading into drops after bars "+p.drops:"every "+p.cycle+" bars")+
    ", each bigger than the last. Ascending vocal hook, lifting pitch, accelerating snare roll, thinning bass"+
    (+p.gap?", "+p.gap+" beats of silence":"")+", then the kick and bass slam back together.";
}
let overrides={}, displayed=[], span=0;
const localFields={localRise:"rise",localGap:"gap",localAmount:"amount"};
function controls() {
  const p={acidRoot:$("acidRoot").value,acidMix:+$("acidMix").value,reinforce:+$("reinforce").value,drive:$("drive").checked,flip:$("flip").checked,overrides:structuredClone(overrides),pick:$("pick").value,chop:$("chop").checked};
  if(!$("sourceBpm").checkValidity()) throw Error("Source BPM must be between 30 and 300.");
  for(const id of ["cycle","first","gap","speed","offset","rise","drops","ladder","pump","filter","riser","chopStart","volume","semitones"]){
    if(!$(id).checkValidity()) throw Error("Check "+id);
    p[id]=$(id).value;
  }
  p.bpm=$("sourceBpm").value || $("bpm").value;
  return p;
}
function syncEdit(){
  const entry=overrides[$("pick").value] || {};
  for(const id of ["gap","filter","pump","flip"]) $(id).disabled=$("drive").checked;
  for(const [id,k] of Object.entries(localFields)){
    $(id).disabled=!$("pick").value || (id==="localGap" && $("drive").checked);
    $(id).value=entry[k]==null?"":k==="amount"?Math.round(entry[k]*100):entry[k];
  }
}
for(const [id,key] of Object.entries(localFields)){
  $(id).onchange=()=>{
    if(!$(id).reportValidity()) return;
    const bar=$("pick").value;
    if(!bar) return;
    const saved=overrides[bar];
    const value={...saved};
    if($(id).value==="") delete value[key];
    else value[key]=+$(id).value/(key==="amount"?100:1);
    overrides[bar]=value;
    try {schedule(controls(),span);}
    catch(e){overrides[bar]=saved;syncEdit();$("dropNote").textContent=e.message;return;}
    draw(bar);
  };
}
$("resetDrop").onclick=()=>{delete overrides[$("pick").value];draw();};
$("pick").onchange=()=>draw();
$("curve").onclick=e=>{
  if(!displayed.length) return;
  const box=$("curve").getBoundingClientRect();
  const at=(e.clientX-box.left)/box.width*span;
  const nearest=displayed.reduce((a,b)=>Math.abs(a.end-at)<Math.abs(b.end-at)?a:b);
  draw(nearest.bar);
};
$("markB").onclick=()=>{
  const audio=$("previewB").firstChild;
  if(!audio) return $("fxstatus").textContent="Choose a clip in B first.";
  audio.pause(); $("chopStart").value=audio.currentTime.toFixed(2);
};
function draw(wanted=$("pick").value){
  updateTape();
  $("driveMix").hidden=!$("drive").checked;
  $("chopOptions").hidden=!$("chop").checked;
  const c=$("curve"),ctx=c.getContext("2d");
  ctx.clearRect(0,0,c.width,c.height);
  try {
    const p=controls();
    const loaded=$("previewA").firstChild?.duration;
    const seconds=Number.isFinite(loaded) && loaded>0 ? loaded : +$("seconds").value || 150;
    const map=schedule(p,seconds),x=t=>t/seconds*900;
    displayed=map;span=seconds;
    $("pick").replaceChildren(...map.map((d,i)=>new Option(
      (i+1)+" · bar "+d.bar+" · "+(d.end*100/p.speed).toFixed(2)+" s"+(Object.keys(overrides[d.bar]||{}).length?" · edited":""),d.bar)));
    const selected=map.find(d=>d.bar===Number(wanted)) || map[0];
    if(selected) $("pick").value=selected.bar;
    syncEdit();
    $("dropNote").textContent=selected?
      "Bar "+selected.bar+" · "+((selected.end-selected.start)*p.bpm/240).toFixed(1)+" bars · "+selected.gap+" beat break · "+Math.round(selected.amount*100)+"% intensity":
      "Move the first drop earlier to fit the track.";
    let last=0;
    ctx.lineWidth=3;
    for(const d of map){
      ctx.fillStyle="#2a3731"; ctx.fillRect(x(last),103,x(d.start-last),22);
      ctx.fillStyle=d===selected?"#ffca88":"#85e7cc"; ctx.beginPath(); ctx.moveTo(x(d.start),125);
      ctx.lineTo(x(d.end-60/p.bpm*d.gap),125-d.amount*102);
      ctx.lineTo(x(d.end-60/p.bpm*d.gap),125);ctx.fill();
      ctx.fillStyle=d===selected?"#ffca88":"#b5c8fc";ctx.fillRect(x(d.end),10,2,115);
      if(x(d.end-last)>38){ctx.font="18px system-ui";ctx.fillText(d.bar,x(d.end)-19,148);}
      last=d.end;
    }
    $("timeline").textContent=(loaded?"":"Example · ")+map.length+" drops · "+(+p.bpm*p.speed/100).toFixed(1)+" BPM out · "+Math.round(seconds*100/p.speed)+" s · labels in bars";
  } catch(e){
    displayed=[]; $("pick").replaceChildren();syncEdit();$("dropNote").textContent="";
    $("timeline").textContent=e.message;
  }
}
for(const [label,values] of [
  ["Peak drive",{first:64,cycle:64,rise:32,gap:0,ladder:30,pump:0,filter:0,riser:62,reinforce:55,drops:""}],
  ["Continuous drive",{reinforce:0,first:64,cycle:64,rise:32,gap:0,ladder:40,pump:0,filter:0,riser:52,drops:""}],
  ["Switchback",{first:8,cycle:8,rise:1,gap:0.25,ladder:35,pump:58,riser:48,drops:""}],
  ["Rolling 8",{first:8,cycle:8,rise:2,gap:0.25,ladder:25,pump:55,riser:30,drops:""}],
  ["Hands Up",{first:16,cycle:16,rise:4,gap:0.5,ladder:55,pump:45,riser:60,drops:""}],
  ["Staircase",{first:16,cycle:16,rise:4,gap:1,ladder:80,pump:50,riser:75,drops:"16, 32, 44, 52, 60, 68, 76, 84, 92, 100"}],
  ["Finale",{first:32,cycle:32,rise:16,gap:2,ladder:60,pump:20,riser:80,drops:""}]
]) button($("patterns"),label,()=>{
  for(const [k,v] of Object.entries(values)){ $(k).value=v; $(k).oninput?.(); }
  overrides={};
  const wasDrive=$("drive").checked;
  $("drive").checked=label==="Continuous drive" || label==="Peak drive";
  if(wasDrive && !$("drive").checked){$("filter").value=90;$("filter").oninput();}
  $("flip").checked=label==="Switchback";
  if(label==="Switchback"){
    // Include the full grid even if A is still loading. schedule skips late drops.
    const pattern=[8,16,20,24,32,48,56,60,64];
    $("drops").value=Array.from({length:12},(_,i)=>pattern.map(d=>d+i*64)).flat().join(", ");
  }
  if(!$("sourceBpm").value) $("sourceBpm").value=$("bpm").value || (label==="Switchback"||$("drive").checked?130:145);
  if(!$("bpm").value) $("bpm").value=$("sourceBpm").value;
  if($("drive").checked && span>0){
    const bars=Math.floor(span*Number($("sourceBpm").value)/240);
    $("first").value=Math.max(1,Math.min(64,Math.floor(bars*.8)));
    $("rise").value=Math.min(32,+$("first").value);
  }
  $("cue").checked=true;draw();
});
document.addEventListener("input",e=>{
  if(!["sourceBpm","bpm","seconds","cycle","first","rise","gap","speed","offset","drops","ladder","chop","drive"].includes(e.target.id)) return;
  draw();
});
draw();
async function processAudio(action) {
  if(processing) return;
  const tapeOnly=action==="tapeSave";
  const message=$(tapeOnly?"tapeNote":"fxstatus"), a=slots.A,b=slots.B;
  let worker;
  try {
    if(!a) throw Error("Choose audio in A first.");
    const detect=action==="detect", preview=action==="preview" || action==="dry";
    const p=tapeOnly?{tapeOnly:true,speed:+$("speed").value}:detect?{}:controls();
    p.dry=action==="dry";
    if(!detect && !tapeOnly && !p.bpm) throw Error("Enter the source BPM or click Estimate A BPM.");
    if(!detect && !p.dry && p.chop && !b) throw Error("Put a vocal sample in B first.");
    processing=true; updateTape();
    if(preview) $("previewA").firstChild?.pause();
    for(const id of ["preview","dry","bounce","detect"]) $(id).disabled=true;
    message.textContent="Decoding audio locally…";
    const ctx=new OfflineAudioContext(2,1,48000);
    const decode=async ref=>ctx.decodeAudioData(await (await audio(ref)).arrayBuffer());
    const input=await decode(a);
    const channels=Array.from({length:Math.min(2,input.numberOfChannels)},(_,i)=>input.getChannelData(i).slice());
    const clip=!detect && !p.dry && p.chop?(await decode(b)).getChannelData(0).slice(Math.round(p.chopStart*48000),Math.round(p.chopStart*48000)+48000*15):null;
    worker=new Worker("build.js");
    message.textContent=detect?"Finding the pulse…":"Rendering stereo WAV…";
    const result=await new Promise((resolve,reject)=>{
      worker.onmessage=e=>resolve(e.data);
      worker.onerror=e=>reject(Error(e.message));
      worker.postMessage({p,detect,preview,channels,clip,rate:48000},channels.map(ch=>ch.buffer));
    });
    if(result.error) throw Error(result.error);
    if(detect){
      $("sourceBpm").value=result.bpm; if(!$("bpm").value) $("bpm").value=result.bpm; $("offset").value=result.offset; draw();
      message.textContent="Rough pulse estimate. Check half or double tempo and downbeat before rendering.";
      return;
    }
    const filename=(tapeOnly?"Tape-":"Build-")+p.speed+"pct-"+Date.now()+".wav";
    const item={file:new File([result.wave],filename,{type:"audio/wav"}),bakedSpeed:true};
    item.name=item.file.name;
    if(tapeOnly) {
      take(item,{speed:p.speed,engine:"Tape",a,b});
      message.textContent="WAV ready at "+p.speed+"%. If your browser blocked the download, use Download latest take above.";
      return;
    }
    const area=$("audition");
    if(area.firstChild) URL.revokeObjectURL(area.firstChild.src);
    area.replaceChildren();
    if(preview){
      player(area,item.file);
      message.textContent=(p.dry?"Original at speed":"Build effects")+" · bar "+p.pick+" · adjust and audition again.";
      area.firstChild.play().catch(()=>{});
    } else {
      take(item,{...p,engine:"Build",a,b});
      message.textContent="24-bit WAV added to Takes. A is unchanged.";
    }
  } catch(e) {message.textContent=e.message;}
  finally {
    worker?.terminate(); processing=false; updateTape();
    for(const id of ["preview","dry","bounce","detect"]) $(id).disabled=false;
  }
}
for(const id of ["preview","dry","bounce","detect","tapeSave"]) $(id).onclick=()=>processAudio(id);

// A setup is plain form data. Never persist tracks, service replies or object URLs.
const recipeKey="ace.remix.setups.v1";
function withRecipes(fn){
  try {
    const entries=JSON.parse(localStorage.getItem(recipeKey)||"[]");
    fn(entries);
  } catch(e){ $("recipeNote").textContent="Could not access saved setups. "+e.message; }
}
function listRecipes(entries){
  $("recipes").replaceChildren(...entries.map((r,i)=>new Option(r.name,i)));
  if(!entries.length) $("recipes").add(new Option("No saved setups",""));
  $("deleteRecipe").disabled=$("loadRecipe").disabled=!entries.length;
}
$("saveRecipe").onclick=()=>withRecipes(entries=>{
  const name=$("recipeName").value.trim();
  if(!name || entries.some(r=>r.name===name)){
    $("recipeNote").textContent="Choose a new name to keep existing setups intact.";
    return;
  }
  entries.unshift({name,form:readForm(),overrides,files:["A","B"].map(k=>slots[k]?.name||"empty")});
  localStorage.setItem(recipeKey,JSON.stringify(entries));
  listRecipes(entries); $("recipeName").value="";
  $("recipeNote").textContent="Saved "+name+" on this browser.";
});
$("loadRecipe").onclick=()=>withRecipes(entries=>{
  const r=entries[+$("recipes").value];
  if(!r || !confirm("Replace the current lyrics and controls with “"+r.name+"”? Audio slots stay loaded.")) return;
  restore({...r.form,overrides:r.overrides},true);
  $("recipeNote").textContent="Loaded "+r.name+". Original A / B · "+r.files.join(" / ");
  status("Settings loaded. Check the files in A and B before generating.");
});
$("deleteRecipe").onclick=()=>withRecipes(entries=>{
  const i=+$("recipes").value;
  if(!entries[i] || !confirm("Delete saved setup “"+entries[i].name+"”?")) return;
  entries.splice(i,1);
  localStorage.setItem(recipeKey,JSON.stringify(entries));
  listRecipes(entries);$("recipeNote").textContent="Deleted saved setup.";
});
withRecipes(listRecipes);

// The integrated launcher serves this frame on the same local origin as Flash.
if(window.parent!==window){
  window.remixBridge={
    write(input){
      $("caption").value=input.caption;
      words.value=input.lyrics;
      $("bpm").value=input.bpm;
      $("seconds").value=input.duration;
      $("seed").value=input.seed==="-1"?"":input.seed;
      if($("engine").value==="flash") $("steps").value=input.steps||30;
      sections();draw();
    },
    read(){return {caption:$("caption").value,lyrics:words.value};},
    async load(key,id,name){
      if(!/^[a-f0-9]{32}$/.test(id)) throw Error("Select a finished Flash song first.");
      const item={name,id};
      await audio(item);
      select(key,item);
      $("decks").scrollIntoView({block:"start"});
    }
  };
}
