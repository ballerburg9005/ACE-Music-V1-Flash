const {follow,layers,midi,stem}=require("./trance.js");
const assert=require("node:assert/strict");
const rate=8000,seconds=12;
const samples=Float32Array.from({length:rate*seconds},(_,i)=>.4*Math.sin(Math.PI*2*i*(i<6*rate?440:330)/rate));
const notes=follow(samples,rate,120);
assert.equal(notes[2],69);
assert.equal(notes[32],64);
assert.ok(follow(new Float32Array(rate),rate,120).every(n=>n===null));
const original=layers(notes,120,false,seconds);
const low=layers(notes,120,true,seconds);
for(let i=0;i<2;i++){
  assert.ok(low[i].length>0);
  low[i].forEach((e,j)=>assert.deepEqual({...e,key:e.key+12},original[i][j]));
}
const mid=Buffer.from(midi(low,120));
assert.equal(mid.toString("ascii",0,4),"MThd");
assert.equal(mid.readUInt16BE(10),3);
const wave=Buffer.from(stem(low,120,seconds));
assert.equal(wave.length,44+4*seconds*48000);
assert.ok(wave.subarray(44).some(v=>v!==0));
console.log("Pitch tracking, silent input, separate octave, MIDI and stereo export passed.");
