// Drive the real worklet with a simulated decoder and no audio device.
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
let Player;
vm.runInNewContext(fs.readFileSync(__dirname+"/../src/web/worklet.js","utf8"),{
  AudioWorkletProcessor:class { constructor(){this.port={postMessage(){}};} },
  sampleRate:48000,registerProcessor:(_,P)=>Player=P
});
const p=new Player();
const send=(kind,props={})=>p.port.onmessage({data:{kind,...props}});
const render=()=>p.process([],[[new Float32Array(128),new Float32Array(128)]]);
const chunk=(a,b)=>send("chunk",{start:a*48000,end:b*48000,samples:new Float32Array((b-a)*96000)});
send("speed",{value:2});
send("buffer",{seconds:45});
chunk(0,26);
send("play",{value:true,stream:true});
render();
assert.equal(p.state,"buffering");
chunk(26,89); render();
assert.equal(p.position,0);
chunk(89,90); render();
assert.equal(p.position,256);
p.position=90*48000-16;
render();
assert.equal(p.state,"buffering");
chunk(90,105);render();
assert.equal(p.position,90*48000-16);
send("end");render();
assert.equal(p.state,"playing");
send("reset");chunk(0,1);
send("play",{value:true,stream:false});render();
assert.equal(p.state,"playing");
for (const action of ["release","seek","end","off","speed"]){
  send("reset"); chunk(0,46);
  send("play",{value:true,stream:true});render();
  assert.equal(p.position,0);
  if(action==="off") send("buffer",{seconds:0});
  else if(action==="speed") send("speed",{value:1});
  else send(action,{position:0});
  render();
  assert.equal(p.state,"playing");
  send("buffer",{seconds:45});
}
console.log("Streaming startup, 2x refill, stored audio, release, seek, finish, bypass and speed passed.");
for (const speed of [1.7,2.5]){
  send("reset");
  send("buffer",{seconds:90});
  send("speed",{value:speed});
  send("play",{value:true,stream:true});
  const target=90*speed*48000;
  // Only the first two render blocks needs samples in this threshold check.
  send("chunk",{start:0,end:target-1,samples:new Float32Array(2048)});
  render(); assert.equal(p.position,0);
  send("chunk",{start:target-1,end:target,samples:new Float32Array(2)});
  render(); assert.equal(p.state,"playing");
  send("buffer",{seconds:Infinity});
  render(); assert.equal(p.state,"buffering");
  send("end"); render(); assert.equal(p.state,"playing");
}
console.log("90s startup at 170% and 250%, plus Full song, passed.");
