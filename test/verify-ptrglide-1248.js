'use strict';
/* 1.248 — Hilal's report (2026-12-16): arrow and circle still jump,
   direction to the pin draws late. Causes: dot/halo planted on the
   raw 1 s fix; pointer glide per-CALL (walking = calls only on the
   fix, 15-40%/s); CSS transform transitions double-smoothing.
   Fix: dispLoc frame glide, time-based pointer glide + rAF
   continuation, transitions removed. Simulated consecutive fixes. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const css=fs.readFileSync(dir+'/style.css','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c===String.fromCharCode(10))st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c===String.fromCharCode(92))k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
 throw new Error('unbalanced '+name)}
const T={lat:22.9333,lng:57.5333};
function off(eastM,northM,acc){const t=Math.PI/180;return{
 lat:T.lat+(northM/6371000)/t,
 lng:T.lng+(eastM/(6371000*Math.cos(T.lat*t)))/t,acc:acc||10}}
function world(){
 const lineEl={className:''},ptrEl={style:{},children:[lineEl]};
 let clock=0;
 const sb={console,Math,Date,performance:{now:()=>clock},
  document:{getElementById:id=>id==='mePtr'?ptrEl:null},
  myLoc:null,navTarget:null,mapObj:{getBearing:()=>0},
  gpsCourse:null,gpsCourseTs:0,azNative:null,azNativeTs:0,heading:null};
 vm.createContext(sb);
 vm.runInContext([extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
  extractFn(src,'phoneHeading'),extractFn(src,'ptrHeading'),
  'let ptrGreen=false;','let ptrSmooth=null, ptrKey=\'\';','let ptrFrozen=false;',
  'let dispLoc=null,dispGoal=null,dispAnim=false,dispLastTs=0;',
  extractFn(src,'dispTau'),extractFn(src,'dispStep'),
  extractFn(src,'updatePtr')].join('\n'),sb);
 return{sb,ptrEl,get:e=>vm.runInContext(e,sb),setClock:v=>{clock=v},
  setDisp:o=>vm.runInContext('dispLoc='+JSON.stringify(o)+';dispGoal='+JSON.stringify(o),sb),
  disp:()=>vm.runInContext('dispLoc',sb)};
}
function rot(w){const m=/rotate\(([\d.-]+)deg\)/.exec(w.ptrEl.style.transform||'');
 return m?parseFloat(m[1]):null}
// 1) standing wander: raw fixes jump +-8 m each second, acc 10
{const w=world();const hav=w.get('hav');
 w.setDisp(off(0,0));let maxStep=0,maxDev=0,prev=off(0,0),rawJump=0,prevRaw=off(0,0);
 const fixes=[[8,3],[-6,5],[5,-7],[-8,-2],[7,6],[-4,-6],[6,1],[-7,4],[3,-5],[-5,7]];
 fixes.forEach((f,i)=>{
   const raw=off(f[0],f[1]);rawJump=Math.max(rawJump,hav(prevRaw.lat,prevRaw.lng,raw.lat,raw.lng));prevRaw=raw;
   w.get('dispGoal='+JSON.stringify(raw));
   for(let fr=1;fr<=60;fr++){w.get('dispStep('+(i*1000+fr*16.7)+')');
     const d=w.disp();maxStep=Math.max(maxStep,hav(prev.lat,prev.lng,d.lat,d.lng));prev={lat:d.lat,lng:d.lng};
     maxDev=Math.max(maxDev,hav(T.lat,T.lng,d.lat,d.lng));}
 });
 ok('raw wander really jumps (>10 m)',rawJump>10,rawJump.toFixed(1));
 ok('displayed dot never teleports (frame step <0.35 m)',maxStep<0.35,maxStep.toFixed(3));
 ok('displayed dot stays calmer than raw (dev <6 m)',maxDev<6,maxDev.toFixed(2));
}
// 2) walking east 1.4 m/s: display follows with small lag, no jumps
{const w=world();const hav=w.get('hav');
 w.setDisp(off(0,0));let maxStep=0,prev=off(0,0),lag=0;
 for(let s=1;s<=20;s++){w.get('dispGoal='+JSON.stringify(off(1.4*s,0,5)));
   for(let fr=1;fr<=60;fr++){w.get('dispStep('+((s-1)*1000+fr*16.7)+')');
     const d=w.disp();maxStep=Math.max(maxStep,hav(prev.lat,prev.lng,d.lat,d.lng));prev={lat:d.lat,lng:d.lng};}
   lag=hav(off(1.4*s,0).lat,off(1.4*s,0).lng,w.disp().lat,w.disp().lng);}
 ok('walking: frame step <0.2 m',maxStep<0.2,maxStep.toFixed(3));
 ok('walking: lag behind true fix <4 m',lag<4,lag.toFixed(2));
}
// 3) pointer: far pin, direction swings 90 deg, calls sparse + rAF frames
{const w=world();w.sb.navTarget={lat:T.lat,lng:T.lng};
 w.sb.myLoc=off(0,-300);w.setDisp(off(0,-300));w.sb.gpsCourse=0;w.sb.gpsCourseTs=Date.now();
 w.setClock(0);w.get('updatePtr()');
 ok('seeds north (0)',Math.abs(rot(w))<1,String(rot(w)));
 w.sb.myLoc=off(-300,0);w.setDisp(off(-300,0)); // pin now due east
 let t90=null;
 for(let ms=16;ms<=3000;ms+=16){w.setClock(ms);w.get('updatePtr()');
   if(t90===null&&Math.abs(rot(w)-90)<5)t90=ms;}
 ok('arrow reaches new pin direction (<5 deg) within 1.5 s',t90!==null&&t90<=1500,String(t90));
}
// 4) standing shiver: raw bearing +-6 deg at 10 Hz, arrow stays calm
{const w=world();w.sb.navTarget={lat:T.lat,lng:T.lng};
 w.sb.myLoc=off(0,-100);w.setDisp(off(0,-100));
 w.setClock(0);w.get('updatePtr()');
 let amp=0;
 for(let i=1;i<=100;i++){const a=(i%2?6:-6)*Math.PI/180;
   const p=off(-100*Math.sin(a),-100*Math.cos(a));w.sb.myLoc=p;w.setDisp(p);
   w.setClock(i*100);w.get('updatePtr()');amp=Math.max(amp,Math.abs(((rot(w)+540)%360)-180));}
 ok('standing shiver: arrow amplitude <2.5 deg',amp<2.5,amp.toFixed(2));
}
// 5) deliberate turn while standing arrives fast
{const w=world();w.sb.navTarget={lat:T.lat,lng:T.lng};
 w.sb.myLoc=off(0,-100);w.setDisp(off(0,-100));
 w.setClock(0);w.get('updatePtr()');
 w.sb.myLoc=off(-100,0);w.setDisp(off(-100,0));
 let t=null;
 for(let ms=16;ms<=3000;ms+=16){w.setClock(ms);w.get('updatePtr()');
   if(t===null&&Math.abs(rot(w)-90)<5)t=ms;}
 ok('deliberate turn: within 5 deg in <1.5 s',t!==null&&t<=1500,String(t));
}
// 6) CSS double-smoothing gone
ok('no CSS transform transition on .mePtr',!/\.mePtr\{[^}]*transition/.test(css));
ok('no CSS transform transition on .meDot',!/\.meDot\{[^}]*transition/.test(css));
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
