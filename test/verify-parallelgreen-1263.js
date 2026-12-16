'use strict';
/* 1.263 — Hilal's field report (screenshot: remaining 1.30 km, arrow up,
   pin up, visibly parallel, line still yellow; «والله تعبت») + his order
   to delete the thick 'near' arrow of 1.262 («احذف السهم المريب»).
   Green is earned by either witness parallel within 10 deg (phone front
   OR fresh GPS course) — a lagging/bent chord no longer blocks earning
   while his front parallels the pin — lost at >=15 with no parallel
   front; deviated course + parallel front holds at most 8 s, then
   yellow and no front-only re-earn until the course aligns/stales.
   The 'near' class/CSS are gone and the <=12 m fade is back. */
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
const line={className:'mePtrLine'};
const ptr={style:{},children:[line]}; // no classList: 'near' toggle must be gone
let phone=null,bearing=0;
const T={lat:22.9333,lng:57.5333};
const sb={console,__now:1000000,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 mapObj:{getBearing:()=>bearing},
 gpsCourse:null,gpsCourseTs:0,
 phoneHeading:()=>phone,
 navTargetHidden:()=>false,
 requestAnimationFrame:()=>{},
 performance:{now:()=>sb.__now},
 L:a=>a};
sb.Date={now:()=>sb.__now};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrChordHoldSince=0,ptrChordBlock=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\';',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
const green=()=>line.className==='mePtrLine on';
function off(eastM,northM,acc){const t=Math.PI/180;return{
 lat:T.lat+(northM/6371000)/t,
 lng:T.lng+(eastM/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function step(ms){sb.__now+=ms;run('updatePtr()')}
function reset(){run('ptrGreen=false;ptrChordHoldSince=0;ptrChordBlock=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';');
 sb.gpsCourse=null;sb.gpsCourseTs=0;sb.navTargetHidden=()=>false;sb.dispLoc=null;delete ptr._ts;delete ptr._anim;ptr.style.opacity='1'}

// THE screenshot: far (1.30 km), front parallel (0), fresh course bent 18 off
// (lagging chord) — was YELLOW in 1.262, must be GREEN now.
reset();sb.myLoc=off(0,-1300);phone=0;sb.gpsCourse=18;sb.gpsCourseTs=sb.__now;step(50);
ok('1.30 km front parallel + bent course 18: GREEN (the screenshot)',green(),line.className);
// course witness alone parallel earns too
reset();sb.myLoc=off(0,-1300);phone=40;sb.gpsCourse=5;sb.gpsCourseTs=sb.__now;step(50);
ok('course parallel 5, front away: GREEN (walking witness)',green(),line.className);
// not parallel yet: both witnesses >10 stays yellow (no green-at-21 return)
for(const a of[21,15,11]){reset();sb.myLoc=off(0,-1300);phone=a;step(50);
 ok(a+' deg off: still YELLOW',!green(),line.className)}
reset();sb.myLoc=off(0,-1300);phone=10;step(50);
ok('10 deg off: GREEN (visible parallel)',green(),line.className);
// hysteresis: holds to <15, yellow at 15 when front also deviated
phone=14;step(50);ok('green holds at 14 (hysteresis)',green(),line.className);
phone=15;step(50);ok('15 deg front deviation: YELLOW',!green(),line.className);
// deviated course + parallel front: green holds <=8 s, then yellow, no re-earn
reset();sb.myLoc=off(0,-1300);phone=0;sb.gpsCourse=30;sb.gpsCourseTs=sb.__now;step(50);
ok('front parallel, course 30: GREEN at once',green(),line.className);
for(let i=0;i<7;i++){sb.__now+=1000;sb.gpsCourseTs=sb.__now;step(0)}
ok('still GREEN inside 8 s hold',green(),line.className);
sb.__now+=1500;sb.gpsCourseTs=sb.__now;step(0);
ok('after 8 s deviated course: YELLOW (genuine deviation)',!green(),line.className);
step(50);ok('front alone cannot re-earn while course deviated',!green(),line.className);
sb.gpsCourse=3;sb.gpsCourseTs=sb.__now;step(50);
ok('course aligns: GREEN again',green(),line.className);
// real deviation both witnesses: yellow at once
phone=30;sb.gpsCourse=30;sb.gpsCourseTs=sb.__now;step(50);
ok('front+course deviated 30: YELLOW at once',!green(),line.className);
// hidden pin still no green
reset();sb.myLoc=off(0,-1300);phone=0;step(50);sb.navTargetHidden=()=>true;step(50);
ok('hidden pin parallel: no green',!green(),line.className);
// near pin: 19 m front parallel + bent course earns green live
reset();sb.myLoc=off(0,-19);phone=0;sb.gpsCourse=25;sb.gpsCourseTs=sb.__now;step(50);
ok('19 m front parallel + course 25: GREEN',green(),line.className);
// suspicious arrow deleted: no near CSS, no toggle, fade back <=12 m
ok('style.css has no .mePtr.near rules',!css.includes('.mePtr.near'));
ok('app.js has no near class toggle',!src.includes("classList.toggle('near'"));
reset();sb.myLoc=off(0,-10);phone=0;step(50);
ok('<=12 m fade back to .25 (arrow as before 1.262)',ptr.style.opacity==='.25',ptr.style.opacity);
ok('version 1.263',src.includes("APP_VERSION='1.263'"));

// 1.263 addition: near, map+arrow+pin together. Frozen arrow holds its
// GEOGRAPHIC angle: map rotates 40 deg under it, screen angle follows.
reset();sb.myLoc=off(0,-19);phone=0;step(50);step(50);
const tFrozen=ptr.style.transform;
bearing=40;step(50);
ok('frozen near arrow follows map rotation (geo held)',ptr.style.transform.includes('rotate(320deg)'),tFrozen+' -> '+ptr.style.transform);
bearing=0;step(50);
ok('map back: arrow back to pin-up',ptr.style.transform.includes('rotate(0deg)'),ptr.style.transform);
ok('near map desired always smoothed pin bearing',src.includes('desired=applyHeadingUp._tbSm;proof=0;rate=60')&&!src.includes('else{desired=smHeading;band=5;proof=250;rate=60}'));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
