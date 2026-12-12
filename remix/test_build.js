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
