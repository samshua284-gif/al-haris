'use strict';
/* 1.264 — Hilal's order: yellow kept appearing/vanishing while walking
   parallel. Green is FIXED while parallel; yellow only at a real
   lateral deviation of 2 m from the pin line (line from where green
   was earned to the pin), or walking plainly away (>=90 deg). */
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
vm.runInContext(['let ptrGreen=false,ptrChordHoldSince=0,ptrChordBlock=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,ptrGreenLine=null,ptrCrossBlock=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'ptrCrossTrack'),extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
const green=()=>line.className==='mePtrLine on';
function off(eastM,northM,acc){const t=Math.PI/180;return{
 lat:T.lat+(northM/6371000)/t,
 lng:T.lng+(eastM/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function step(ms){sb.__now+=ms;run('updatePtr()')}
function reset(){run('ptrGreen=false;ptrChordHoldSince=0;ptrChordBlock=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;ptrGreenLine=null;ptrCrossBlock=0;');
 sb.gpsCourse=null;sb.gpsCourseTs=0;sb.navTargetHidden=()=>false;sb.dispLoc=null;delete ptr._ts;delete ptr._anim;ptr.style.opacity='1'}

// Earn green parallel 500 m south of pin, heading north (0)
reset();sb.myLoc=off(0,-500);phone=0;step(50);
ok('parallel earns GREEN',green(),line.className);
// Heading noise while parallel (the flicker): 15/25/40 deg swings, position on line
for(const a of[15,-20,25,-35,40,18,-15,0]){phone=a;step(200);
 ok('heading noise '+a+' on line: GREEN holds',green(),line.className)}
// Deviated course chord while front parallel: no 8 s yellow any more
sb.gpsCourse=30;sb.gpsCourseTs=sb.__now;phone=0;step(50);
for(let i=0;i<10;i++){sb.__now+=1000;sb.gpsCourseTs=sb.__now;step(0)}
ok('deviated chord 10 s, on line: GREEN holds (no flicker cap)',green(),line.className);
sb.gpsCourse=null;
// Gradual lateral deviation east, heading deviated 25 deg: green until 2 m
phone=25;
for(const e of[0.5,1,1.5,1.9]){sb.myLoc=off(e,-480);step(200);
 ok('lateral '+e+' m east: still GREEN',green(),line.className)}
sb.myLoc=off(2.1,-480);step(200);
ok('lateral 2.1 m east: YELLOW',!green(),line.className);
// Continuing same deviation: no re-earn/reset every 2 m
phone=25;sb.myLoc=off(4,-460);step(200);
ok('continuing deviation 4 m: still YELLOW',!green(),line.className);
phone=8;sb.myLoc=off(5,-440);step(200);
ok('shallow same-side heading 8 deg at 5 m: still YELLOW',!green(),line.className);
// Steering back toward pin (heading west of bearing): re-earns green
phone=-8;sb.myLoc=off(4.5,-430);step(200);
ok('steering back: GREEN re-earned',green(),line.className);
// West deviation symmetric
reset();sb.myLoc=off(0,-500);phone=0;step(50);
phone=-25;sb.myLoc=off(-1.9,-480);step(200);
ok('lateral 1.9 m west: GREEN',green(),line.className);
sb.myLoc=off(-2.1,-480);step(200);
ok('lateral 2.1 m west: YELLOW',!green(),line.className);
// Return within 1 m of line re-earns
phone=0;sb.myLoc=off(-0.5,-460);step(200);
ok('back within 1 m of line: GREEN',green(),line.className);
// Walking straight at pin from off-line earn point: cross-track stays ~0
reset();sb.myLoc=off(30,-400);phone=run('brg(myLoc.lat,myLoc.lng,navTarget.lat,navTarget.lng)');step(50);
ok('off-line earn heading at pin: GREEN',green(),line.className);
for(const f of[0.75,0.5,0.25]){sb.myLoc=off(30*f,-400*f);
 phone=run('brg(myLoc.lat,myLoc.lng,navTarget.lat,navTarget.lng)');step(200);
 ok('straight to pin f='+f+': GREEN',green(),line.className)}
// Walking plainly away: yellow at once (never noise)
reset();sb.myLoc=off(0,-500);phone=0;step(50);phone=180;step(200);
ok('turned away 180: YELLOW',!green(),line.className);
phone=0;step(200);
ok('turned back parallel: GREEN',green(),line.className);
// Not parallel yet still yellow (no green-at-21 return)
for(const a of[21,15,11]){reset();sb.myLoc=off(0,-500);phone=a;step(50);
 ok(a+' deg off, never earned: YELLOW',!green(),line.className)}
// Hidden pin: no green, line cleared
reset();sb.myLoc=off(0,-500);phone=0;step(50);sb.navTargetHidden=()=>true;step(50);
ok('hidden pin: no green',!green(),line.className);
// 1.264 addition (screenshot, remaining 11 m): arrow must reflect to pin
// near. Seed 11 m south of pin (arrow up/north), then pass to 11 m north
// (pin now south): arrow must glide round to ~180, not stay frozen up.
reset();sb.myLoc=off(0,-11);phone=0;step(50);step(50);
ok('11 m south: arrow up to pin',ptr.style.transform.includes('rotate(0deg)'),ptr.style.transform);
sb.myLoc=off(0,11);phone=0;
for(let i=0;i<300;i++)step(50);
const m=/rotate\(([-\d.]+)deg\)/.exec(ptr.style.transform);
const ang=m?((parseFloat(m[1])%360)+360)%360:-1;
ok('11 m north after passing pin: arrow reflected to pin (~180)',ang>170&&ang<190,ptr.style.transform);
// Circling to 11 m east of pin: pin west, arrow ~270
sb.myLoc=off(11,0);
for(let i=0;i<300;i++)step(50);
const m2=/rotate\(([-\d.]+)deg\)/.exec(ptr.style.transform);
const ang2=m2?((parseFloat(m2[1])%360)+360)%360:-1;
ok('11 m east: arrow re-aimed west to pin (~270)',ang2>260&&ang2<280,ptr.style.transform);
ok('version 1.264',src.includes("APP_VERSION='1.264'"));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
