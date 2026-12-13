const {schedule,tempo,bounce}=require("./build.js");
const assert=require("node:assert/strict");
const rate=48000;
for(const bpm of [120,135,145,150,155,165,170]){
  const x=new Float32Array(rate*20);
  for(let t=0;t<x.length;t+=rate*60/bpm) x.fill(.5,Math.round(t),Math.round(t)+1000);
  const result=tempo(x,rate);
  assert.equal(result.bpm,bpm);
  assert.ok(Math.abs(result.offset)<.01);
}
const p={speed:125,bpm:120,offset:0,first:4,cycle:4,rise:2,drops:"",gap:1,ladder:70,filter:80,pump:40,riser:60};
const map=schedule(p,18);
assert.deepEqual(map.map(d=>d.end),[8,16]);
assert.ok(map[0].amount<map[1].amount);
assert.deepEqual(schedule({...p,drops:"4, 6, 7"},18).map(d=>d.end),[8,12,14]);
const x=new Float32Array(rate*18).fill(.25);
const out=bounce({channels:[x],rate,p,clip:x});
assert.equal(out.byteLength,44+6*rate*18/1.25);
const audio=Buffer.from(out);
const at=t=>audio.readIntLE(44+6*Math.floor(t*rate/1.25),3);
assert.ok(at(2)>0);
assert.equal(at(7.7),0);
assert.ok(at(8.01)>0);
assert.equal(at(15.8),0);
assert.ok(at(16.01)>0);
console.log("Tempo, staircase, speed, WAV length, breaks and bass returns passed.");

// Three times tape speed must triple frequency and divide duration by three.
const sine=Float32Array.from({length:rate},(_,i)=>0.5*Math.sin(2*Math.PI*440*i/rate));
const tape=Buffer.from(bounce({channels:[sine],rate,p:{tapeOnly:true,speed:300}}));
assert.equal(tape.length,44+6*16000);
let crossings=0;
for(let i=50;i<15950;i++){
  if(tape.readIntLE(44+6*i,3)<=0 && tape.readIntLE(44+6*i+6,3)>0) crossings++;
}
assert.ok(Math.abs(crossings*rate/15900-1320)<4);
const custom={...p,pick:8,overrides:{8:{gap:2,amount:.35,rise:1}}};
const second=schedule(custom,18)[1];
assert.equal(second.start,14);
assert.equal(second.amount,.35);
const wet=Buffer.from(bounce({channels:[x],rate,p:custom,preview:true}));
const dry=Buffer.from(bounce({channels:[x],rate,p:{...custom,dry:true},preview:true}));
assert.equal(wet.length,dry.length);
assert.equal(wet.readIntLE(44+6*96000,3),0);
assert.ok(dry.readIntLE(44+6*96000,3)>0);
console.log("300% tape pitch and duration, individual edits and dry comparison passed.");

// Reverse the last two beats before drop one, retrigger before drop two.
const ramp=Float32Array.from({length:rate*18},(_,i)=>i/(rate*36));
const fx={...p,speed:100,gap:0,filter:0,pump:0,riser:0,ladder:0,flip:true};
const flipped=Buffer.from(bounce({channels:[ramp],rate,p:fx}));
const sampleAt=t=>flipped.readIntLE(44+6*Math.round(t*rate),3)/8388607;
assert.ok(sampleAt(7.2)>sampleAt(7.8));
assert.ok(Math.abs(sampleAt(15.125)-sampleAt(15.625))<1e-6);
assert.ok(Math.abs(sampleAt(8.5)-8.5/36)<1e-6);
assert.equal(flipped.length,44+6*ramp.length);
console.log("Reverse, retrigger, return to beat and duration passed.");

// Continuous drive must bypass cuts even with a saved aggressive edit.
const drive={...fx,drive:true,gap:2,pump:100,filter:100,riser:0,overrides:{4:{gap:3}}};
const kept=Buffer.from(bounce({channels:[ramp],rate,p:drive}));
assert.deepEqual(kept,Buffer.from(bounce({channels:[ramp],rate,p:{...drive,dry:true}})));
const quiet=new Float32Array(rate*10);
const layer=opts=>Buffer.from(bounce({channels:[quiet],rate,p:{...drive,...opts}}));
const drums=layer({reinforce:55});
for(const t of [0,1,6,7,7.5,8,8.5,9]){
  const start=44+Math.round(t*rate)*6;
  assert.ok(drums.subarray(start,start+1200*6).some(v=>v));
}
assert.notDeepEqual(layer({acidRoot:"0",reinforce:55}),drums);
assert.deepEqual(layer({acidRoot:"",reinforce:55}),drums);
assert.notDeepEqual(layer({riser:52}),layer({riser:0}));
console.log("Continuous drive bypass, kick across peaks, optional acid and build layers passed.");
