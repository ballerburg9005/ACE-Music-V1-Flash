// ==UserScript==
// @name         ACE Music Flash • Dancecore
// @namespace    ballerburg9005/ACE-Music-V1-Flash
// @version      1.1
// @description  Reversible Music sampling experiment for the stock ACE Music page.
// @match        http://127.0.0.1:23765/*
// @match        http://localhost:23765/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function installDancecore(){
  "use strict";
  // In the local helper page, create a bookmark with the same self-contained code.
  if (location.protocol === "file:") {
    const bookmark = document.getElementById("bookmark");
    if (bookmark) bookmark.href = "javascript:" + encodeURIComponent("("+installDancecore.toString()+")(true)");
    return;
  }
  if (!["127.0.0.1","localhost"].includes(location.hostname)) return;
  const reset = document.getElementById("sampling-reset");
  const form = document.getElementById("form");
  const penalty = form?.elements.namedItem("sampling.music.penalty");
  if (!reset || !penalty) {
    if (document.currentScript === null && /ACE Music/i.test(document.title))
      console.warn("Dancecore: the stock sampling table was not found.");
    return;
  }
  const existing = document.getElementById("dancecore-box");
  if (existing) {
    const details = existing.closest("details");
    if(details) details.open = true;
    existing.scrollIntoView({block:"center"});
    return;
  }
  const group = reset.closest("p") || reset;
  const box = document.createElement("div");
  box.id = "dancecore-box";
  box.style.cssText = "padding:10px 12px;margin:8px 0;border-radius:9px;border:1px solid #47685f;background:#182d30;color:#eaf9f5;font:13px/1.5 system-ui";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.id = "dancecore-switch";
  toggle.style.cssText = "cursor:pointer;border:1px solid #85e7cc;border-radius:6px;padding:6px 12px;color:#85e7cc;background:transparent;font-weight:600";
  const note = document.createElement("div");
  note.style.marginTop = "6px";
  note.textContent = "Music repetition penalty → 1.15. Allows more short repeats. If a loop gets stuck, switch back. Keeps your other settings.";
  const info = document.createElement("div");
  info.setAttribute("role","status");
  box.append(toggle,note,info);
  const steps = form.elements.namedItem("steps");
  if(steps && steps.defaultValue!=="30"){
    const label=document.createElement("label");
    const check=document.createElement("input");
    check.type="checkbox";
    check.id="dancecore-steps";
    const key="ace.dancecore.steps30";
    try { check.checked=localStorage.getItem(key)==="yes"; } catch {}
    if(check.checked && steps.value==="15") steps.value="30";
    check.onchange=()=>{
      try { localStorage.setItem(key,check.checked?"yes":"no"); } catch {}
      if(check.checked) steps.value="30";
      else if(steps.value==="30") steps.value="15";
      steps.dispatchEvent(new Event("input",{bubbles:true}));
    };
    label.append(check," Default to 30 DiT steps in this browser");
    box.append(label);
  }
  group.after(box);
  let saved = null;
  function paint(){
    const active = saved !== null;
    toggle.setAttribute("aria-pressed",String(active));
    toggle.textContent = active ? "Dancecore ON · restore "+saved : "Try Dancecore";
    toggle.style.background = active ? "#85e7cc" : "transparent";
    toggle.style.color = active ? "#102621" : "#85e7cc";
    if(active) info.textContent = "Experimental · same seed recommended for comparison.";
  }
  function sync(){
    if(saved!==null && +penalty.value !== 1.15){
      saved=null;
      info.textContent="Manual or loaded settings active.";
      paint();
    }
    const win = form.elements.namedItem("sampling.music.window");
    toggle.disabled = !penalty.value || !win?.value || +win.value===0;
    if(toggle.disabled) info.textContent=penalty.value?"Set Music window above zero to enable repetition control.":"Waiting for Flash settings…";
    else if(saved===null && info.textContent!=="Manual or loaded settings active.") info.textContent="";
  }
  toggle.onclick=()=>{
    const before = penalty.value;
    if(saved===null) {
      saved=before;
      penalty.value="1.15";
    } else {
      penalty.value=saved;
      saved=null;
    }
    info.textContent="";
    paint();
    for(const type of ["input","change"]) penalty.dispatchEvent(new Event(type,{bubbles:true}));
  };
  reset.addEventListener("click",()=>{saved=null; info.textContent=""; paint(); queueMicrotask(sync);});
  form.addEventListener("input",sync);
  // The stock page fills defaults and song options via direct value assignments.
  const timer=setInterval(()=>{if(box.isConnected) sync(); else clearInterval(timer);},500);
  paint();sync();
  if(arguments[0] === true){
    const details=box.closest("details");
    if(details) details.open=true;
    box.scrollIntoView({block:"center"});
  }
})();
