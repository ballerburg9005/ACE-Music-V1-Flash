// One arrangement feeds the Flash score and the independent synth stem.
(function(root){
"use strict";
const scale=[0,2,3,5,7,8,10]; // A natural minor
const mod=(n,d)=>((n%d)+d)%d;
function midi(degree){return 57+12*Math.floor(degree/7)+scale[mod(degree,7)];}
function abcPitch(degree){
  const octave=Math.floor((midi(degree)-60)/12);
  const l="ABCDEFG"[mod(degree,7)];
  return octave<1?l+",".repeat(-octave):l.toLowerCase()+"'".repeat(octave-1);
}
function arrange({seconds=420,bpm=130,cycle=64,low=true,variation=0}={}){
  if(!(seconds>0 && seconds<=600 && bpm>=30 && bpm<=300 && [32,64,96].includes(cycle))) throw Error("Check length, BPM and build length.");
  const bars=Math.ceil(seconds*bpm/240);
  const chords=[[0,-2,2,-1],[0,3,-2,-1],[0,2,-1,3]][variation%3];
  const voices=[[],[],[],[]];
  const shift=low?-7:0;
  const peak=Math.max(1,Math.min(cycle,Math.floor(bars*.8)));
  const cell=[[0,4,2,7],[2,0,4,6],[4,2,0,4]][variation%3];
  for(let i=0;i<bars;i++){
    const chord=chords[Math.floor(i/2)%4];
    const turn=Math.floor(i/8)%4;
    const answer=i%4===3;
    const lift=i>=peak && (i%cycle<8 || i>bars-9);
    // Change the answering phrase every eight bars without losing the hook.
    const lead=cell.map((v,j)=>chord+v+7+shift+(answer && j===3?turn-2:0));
    // Each bar contains eight eighth notes. Voices enter once and stay in.
    voices[0].push([[lead[0],3],[lead[1],1],[lead[2],2],[lead[3]+(lift?7:0),2]]);
    voices[1].push(i<peak/4?[[null,8]]:[
      [null,1],[chord+11+shift,2],[chord+9+shift,2],[chord+7+shift,3]]);
    voices[2].push(i<peak/2?[[null,8]]:[
      [chord+14+shift,2],[chord+(answer?16:18)+shift,3],[chord+(lift?21:16)+shift,3]]);
    const top=chord+18+shift;
    voices[3].push(i<peak?[[null,8]]:i%4===3?[[top-2,3],[top,3],[top+3,2]]:
      [[top+([0,-2,3,0][turn]),8]]);
  }
  const lines=["X:1","M:4/4","L:1/8","Q:1/4="+bpm,"K:Am"];
  voices.forEach((voice,k)=>{
    lines.push("V:"+(k+1)+" clef=treble");
    const text=voice.map(bar=>bar.map(([d,n])=>(d===null?"z":abcPitch(d))+(n===1?"":n)).join("")+"|");
    for(let j=0;j<bars;j+=8) lines.push(text.slice(j,j+8).join(""));
  });
  return {abc:lines.join("\n"),voices,peak,bars,bpm,seconds,cycle};
}
function render(options,progress=()=>{}){
  const {voices,peak,seconds,bpm,cycle}=arrange(options);
  const rate=48000, count=Math.round(rate*seconds), eighth=rate*30/bpm;
  const out=new ArrayBuffer(44+count*4), w=new DataView(out);
  function tag(i,s){for(const c of s)w.setUint8(i++,c.charCodeAt(0));}
  const u32=(i,x)=>w.setUint32(i,x,true), u16=(i,x)=>w.setUint16(i,x,true);
  tag(0,"RIFF");u32(4,out.byteLength-8);tag(8,"WAVEfmt ");u32(16,16);u16(20,1);u16(22,2);
  u32(24,rate);u32(28,rate*4);u16(32,4);u16(34,16);tag(36,"data");u32(40,count*4);
  const parts=voices.map(v=>({events:v.flat(),j:0,end:0,a:0,b:0,lp:0,bp:0,smooth:0}));
  const delay=new Float32Array(rate*2);
  const tau=2*Math.PI;
  let open=0,pwm=0,chorus=0;
  for(let i=0;i<count;i++){
    const bar=i/(8*eighth), beat=(bar*4)%1;
    if(i%32===0){
      const ramp=Math.min(1,bar/peak);
      // Keep most of the previous peak. The next climb starts higher.
      open=bar<peak ? .16+.84*ramp:.70+.18*((bar-peak)%cycle)/cycle+.12*Math.min(1,bar/(peak*2));
      pwm=.5+.21*Math.sin(tau*.31*i/rate);
      chorus=Math.round(rate*(.015+.003*Math.sin(tau*.48*i/rate)));
    }
    if(i%rate===0) progress(Math.floor(100*i/count));
    let left=0,right=0;
    for(let k=0;k<parts.length;k++){
      const p=parts[k];
      if(i>=p.end){
        const [degree,n]=p.events[p.j++] || [null,8];
        p.start=p.end;p.end+=n*eighth;
        p.step=degree===null?0:440*2**((midi(degree)-69)/12)/rate;
      }
      if(!p.step) continue;
      p.a=(p.a+p.step)%1;p.b=(p.b+p.step*(k===1 ? .994:1.005))%1;
      const x=(p.a<pwm?1:-1)-2*pwm+1+1.2*(p.b-.5);
      if(i%32===0 || p.f===undefined){
        const hz=310+(650+open*2450)*(k===1 ? .65:1)*(.42+.58*Math.exp(-(i-p.start)/7200));
        p.f=2*Math.sin(Math.PI*hz/rate);
      }
      p.lp+=p.f*p.bp;
      p.bp+=p.f*(x-p.lp-.54*p.bp);
      p.smooth+=p.f*(p.lp-p.smooth);
      const env=Math.max(0,Math.min(1,(i-p.start)/280,(p.end-i)/660));
      const v=Math.tanh(p.smooth)*env*(k===0 ? .28:.2);
      left+=v*(k===2 ? .55:1);right+=v*(k===1 ? .55:1);
    }
    // The quarter-note envelope has no audible trigger.
    const pump=.24+.76*(1-Math.exp(-beat*6))*(1-Math.exp(-(1-beat)*28));
    const pos=i%delay.length;
    const echo=delay[mod(pos-Math.round(eighth*3),delay.length)];
    delay[pos]=.5*(left+right)+.32*echo;
    const side=delay[mod(pos-chorus,delay.length)]*.3;
    const gain=32767*pump*Math.min(1,(count-i)/2000);
    w.setInt16(44+4*i,gain*Math.tanh(left+side+.26*echo),true);
    w.setInt16(46+4*i,gain*Math.tanh(right-side+.26*echo),true);
  }
  return out;
}
root.trance={arrange,render};
if(typeof module!=="undefined")module.exports=root.trance;
if(typeof WorkerGlobalScope!=="undefined" && root instanceof WorkerGlobalScope){
  root.onmessage=e=>{
    const wav=render(e.data,percent=>root.postMessage({percent}));
    root.postMessage({wav},[wav]);
  };
}
})(globalThis);
