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
function select(key,item) {
  slots[key] = item;
  const preview = $("preview"+key);
  if (preview.firstChild) URL.revokeObjectURL(preview.firstChild.src);
  preview.replaceChildren();
  $("label"+key).textContent = item?.name || "Empty";
  if (item?.file) { player(preview,item.file); if(key==="A") preview.firstChild.onloadedmetadata=draw; }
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
function settings() {
  const inputs = [...document.querySelectorAll("input[id],select,textarea")];
  for(const el of inputs) if(!el.reportValidity()) throw Error("Check the numeric fields.");
  const p = Object.fromEntries(inputs.map(el=>[el.id,el.type==="range" ? +el.value : el.value.trim()]));
  p.a=slots.A; p.b=slots.B; p.cue=$("cue").checked;p.chop=$("chop").checked;p.review=$("review").checked;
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
  const result=await request("/motif",{...p,a,b,draft,lyrics:p.words,score:undefined});
  $("score").value=result.abc;
  $("stats").textContent="Changed bars from A / B · "+result.changed.join(" / ")+" of "+result.eligible+
    " eligible. Voices "+result.voices.join(" / ")+" → "+result.target+
    (result.estimated?". Section timing estimated from lyric lines.":".");
  $("editor").open=true;
  pending={p,opts};
  if(p.review || !result.changed.some(Boolean)) {
    status("Review the score. "+(!result.changed.some(Boolean)?"No pitch changes. Try another reference or phrase.":"Press Render when ready."));
    return;
  }
  return render(result.abc);
}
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
  link.href=el.querySelector("audio").src; link.download=item.name; link.textContent="Download"; row.append(link);
  if(p.engine!=="Build") button(row,"Restore",()=>{
    preset(p.engine,Object.fromEntries(Object.entries(p).filter(([k])=>!["a","b","score","query","review","cue","chop"].includes(k))));
    $("review").checked=p.review; $("cue").checked=p.cue; $("chop").checked=p.chop; draw(); select("A",p.a);select("B",p.b);sections();
  });
  $("takes").prepend(el);
}
async function run(n,editing=false) {
  if(busy) return;
  busy=true; cancelled=false;
  $("go").disabled=$("variants").disabled=$("render").disabled=true; $("stop").disabled=false;
  try {
    const base=editing?pending.p:settings();
    if(!editing) pending=null;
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
    $("go").disabled=$("variants").disabled=false; $("render").disabled=!pending; $("stop").disabled=true;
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
function description(p) {
  if(!p.cue) return p.caption;
  return p.caption+". "+p.rise+"-bar crescendos "+(p.drops?"leading into drops after bars "+p.drops:"every "+p.cycle+" bars")+
    ", each bigger than the last. Ascending vocal hook, lifting pitch, accelerating snare roll, thinning bass"+
    (+p.gap?", "+p.gap+" beats of silence":"")+", then the kick and bass slam back together.";
}
function controls() {
  const p={};
  for(const id of ["bpm","cycle","first","gap","speed","offset","rise","drops","ladder","pump","filter","riser"]){
    if(!$(id).checkValidity()) throw Error("Check "+id);
    p[id]=$(id).value;
  }
  return p;
}
function draw(){
  const c=$("curve"),ctx=c.getContext("2d");
  ctx.clearRect(0,0,c.width,c.height);
  try {
    const p=controls();
    const seconds=$("previewA").firstChild?.duration || +$("seconds").value || 150;
    const map=schedule(p,seconds),x=t=>t/seconds*900;
    let last=0;
    ctx.lineWidth=3;
    for(const d of map){
      ctx.fillStyle="#2a3731"; ctx.fillRect(x(last),103,x(d.start-last),22);
      ctx.fillStyle="#c5f679"; ctx.beginPath(); ctx.moveTo(x(d.start),125);
      ctx.lineTo(x(d.end-60/p.bpm*p.gap),125-d.amount*102);
      ctx.lineTo(x(d.end-60/p.bpm*p.gap),125);ctx.fill();
      ctx.fillStyle="#ffb36a";ctx.fillRect(x(d.end),10,2,115);
      if(x(d.end-last)>38){ctx.font="18px system-ui";ctx.fillText(d.bar,x(d.end)-19,148);}
      last=d.end;
    }
    $("timeline").textContent=map.length+" drops · "+(+p.bpm*p.speed/100).toFixed(1)+" BPM out · "+Math.round(seconds*100/p.speed)+" s · labels in bars";
  } catch(e){ $("timeline").textContent="Set BPM or estimate it from A for the timing preview."; }
}
for(const [label,values] of [
  ["Rolling 8",{first:8,cycle:8,rise:2,gap:0.25,ladder:25,pump:55,riser:30,drops:""}],
  ["Hands Up",{first:16,cycle:16,rise:4,gap:0.5,ladder:55,pump:45,riser:60,drops:""}],
  ["Staircase",{first:16,cycle:16,rise:4,gap:1,ladder:80,pump:50,riser:75,drops:"16, 32, 44, 52, 60, 68, 76, 84, 92, 100"}],
  ["Finale",{first:32,cycle:32,rise:16,gap:2,ladder:60,pump:20,riser:80,drops:""}]
]) button($("patterns"),label,()=>{
  for(const [k,v] of Object.entries(values)){ $(k).value=v; $(k).oninput?.(); }
  if(!$("bpm").value) $("bpm").value=145;
  $("cue").checked=true;draw();
});
document.addEventListener("input",draw);draw();
async function processAudio(action) {
  const message=$("fxstatus"), a=slots.A,b=slots.B;
  let worker;
  try {
    if(!a) throw Error("Choose audio in A first.");
    const detect=action==="detect", preview=action==="preview";
    const p=controls();
    if(!detect && !p.bpm) throw Error("Enter the source BPM or click Estimate A BPM.");
    if(!detect && $("chop").checked && !b) throw Error("Put a vocal sample in B first.");
    for(const id of ["preview","bounce","detect"]) $(id).disabled=true;
    message.textContent="Decoding audio locally…";
    const ctx=new OfflineAudioContext(2,1,48000);
    const decode=async ref=>ctx.decodeAudioData(await (await audio(ref)).arrayBuffer());
    const input=await decode(a);
    const channels=Array.from({length:Math.min(2,input.numberOfChannels)},(_,i)=>input.getChannelData(i).slice());
    const clip=!detect && $("chop").checked?(await decode(b)).getChannelData(0).slice(0,48000*15):null;
    worker=new Worker("/build.js");
    message.textContent=detect?"Finding the pulse…":"Rendering stereo WAV…";
    const result=await new Promise((resolve,reject)=>{
      worker.onmessage=e=>resolve(e.data);
      worker.onerror=e=>reject(Error(e.message));
      worker.postMessage({p,detect,preview,channels,clip,rate:48000},channels.map(ch=>ch.buffer));
    });
    if(result.error) throw Error(result.error);
    if(detect){
      $("bpm").value=result.bpm; $("offset").value=result.offset; draw();
      message.textContent="Rough pulse estimate. Check half or double tempo and downbeat before rendering.";
      return;
    }
    const item={file:new File([result.wave],"Build-"+Date.now()+".wav",{type:"audio/wav"})};
    item.name=item.file.name;
    const area=$("audition");
    if(area.firstChild) URL.revokeObjectURL(area.firstChild.src);
    area.replaceChildren();
    if(preview){
      player(area,item.file);
      message.textContent="First build plus the drop. Adjust, preview again, then render.";
      area.firstChild.play().catch(()=>{});
    } else {
      take(item,{...p,engine:"Build",a,b:$("chop").checked?b:null});
      message.textContent="24-bit WAV added to Takes. A is unchanged.";
    }
  } catch(e) {message.textContent=e.message;}
  finally {
    worker?.terminate();
    for(const id of ["preview","bounce","detect"]) $(id).disabled=false;
  }
}
for(const id of ["preview","bounce","detect"]) $(id).onclick=()=>processAudio(id);
