// Post-production only. No notation or audio from here enters Flash.
(function(root){
"use strict";
const hz=n=>440*2**((n-69)/12);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// Scan short windows of the finished mix. Pick strong midrange pitches,
// ignoring sub bass and rejecting flat/noisy frames. No assumed key.
function follow(samples,rate,bpm){
  const beat=60/bpm, step=beat/2;
  const size=Math.floor(Math.min(.17,step*.88)*rate);
  const win=Float32Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(size-1)));
  const coeff=Array.from({length:39},(_,i)=>2*Math.cos(2*Math.PI*hz(50+i)/rate));
  const buf=new Float32Array(size), notes=[];
  for(let k=0;k*step*rate<samples.length;k++){
    const start=Math.round((k+.08)*step*rate);
    let power=0;
    for(let j=0;j<size;j++){
      buf[j]=(samples[start+j]||0)*win[j];
      power+=buf[j]*buf[j];
    }
    if(power<size*1e-8){notes.push(null);continue;}
    let best=0, pitch=null, sum=0;
    for(let j=0;j<coeff.length;j++){
      const c=coeff[j];
      let a=0,b=0;
      for(let t=0;t<size;t++){const x=buf[t]+c*a-b;b=a;a=x;}
      const v=a*a+b*b-c*a*b;
      sum+=v;
      if(v>best){best=v;pitch=j+50;}
    }
    notes.push(best>sum*.135 && best>power*size*.008?pitch:null);
  }
  return notes;
}

function layers(notes,bpm,low,seconds){
  const parts=[[],[]], unit=30/bpm;
  const duration=seconds/unit;
  for(let i=0;i<notes.length;i++){
    const bar=Math.floor(i/8), slot=i%8, part=bar%32;
    if(notes[i]==null || i>=duration) continue;
    const n=notes[i], shift=low?-12:0;
    const add=(track,time,len,key,vel)=>{
      if(time>=duration) return;
      parts[track].push({time,len:Math.min(len,duration-time),key:key+shift,vel});
    };
    // Echo the actual motif. Leave holes for the lead, with little turnarounds
    // at phrase ends. The second voice uses the local phrase's own notes.
    const fill=bar%4===3 && slot>=4;
    if(slot%2===1 || fill || (part>=16 && slot===2)){
      add(0,i+.06,fill?.40:.78,n,slot===3?102:84);
      if(fill && slot%2===1) add(0,i+.53,.36,n+12,72);
    }
    if((bar>=4 || notes.length<40) && (slot===0 || slot===4 || (part>=12 && slot===6))){
      const answer=notes[i+1]??n;
      add(1,i+.33,slot===0?2.45:1.36,answer>76?answer:answer+12,part>=16?88:64);
    }
  }
  return parts;
}

// Standard MIDI file with two separate, editable, non-percussion channels.
function midi(parts,bpm){
  const u32=x=>[x>>>24,x>>>16&255,x>>>8&255,x&255];
  const ascii=s=>Array.from(s,c=>c.charCodeAt(0));
  const varint=n=>{const a=[n&127];while(n>>=7)a.unshift(128|(n&127));return a;};
  const bytes=[...ascii("MThd"),...u32(6),0,1,0,3,1,224];
  function track(body){
    body.push(0,255,47,0);
    bytes.push(...ascii("MTrk"),...u32(body.length));
    for(const v of body)bytes.push(v);
  }
  track([0,255,81,3,...u32(Math.round(60000000/bpm)).slice(1)]);
  parts.forEach((notes,ch)=>{
    const name=ascii(ch?"High answer":"Offbeat riff");
    const body=[0,255,3,name.length,...name];
    let last=0;
    for(const e of notes){
      const start=Math.max(last,Math.round(e.time*240)),end=Math.max(start+1,Math.round((e.time+e.len)*240));
      body.push(...varint(start-last),144+ch,e.key,e.vel,...varint(end-start),128+ch,e.key,0);
      last=end;
    }
    track(body);
  });
  return Uint8Array.from(bytes).buffer;
}

// Render a quiet, pitched-only stem starting at the same zero as the source.
function stem(parts,bpm,seconds){
  const rate=48000,count=Math.round(seconds*rate),unit=rate*30/bpm;
  const out=new ArrayBuffer(44+count*4), w=new DataView(out);
  function tag(i,s){for(const c of s)w.setUint8(i++,c.charCodeAt(0));}
  const u32=(i,x)=>w.setUint32(i,x,true), u16=(i,x)=>w.setUint16(i,x,true);
  tag(0,"RIFF");u32(4,out.byteLength-8);tag(8,"WAVEfmt ");u32(16,16);u16(20,1);u16(22,2);
  u32(24,rate);u32(28,rate*4);u16(32,4);u16(34,16);tag(36,"data");u32(40,count*4);
  const voices=parts.map(events=>({events,j:0,a:0,b:0,lp:0,bp:0,smooth:0}));
  const delay=new Float32Array(rate*2);
  let depth=0,pwm=0,chorus=0;
  for(let i=0;i<count;i++){
    const tick=i/unit, beat=(tick/2)%1;
    if(i%32===0){
      const bar=tick/8;
      depth=.35+.5*Math.min(1,bar/16)+.14*Math.sin(Math.PI*bar/4);
      pwm=.5+.21*Math.sin(2*Math.PI*.31*i/rate);
      chorus=Math.round(rate*(.015+.003*Math.sin(2*Math.PI*.48*i/rate)));
    }
    let left=0,right=0;
    for(let k=0;k<2;k++){
      const p=voices[k];
      let e=p.events[p.j];
      while(e && tick>=e.time+e.len)e=p.events[++p.j];
      if(!e || tick<e.time) continue;
      if(p.last!==e){p.last=e;p.step=hz(e.key)/rate;p.f=0;}
      const age=(tick-e.time)*unit;
      p.a=(p.a+p.step)%1;p.b=(p.b+p.step*(k?.994:1.005))%1;
      const x=(p.a<pwm?1:-1)-2*pwm+1+1.2*(p.b-.5);
      if(i%32===0 || !p.f){
        const cutoff=320+(600+depth*2200)*(.4+.6*Math.exp(-age/6200));
        p.f=2*Math.sin(Math.PI*cutoff/rate);
      }
      p.lp+=p.f*p.bp;
      p.bp+=p.f*(x-p.lp-.6*p.bp);
      p.smooth+=p.f*(p.lp-p.smooth);
      const env=clamp(Math.min(age/350,((e.time+e.len)-tick)*unit/840),0,1);
      const v=Math.tanh(p.smooth)*env*e.vel/440;
      left+=v*(k?.62:1);right+=v*(k?1:.62);
    }
    const pump=.2+.8*(1-Math.exp(-beat*7))*(1-Math.exp(-(1-beat)*24));
    const pos=i%delay.length;
    const echo=delay[(pos-Math.round(unit*3)+delay.length)%delay.length];
    delay[pos]=.5*(left+right)+.28*echo;
    const side=delay[(pos-chorus+delay.length)%delay.length]*.3;
    const gain=32767*pump*Math.min(1,(count-i)/2000);
    w.setInt16(44+4*i,gain*Math.tanh(left+side+.26*echo),true);
    w.setInt16(46+4*i,gain*Math.tanh(right-side+.26*echo),true);
  }
  return out;
}
if(typeof module!=="undefined")module.exports={follow,layers,midi,stem};
if(typeof WorkerGlobalScope!=="undefined" && root instanceof WorkerGlobalScope){
  root.onmessage=({data:{samples,rate,seconds,bpm,low}})=>{
    const parts=layers(follow(samples,rate,bpm),bpm,low,seconds);
    if(!parts.some(v=>v.length))return root.postMessage({error:"No clear pitched notes found. Try a more melodic take."});
    const mid=midi(parts,bpm),wav=stem(parts,bpm,seconds);
    root.postMessage({mid,wav},[mid,wav]);
  };
}
})(globalThis);
