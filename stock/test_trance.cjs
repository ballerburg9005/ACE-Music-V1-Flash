const {arrange,render}=require("./trance.js");
const assert=require("node:assert/strict");
for(const cycle of [32,64,96]) for(const variation of [0,1,2]){
  const low=arrange({cycle,variation}), high=arrange({cycle,variation,low:false});
  assert.equal(low.bars,228);
  assert.equal(low.peak,cycle);
  low.voices.forEach((v,k)=>{
    const entry=[0,cycle/4,cycle/2,cycle][k];
    v.forEach((bar,i)=>{
      assert.equal(bar.reduce((n,e)=>n+e[1],0),8);
      assert.equal(bar.some(([degree])=>degree!==null),i>=entry);
      bar.forEach(([degree],j)=>{
        if(degree!==null) assert.equal(high.voices[k][i][j][0],degree+7);
      });
    });
  });
}
const audio=Buffer.from(render({seconds:20,bpm:120}));
assert.equal(audio.length,44+20*48000*4);
let total=0,downbeat=0,offbeat=0;
for(let i=0;i<20*48000;i++){
  const v=audio.readInt16LE(44+i*4);
  if(i%24000<1000)downbeat+=Math.abs(v);
  if(i%24000>=12000 && i%24000<13000)offbeat+=Math.abs(v);
  total+=Math.abs(v);
}
console.log({downbeat,offbeat});assert.ok(downbeat<offbeat*.65);
assert.ok(total>48000*20*100);
console.log("Voice entries, octave shift, bar lengths, duration and silent sidechain pulse passed.");
