'use strict';
/* 1.265 — Hilal's three field reports:
   (1) map hangs in zoom in/out: azimuth renders coalesce to one rAF,
       applyHeadingUp never setBearings during a user gesture or a
       zoom (setBearing cancels the zoom animation/gesture), disp
       tick renders only on real movement, halo setData cached.
   (2) after deviating the arrow takes time to turn yellow: smoothed
       front >=22 deg sustained 700 ms yellows fast, not waiting for
       2 m lateral at a shallow angle.
   (3) parallel it sometimes yellows for a second or two: a perp
       spike >=2 m with a parallel front (GPS wander) no longer
       yellows unless large or sustained 2 s. 2 m rule stands. */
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
let rafQ=[];
const sb={console,__now:1000000,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 mapObj:{getBearing:()=>bearing},
 gpsCourse:null,gpsCourseTs:0,
 phoneHeading:()=>phone,
 navTargetHidden:()=>false,
 requestAnimationFrame:cb=>{rafQ.push(cb)},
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
 sb.gpsCourse=null;sb.gpsCourseTs=0;sb.navTargetHidden=()=>false;sb.dispLoc=null;
 delete ptr._ts;delete ptr._anim;delete ptr._smPh;delete ptr._smPhTs;
 delete ptr._devSince;delete ptr._perpSince;ptr.style.opacity='1'}

// Earn green parallel 500 m south, heading north
reset();sb.myLoc=off(0,-500);phone=0;for(let i=0;i<5;i++)step(200);
ok('parallel earns GREEN',green(),line.className);
// (2) Real deviation: front turns 35 deg, still ON the line (perp 0).
// 1.264 stayed green until 2 m lateral (~seconds); now yellow fast.
phone=35;let yellowAt=-1;
for(let i=0;i<20;i++){step(100);if(!green()&&yellowAt<0)yellowAt=(i+1)*100}
ok('deviation 35deg on line: YELLOW fast (<=1.6 s)',yellowAt>0&&yellowAt<=1600,'yellowAt='+yellowAt);
// Course parallel alone cannot re-earn while front deviated
sb.gpsCourse=0;sb.gpsCourseTs=sb.__now;step(100);
ok('parallel course + deviated front: stays YELLOW',!green(),line.className);
sb.gpsCourse=null;
// Front back parallel: green again
phone=0;for(let i=0;i<10;i++)step(100);
ok('front back parallel: GREEN re-earned',green(),line.className);
// Heading noise swings while parallel: green holds
for(const a of[15,-20,25,-35,40,18,-15,0]){phone=a;step(200)}
ok('heading noise swings on line: GREEN holds',green(),line.className);
phone=0;for(let i=0;i<5;i++)step(200);
// (3) Wander perp spike: offset 2.4 m east for 1 s, front parallel
let flashed=false;
for(let i=0;i<10;i++){sb.myLoc=off(2.4,-480);phone=0;step(100);if(!green())flashed=true}
ok('perp spike 2.4 m 1 s, front parallel: no yellow flash',!flashed&&green(),line.className);
sb.myLoc=off(0,-470);step(200);
ok('back on line: GREEN',green(),line.className);
// Sustained parallel offset >=2 m: 2 m rule still yellows (after 2 s)
let yAt=-1;
for(let i=0;i<40;i++){sb.myLoc=off(2.4,-460);phone=0;step(100);if(!green()&&yAt<0)yAt=(i+1)*100}
ok('perp 2.4 m sustained: YELLOW by 2.6 s (2 m rule stands)',yAt>0&&yAt<=2600,'yAt='+yAt);
// Large perp spike yellows at once even front parallel
reset();sb.myLoc=off(0,-500);phone=0;for(let i=0;i<5;i++)step(200);
sb.myLoc=off(5,-480);phone=0;step(100);
ok('perp 5 m: YELLOW at once',!green(),line.className);
// Perp 2.1 m with deviated heading: yellow (1.264 behaviour kept)
reset();sb.myLoc=off(0,-500);phone=0;for(let i=0;i<5;i++)step(200);
phone=25;sb.myLoc=off(2.1,-480);step(200);step(200);
ok('perp 2.1 m heading 25: YELLOW',!green(),line.className);
// Deviated course chord, front parallel, on line: green holds
reset();sb.myLoc=off(0,-500);phone=0;for(let i=0;i<5;i++)step(200);
sb.gpsCourse=30;for(let i=0;i<10;i++){sb.__now+=1000;sb.gpsCourseTs=sb.__now;step(0)}
ok('deviated chord 10 s front parallel: GREEN holds',green(),line.className);
sb.gpsCourse=null;

// (1a) Azimuth render coalescing
let renders=0;rafQ=[];
const sb2={console,requestAnimationFrame:cb=>rafQ.push(cb),
 renderCompass:()=>renders++,renderArrow:()=>{},renderHomeArrow:()=>{},
 applyHeadingUp:()=>{},updatePtr:()=>{}};
vm.createContext(sb2);
vm.runInContext('let azRenderPending=false;\n'+extractFn(src,'scheduleAzRender'),sb2);
for(let i=0;i<20;i++)vm.runInContext('scheduleAzRender()',sb2);
ok('20 azimuth pushes queue ONE render frame',rafQ.length===1,'rafQ='+rafQ.length);
rafQ.splice(0).forEach(cb=>cb());
ok('one frame renders once',renders===1,'renders='+renders);

// (1b) applyHeadingUp never setBearings during gesture/zoom
let setB=0,zooming=false;
const sb3={console,__now:2000000,
 headingUp:true,mapGesturing:false,navTarget:null,myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>40,navTargetHidden:()=>false,
 mapObj:{setBearing:()=>setB++,easeTo:()=>setB++,isZooming:()=>zooming,getBearing:()=>0},
 requestAnimationFrame:cb=>rafQ.push(cb)};
sb3.Date={now:()=>sb3.__now};
vm.createContext(sb3);
vm.runInContext(['let lastBearingApplied=0,smHeading=0,smHeadingTs=0,mapGreenLock=false,greenRelSince=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'effHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp')].join('\n'),sb3);
const run3=e=>vm.runInContext(e,sb3);
rafQ=[];
run3('mapGesturing=true');
for(let i=0;i<10;i++){sb3.__now+=100;run3('applyHeadingUp()')}
ok('during user gesture: zero setBearing',setB===0,'setB='+setB);
run3('mapGesturing=false');zooming=true;
for(let i=0;i<10;i++){sb3.__now+=100;run3('applyHeadingUp()')}
ok('during zoom: zero setBearing',setB===0,'setB='+setB);
zooming=false;
for(let i=0;i<30;i++){sb3.__now+=100;run3('applyHeadingUp()')}
ok('after zoom: bearing applies again',setB>0,'setB='+setB);

// (1c) Halo setData cache
let setDataN=0;
const sb4={console,myLoc:off(0,-100,10),dispLoc:off(0,-100,10),
 mapObj:{getSource:()=>({setData:()=>setDataN++})}};
vm.createContext(sb4);
vm.runInContext([extractFn(src,'hav'),
 'function ensureHalo(){return true}',
 extractFn(src,'renderHalo')].join('\n'),sb4);
vm.runInContext('renderHalo();renderHalo();renderHalo()',sb4);
ok('halo same centre x3: setData once',setDataN===1,'setDataN='+setDataN);
sb4.dispLoc=off(3,-100,10);vm.runInContext('renderHalo()',sb4);
ok('halo moved 3 m: setData again',setDataN===2,'setDataN='+setDataN);

// Static wiring checks
ok('gesture handlers wired (originalEvent)',
 src.includes("['movestart','zoomstart','rotatestart']")&&src.includes('mapGesturing=true'));
ok('disp tick renders only on movement',
 src.includes('hav(lr.lat,lr.lng,dispLoc.lat,dispLoc.lng)>=0.25'));
ok('version 1.265',src.includes("APP_VERSION='1.265'"));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
