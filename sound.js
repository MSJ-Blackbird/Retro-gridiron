// v3.2 sound: retro sound effects made on the fly with Web Audio (no sound files). iPhone only allows audio after a tap,
// so the audio context starts on the first touch. Options > Sound turns it off. SFX.play(name), SFX.crowd(on).
"use strict";
(()=>{let ac=null,master=null,amb=null,noiseBuf=null;
const on=()=>!(window.S&&S.set&&S.set.snd===false);
function init(){if(ac||!on())return;const A=window.AudioContext||window.webkitAudioContext;if(!A)return;try{ac=new A();master=ac.createGain();master.gain.value=.55;master.connect(ac.destination);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch(e){ac=null}}
addEventListener("pointerdown",()=>{init();if(ac&&ac.state=="suspended")ac.resume()},{capture:true});
const T=()=>ac.currentTime;
function tone(type,f0,f1,dur,vol,delay){const o=ac.createOscillator(),g=ac.createGain(),t=T()+(delay||0);o.type=type;o.frequency.setValueAtTime(f0,t);if(f1!=null)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05)}
function noise(type,freq,q,dur,vol,attack,delay){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),t=T()+(delay||0);s.buffer=noiseBuf;f.type=type;f.frequency.value=freq;f.Q.value=q;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+(attack||.005));g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t,Math.random());s.stop(t+dur+.05)}
const FX={
  hut:()=>{tone("square",180,150,.07,.18);tone("square",200,160,.08,.18,.14)},
  whistle:()=>{const o=ac.createOscillator(),l=ac.createOscillator(),lg=ac.createGain(),g=ac.createGain(),t=T();o.type="sine";o.frequency.value=2900;l.frequency.value=38;lg.gain.value=90;l.connect(lg);lg.connect(o.frequency);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.09,t+.02);g.gain.setValueAtTime(.09,t+.28);g.gain.exponentialRampToValueAtTime(.001,t+.38);o.connect(g);g.connect(master);o.start(t);l.start(t);o.stop(t+.4);l.stop(t+.4)},
  throw:()=>noise("highpass",1800,.7,.18,.12,.06),
  catch:()=>{tone("triangle",520,380,.06,.25);noise("bandpass",900,2,.05,.12)},
  thud:()=>{tone("sine",95,45,.16,.45);noise("lowpass",260,.8,.12,.35)},
  crunch:()=>{tone("sine",80,38,.22,.55);noise("lowpass",500,.9,.2,.45);noise("bandpass",1500,1.5,.08,.2)},
  kick:()=>{tone("sine",140,50,.15,.5);noise("bandpass",700,1,.06,.2)},
  cheer:()=>noise("bandpass",900,.6,1.4,.16,.25),
  roar:()=>{noise("bandpass",850,.5,2.4,.26,.35);noise("bandpass",1700,.8,1.8,.1,.4)},
  boo:()=>{noise("bandpass",350,.8,1.3,.16,.3);tone("sawtooth",110,90,.9,.03)},
  td:()=>{[523,659,784,1047].forEach((f,i)=>tone("square",f,null,i==3?.45:.12,.11,i*.11));FX.roar()},
  first:()=>{tone("square",660,null,.07,.08);tone("square",880,null,.1,.08,.08);FX.cheer()},
  click:()=>tone("square",900,700,.03,.05),
  miss:()=>{tone("square",300,200,.18,.08);tone("square",220,150,.25,.08,.16)},
};
function play(n){if(!on())return;init();if(!ac||ac.state!="running"||!FX[n])return;try{FX[n]()}catch(e){}}
// crowd murmur under the whole game
function crowd(onf){if(!ac||!on()){if(amb){try{amb.s.stop()}catch(e){}amb=null}return}if(onf&&!amb){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;s.loop=true;f.type="bandpass";f.frequency.value=700;f.Q.value=.4;g.gain.value=.035;s.connect(f);f.connect(g);g.connect(master);s.start();amb={s,g}}
  else if(!onf&&amb){try{amb.s.stop()}catch(e){}amb=null}}
window.SFX={play,crowd};
})();
