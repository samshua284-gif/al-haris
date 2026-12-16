'use strict';
/* 1.260 — Hilal's field report (screenshot: remaining 19 m): deviating
   near the pin, about twenty metres out, the arrow neither turned
   yellow nor re-aimed at the pin; it stayed green in the phone's
   direction. Cause: the 1.223 arrival freeze held angle AND colour
   for the whole of R=max(20 m,acc). Fix: inside R but beyond the
   <=12 m fade zone, a real deviation (effective heading past a
   threshold widened by bearing uncertainty, 1.258 lagging-chord
   guard kept) goes live again — yellow + glide to the pin; aligned
   inside R stays frozen green exactly as before; on the pin
   (<=12 m) the freeze stays absolute. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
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
const line={className:'mePtrLine'};
const ptr={style:{},children:[line]};
let phone=null;
const T={lat:22.9333,lng:57.5333};
const sb={console,__now:1000000,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 mapObj:{getBearing:()=>0},
 gpsCourse:null,gpsCourseTs:0,
 phoneHeading:()=>phone,
 navTargetHidden:()=>false,
 requestAnimationFrame:()=>{},
 performance:{now:()=>sb.__now},
 L:a=>a};
sb.Date={now:()=>sb.__now};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrChordHoldSince=0,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\';',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
const green=()=>line.className==='mePtrLine on';
const rot=()=>{const m=/rotate\(([-\d.]+)deg\)/.exec(ptr.style.transform||'');return m?parseFloat(m[1]):null};
function off(eastM,northM,acc){const t=Math.PI/180;return{
 lat:T.lat+(northM/6371000)/t,
 lng:T.lng+(eastM/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function step(ms){sb.__now+=ms;run('updatePtr()')}
function frames(n){for(let i=0;i<n;i++)step(16)}
function reset(){run('ptrGreen=false;ptrChordHoldSince=0;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\'');
 sb.gpsCourse=null;sb.gpsCourseTs=0;sb.navTargetHidden=()=>false;sb.dispLoc=null;delete ptr._ts;delete ptr._anim}

// Hilal's case: approach aligned from far, freeze green at 19 m,
// then deviate 40 deg (phone front, course stale) with the pin
// bearing shifted to 45 deg: must turn YELLOW and re-aim to the pin.
reset();sb.myLoc=off(0,-100);phone=0;step(50);
ok('far aligned: green, arrow at pin (0)',green()&&Math.abs(rot())<1,line.className+' '+rot());
sb.myLoc=off(0,-19);step(50);
ok('19 m aligned: frozen green (arrival freeze kept)',green()&&run('ptrFrozen')===true,line.className);
sb.myLoc=off(-13.4,-13.4);phone=85;step(50); // 19 m, pin bearing 45, deviated 40
ok('19 m deviated 40 deg: YELLOW at once',!green(),line.className);
frames(240);
ok('19 m deviated: arrow re-aims to pin bearing 45',Math.abs(rot()-45)<3,String(rot()));
ok('19 m deviated: still yellow while deviated',!green(),line.className);
// return to alignment near the pin: green re-earned, then frozen stable
phone=45;step(50);frames(240);
ok('19 m realigned: green again',green(),line.className);
const t0=ptr.style.transform;
for(let i=0;i<20;i++){const a=(45+((i%5)-2)*3)*Math.PI/180;sb.myLoc=off(-19*Math.sin(a),-19*Math.cos(a));step(50)}
ok('19 m aligned jitter: angle frozen exactly, stays green',ptr.style.transform===t0&&green(),ptr.style.transform);

// small deviation inside R within bearing uncertainty: no unfreeze
reset();sb.myLoc=off(0,-19);phone=0;step(50);
phone=27;step(50);
ok('19 m deviation 27 deg (within uncertainty band): stays green frozen',green()&&run('ptrFrozen')===true,line.className);

// on the pin (<=12 m): freeze absolute even on a big deviation
reset();sb.myLoc=off(0,-10);phone=0;step(50);
const t1=ptr.style.transform;
phone=60;step(50);frames(10);
ok('10 m deviated 60 deg: arrival freeze absolute (green held, angle held, faded)',
 green()&&ptr.style.transform===t1&&ptr.style.opacity==='.25',line.className+' '+ptr.style.transform+' '+ptr.style.opacity);

// lagging chord near the pin (1.258 kept): fresh deviated course,
// phone front aligned -> green holds, frozen
reset();sb.myLoc=off(0,-19);phone=0;step(50);
sb.gpsCourse=40;sb.gpsCourseTs=sb.__now;step(50);
ok('19 m lagging chord, front aligned: green holds',green(),line.className);
// real walking deviation near the pin: course+front agree -> yellow
phone=40;step(50);
ok('19 m walking deviation course+front: yellow',!green(),line.className);

// accuracy-driven R: acc 60 at 45 m, modest deviation stays frozen,
// a large one goes live
reset();sb.myLoc=off(0,-45,60);phone=0;step(50);step(50);
ok('45 m acc60 aligned: frozen green',green()&&run('ptrFrozen')===true,line.className);
phone=30;step(50);
ok('45 m acc60 deviation 30 deg: wander guard keeps freeze',green(),line.className);
phone=50;step(50);
ok('45 m acc60 deviation 50 deg: yellow (live)',!green(),line.className);

// far deviation unchanged
reset();sb.myLoc=off(0,-100);phone=0;step(50);
phone=40;step(50);
ok('100 m deviated: yellow (unchanged)',!green(),line.className);
phone=0;step(50);
ok('100 m realigned: green (unchanged)',green(),line.className);

// hidden pin near: no green even aligned (1.252 kept)
reset();sb.myLoc=off(0,-19);phone=0;step(50);sb.navTargetHidden=()=>true;step(50);
ok('19 m hidden pin: no green',!green(),line.className);

// first fix inside R already deviated: seeds at pin, yellow
reset();sb.myLoc=off(-13.4,-13.4);phone=85;step(50);
ok('first fix 19 m deviated: seeded at pin bearing, yellow',Math.abs(rot()-45)<1&&!green(),rot()+' '+line.className);

ok('version 1.260',src.includes("APP_VERSION='1.260'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
