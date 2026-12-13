"use strict";
// The same timing map drives the drawing, preview and full bounce.
// All positions are expressed in the original recording's seconds.
function schedule(p, seconds) {
  if(!(p.bpm>=30 && p.bpm<=300 && p.cycle>=2 && p.first>=1 && p.rise>=1 && p.offset>=-20)) throw Error("Check tempo and bar counts.");
  const bar=240/p.bpm;
  const custom=p.drops.trim();
  const drops=custom?custom.split(/[,\s]+/).map(Number):[];
  if(!custom) for(let i=+p.first;i*bar+(+p.offset)<seconds;i+=+p.cycle) drops.push(i);
  if(drops.some((d,i)=>!Number.isFinite(d)||d<=0||(i && d<=drops[i-1])))
    throw Error("Enter increasing bar numbers separated by commas.");
  const result=[];
  for(const d of drops) {
    const end=d*bar+(+p.offset);
    if(end<=0 || end>=seconds) continue;
    const edit=p.overrides?.[d] || {};
    const rise=edit.rise ?? +p.rise;
    const gap=p.drive?0:(edit.gap ?? +p.gap);
    const start=Math.max(result.length?result.at(-1).end+bar/4:0,end-rise*bar);
    if(end-start<=gap*bar/4+0.02) throw Error("Drops too close for this break.");
    result.push({start,end,bar:d,gap,amount:edit.amount});
  }
  return result.map((item,i)=>({...item,amount:item.amount ?? 1-p.ladder/100*(1-(i+1)/result.length)}));
}

// Onset-envelope autocorrelation for steady four-on-the-floor material.
// Prefer harmonically supported tempi, fold toward dance tempi.
function tempo(x, rate) {
  const hop=Math.round(rate/200);
  const onset=new Float32Array(Math.floor(Math.min(rate*90,x.length)/hop));
  let low=0,prev=0;
  for(let i=0;i<onset.length;i++){
    let energy=0;
    for(let j=i*hop;j<(i+1)*hop;j++){
      low+=0.023*(x[j]-low);
      energy+=low*low;
    }
    const v=Math.sqrt(energy/hop);
    onset[i]=Math.max(0,v-prev); prev=v;
  }
  let best=0,bpm=0,phase=0;
  for(let candidate=84;candidate<=188;candidate++){
    const period=60*rate/(candidate*hop);
    const bins=new Float64Array(96);
    for(let i=0;i<onset.length;i++){
      const index=Math.round(96*(i/period%1))%96;
      bins[index]+=onset[i];
    }
    // Fold over the exact beat length, avoiding cumulative phase errors.
    for(let k=0;k<96;k++){
      const score=(bins[k]+0.6*(bins[(k+95)%96]+bins[(k+1)%96]))*
        (candidate>=115 && candidate<=178?1.05:1);
      if(score>best){best=score;bpm=candidate;phase=k;}
    }
  }
  if(!bpm) throw Error("No steady pulse detected. Enter BPM by hand.");
  return {bpm,offset:+((phase>48?phase-96:phase)/96*60/bpm).toFixed(3)};
}

// Precompute a compact polyphase low-pass resampler for changes in tape speed.
function kernel(speed) {
  const fc=Math.min(1,1/speed)*0.96;
  return Array.from({length:256},(_,phase)=>{
    const h=Float64Array.from({length:32},(_,k)=>{
      const x=k-15-phase/256;
      return (x?Math.sin(Math.PI*fc*x)/(Math.PI*x):fc)*(0.5+0.5*Math.cos(Math.PI*x/16));
    });
    const sum=h.reduce((a,b)=>a+b);
    return h.map(v=>v/sum);
  });
}

function bounce({channels,rate,p,clip,preview}) {
  const source=channels[0], speed=p.speed/100, beat=60/p.bpm;
  if(!(speed>=0.6 && speed<=3)) throw Error("Tape speed must be 60–300%.");
  const map=p.tapeOnly?[]:schedule(p,source.length/rate);
  if(!map.length && !p.tapeOnly) throw Error("First drop falls outside A. Reduce the first bar count.");
  const selected=map.find(d=>d.bar===Number(p.pick)) || map[0];
  const from=preview?Math.max(0,selected.start-beat*2):0;
  const until=preview?Math.min(source.length/rate,selected.end+beat*6):source.length/rate;
  const count=Math.floor((preview?(until-from)*rate:source.length)/speed);
  const out=new ArrayBuffer(44+count*6), view=new DataView(out);
  function tag(i,t){for(const ch of t) view.setUint8(i++,ch.charCodeAt(0));}
  function u32(i,n){view.setUint32(i,n,true);}
  function u16(i,n){view.setUint16(i,n,true);}
  tag(0,"RIFF");u32(4,out.byteLength-8);tag(8,"WAVEfmt ");u32(16,16);u16(20,1);u16(22,2);
  u32(24,rate);u32(28,rate*6);u16(32,6);u16(34,24);tag(36,"data");u32(40,count*6);
  let n=0,random=12345,hiss=0,alpha=0,sweep=0,clipStart=0;
  const lp=[0,0], echoLow=[0,0];
  const echoAlpha=1-Math.exp(-2*Math.PI*850*speed/rate);
  let noiseLow=0;
  const drums=(p.reinforce||0)/100;
  const root=p.acidRoot!=="" && p.acidRoot!=null ? 65.4064*2**(+p.acidRoot/12) : 0;
  // Root, fifth and octave work over major and minor. Tied steps glide.
  const riff=[0,0,12,7,0,12,0,19,12,0,7,12,0,7,0,12];
  const notes=riff.map(semi=>root*2**(semi/12));
  const dt=speed/rate;
  let osc=0,hz=root,low=0,band=0;
  const glide=1-Math.exp(-dt/.022);
  const bank=speed===1?null:kernel(speed);
  function read(x,pos){
    if(!bank) return x[Math.floor(pos)];
    const base=Math.floor(pos), h=bank[Math.floor((pos-base)*256)];
    let v=0;
    for(let k=0;k<32;k++) v+=h[k]*(x[base+k-15]||0);
    return v;
  }
  function write(i,ch,v){
    const q=Math.round(Math.max(-1,Math.min(1,v))*8388607), j=44+i*6+ch*3;
    view.setUint8(j,q);view.setUint8(j+1,q>>8);view.setUint8(j+2,q>>16);
  }
  if(p.tapeOnly || p.dry){
    for(let i=0;i<count;i++){
      const pos=from*rate+i*speed;
      const left=read(source,pos);
      write(i,0,left);
      write(i,1,channels[1]?read(channels[1],pos):left);
    }
    return out;
  }
  if(clip){
    while(clipStart<clip.length && Math.abs(clip[clipStart])<0.025) clipStart++;
    if(clipStart===clip.length) throw Error("B is silent.");
  }
  function sample(x,pos){
    const k=Math.floor(pos),f=pos-k;
    return x[k]*(1-f)+(x[k+1]||0)*f;
  }
  for(let i=0;i<count;i++){
    const t=from+i*speed/rate;
    while(n<map.length && t>=map[n].end) n++;
    const next=map[n], building=next && t>=next.start;
    const timeLeft=building?next.end-t:0;
    const gap=building?next.gap*beat:0;
    const progress=building?Math.min(1,(t-next.start)/(next.end-gap-next.start)):0;
    const rise=building?progress*next.amount:0;
    const since=n?t-map[n-1].end:Infinity;
    const fade=building && gap>0?Math.min(1,Math.max(0,(timeLeft-gap)/0.012))
      :n && map[n-1].gap>0?Math.min(1,since/0.003):1;
    const phase=((t-p.offset)/beat%1+1)%1;
    const pump=p.drive?1:1-p.pump/100*(0.35+0.65*rise)*Math.sin(Math.PI*Math.min(1,phase*2))**2;
    if(!(i%32)){
      alpha=1-Math.exp(-2*Math.PI*(45+1100*rise**3)/rate);
      sweep=1-Math.exp(-2*Math.PI*(120+7300*rise**3)/rate);
    }
    random=(Math.imul(1664525,random)+1013904223)>>>0;
    const noise=random/2147483648-1;
    hiss+=sweep*(noise-hiss);
    const period=beat/(progress>.875?8:progress>.65?4:progress>.35?2:1);
    const roll=(period-timeLeft%period)%period;
    let extra=p.drive?0:rise*rise*p.riser/100*(0.13*hiss+0.16*noise*Math.exp(-roll*75));
    if(clip && building) {
      const pos=clipStart+roll*rate*2**(progress*(p.semitones??12)/12);
      if(pos<clip.length-1) extra+=sample(clip,pos)*rise*((p.volume??55)/100)*
        Math.min(1,roll/0.004,(period-roll)/0.005,(clip.length-pos)/rate/0.005);
    }
    // Recut the last two beats in source time, before tape resampling.
    // Blend each splice back to the dry signal to avoid clicks.
    let cut=0,mix=0;
    if(!p.drive && p.flip && building && timeLeft>gap){
      const stop=next.end-gap;
      const span=Math.min(beat*2,stop-next.start);
      const elapsed=t-(stop-span);
      if(elapsed>=0){
        const mode=n%4;
        const slices=[1,4,8,2][mode];
        const size=span/slices;
        const index=Math.floor(elapsed/size);
        const pos=elapsed-index*size;
        const reverse=mode===0 || (mode>=2 && index%2===1);
        cut=stop-span+(reverse?size-pos:pos);
        mix=Math.min(1,pos/.004,(size-pos)/.004)*next.amount;
      }
    }
    // Continuous drive leaves the source on its original grid. Only the
    // added upper layers move, with an eight-bar release to a sustained layer.
    let send=0;
    if(p.drive){
      const tail=n ? map[n-1].amount*(.45+.55*Math.max(0,1-since/(32*beat))) : 0;
      const intensity=p.riser/100;
      const offbeat=(phase+.5)%1;
      noiseLow+=echoAlpha*(noise-noiseLow);
      const bright=noise-noiseLow;
      const openHat=Math.exp(-offbeat*12);
      const crash=Math.exp(-since*4);
      extra+=rise*rise*intensity*(.13*(hiss-noiseLow)+.16*bright*Math.exp(-roll*75))+
        tail*intensity*bright*(.10*openHat+.19*crash);
      send=intensity*(.25*rise+.36*tail);
      if(t>=+p.offset && (drums || root)){
        const tick=(t-p.offset)/beat*4;
        const step=Math.floor(tick)%16;
        const frac=tick-Math.floor(tick);
        const sec=phase*beat;
        const attack=Math.min(1,sec/.002);
        const kick=Math.sin(2*Math.PI*(54*sec+2.8*(1-Math.exp(-sec*58))))*attack*Math.exp(-sec*17);
        const hat=bright*(.10*openHat+.06*Math.exp(-frac*13)*(step%2));
        extra+=drums*(.42*kick+hat*(1+tail*.65)+.07*bright*Math.exp(-sec*180));
        if(root){
          const slide=step===3 || step===7 || step===11;
          hz=slide?hz+glide*(notes[step]-hz):notes[step];
          osc=(osc+dt*hz)%1;
          const accent=step===2 || step===7 || step===14;
          const env=Math.exp(-frac*(slide?1.2:4));
          const cutoff=260+(420+rise*1900+tail*1100)*(env+(accent ? .45 : 0));
          const f=2*Math.sin(Math.PI*Math.min(.12,cutoff*dt));
          low+=f*band;
          band+=f*((2*osc-1)-low-.32*band);
          const gate=slide?1:Math.min(1,frac*25,(1-frac)*8);
          extra+=(p.acidMix??40)/100*.22*gate*(.32+.68*env)*Math.tanh(low*1.6);
        }
      }
    }
    const filter=p.drive?0:rise*p.filter/100;
    for(let ch=0;ch<2;ch++){
      const channel=channels[ch]||source;
      let x=read(channel,from*rate+i*speed);
      if(mix) x+=(read(channel,cut*rate)-x)*mix;
      if(p.drive && send>0){
        const delay=(ch===0 ? .75 : 1.5)*beat;
        const delayed=t>=delay?read(channel,(t-delay)*rate):0;
        echoLow[ch]+=echoAlpha*(delayed-echoLow[ch]);
        x+=send*(delayed-echoLow[ch]);
      }else echoLow[ch]=0;
      lp[ch]+=alpha*(x-lp[ch]);
      let v=((x-filter*lp[ch])*pump+extra)*fade;
      if(Math.abs(v)>.94) v=Math.sign(v)*(.94+.06*Math.tanh((Math.abs(v)-.94)/.06));
      write(i,ch,v);
    }
  }
  return out;
}
if(typeof document==="undefined" && typeof self!=="undefined"){
  self.onmessage=e=>{
    try {
      const job=e.data;
      if(job.detect) return self.postMessage(tempo(job.channels[0],job.rate));
      const wave=bounce(job);
      self.postMessage({wave},[wave]);
    } catch(error) {self.postMessage({error:error.message});}
  };
}
if(typeof module!=="undefined") module.exports={bounce,schedule,tempo};
