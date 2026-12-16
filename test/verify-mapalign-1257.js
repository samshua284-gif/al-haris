'use strict';
/* 1.257 — Hilal: another fix first (no revert yet); pointing the phone
   at the pin does not freeze the green arrow, it moves and comes back
   and does not line up with the map. Fix: smoothed heading (EMA tau
   1 s on effHeading), alignment on the smoothed heading (21/25 deg,
   600 ms sustained-release proof); while aligned the desired bearing
   is the pin bearing itself, so pin up + green arrow up, both fixed
   together, and a map left rotated glides back to pin-up instead of
   locking sideways (1.256). Sustained deviation: damped follow of
   the smoothed heading, one sweep. Simulation that chose this:
   straight at pin, azimuth swing +-28/+-40 deg, GPS course every 6 m
   — map travel 0 deg/60 s vs 1.256's 203/1111 deg, 0 flips. */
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

let phone=0,writes=0;
const sb={console,__now:1000000,__raf:[],
 navTarget:{lat:22.00436,lng:57.0},myLoc:{lat:22.0,lng:57.0,acc:4},dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,
 phoneHeading:()=>phone,
 navTargetHidden:()=>false,
 requestAnimationFrame:cb=>{sb.__raf.push(cb)}};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,
 setBearing(b){writes++;this.bearing=b},easeTo(o){writes++;this.bearing=o.bearing},
 getBearing(){return this.bearing}};
vm.createContext(sb);
vm.runInContext([
 'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0;',
 'let mapGreenLock=false,smHeading=null,smHeadingTs=0,greenRelSince=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),
 extractFn(src,'effHeading'),extractFn(src,'ptrHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp')
].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(frames){for(let i=0;i<frames;i++){sb.__now+=16;const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function tick(ms){sb.__now+=ms;run('applyHeadingUp()');pump(1)}
function resetMap(b){run('lastBearingApplied='+b+';calmBeyondSince=0;calmBeyondDir=0;bearingAnim=false;bearingAnimN=0;bearingStepTs=0;mapGreenLock=false;smHeading=null;greenRelSince=0');
 sb.mapObj.bearing=b;sb.__raf.length=0;writes=0;sb.gpsCourse=null;sb.gpsCourseTs=0}
const angD=(a,b)=>Math.abs(((a-b+540)%360)-180);

// pin due north (tb=0), ~485 m. Straight at it, azimuth swing +-28 deg
// at walking cadence + GPS course renewing every ~4.3 s: map and the
// green arrow (screen angle = tb - bearing) both exactly fixed.
resetMap(0);
let arrowTravel=0,prevArrow=0;
for(let i=0;i<1200;i++){const t=i*0.05;
 phone=28*Math.sin(2*Math.PI*0.85*t);
 if(i%86===0){sb.gpsCourse=0;sb.gpsCourseTs=sb.__now}
 tick(50);
 const arrow=((0-sb.mapObj.bearing+540)%360)-180;
 arrowTravel+=Math.abs(arrow-prevArrow);prevArrow=arrow}
ok('straight swing +-28: map bearing exactly fixed 60 s',sb.mapObj.bearing===0,sb.mapObj.bearing);
ok('straight swing +-28: zero bearing writes',writes===0,writes);
ok('straight swing +-28: green arrow screen angle fixed (travel 0)',arrowTravel===0,arrowTravel);
ok('green lock engaged',run('mapGreenLock')===true);

// map left rotated 40 deg, he points straight at the pin: glides back
// to pin-up (arrow lines up with map) in one sweep, no flips.
resetMap(40);phone=0;
let prev=40,flips=0,lastSign=0,t0=sb.__now,settle=null;
for(let i=0;i<200;i++){tick(50);
 const b=sb.mapObj.bearing,st=((b-prev+540)%360)-180;
 if(Math.abs(st)>0.001){const s=Math.sign(st);if(lastSign&&s!==lastSign)flips++;lastSign=s}
 prev=b;if(settle===null&&angD(0,b)<=2.5)settle=sb.__now-t0}
ok('rotated map + straight at pin: back to pin-up <=2.5 deg',settle!==null&&settle<=4000,settle+'ms bearing='+sb.mapObj.bearing);
ok('pin-up glide: one sweep, no flips',flips===0,flips);

// sustained deviation 40 deg: lock releases only after proof, map
// follows in one sweep to within band of his heading.
phone=40;t0=sb.__now;settle=null;prev=sb.mapObj.bearing;flips=0;lastSign=0;
let releasedAt=null;
for(let i=0;i<240;i++){tick(50);
 if(releasedAt===null&&run('mapGreenLock')===false)releasedAt=sb.__now-t0;
 const b=sb.mapObj.bearing,st=((b-prev+540)%360)-180;
 if(Math.abs(st)>0.001){const s=Math.sign(st);if(lastSign&&s!==lastSign)flips++;lastSign=s}
 prev=b;if(settle===null&&angD(40,b)<=10)settle=sb.__now-t0}
ok('deviation 40: lock held through brief proof then released',releasedAt!==null&&releasedAt>=600,releasedAt+'ms');
ok('deviation 40: map follows within 10 deg <=8 s',settle!==null&&settle<=8000,settle+'ms bearing='+sb.mapObj.bearing);
ok('deviation 40: one sweep, no oscillation',flips===0,flips);

// back straight at the pin: map glides back to pin-up and fixes there.
phone=0;t0=sb.__now;settle=null;
for(let i=0;i<240;i++){tick(50);
 if(settle===null&&angD(0,sb.mapObj.bearing)<=2.5)settle=sb.__now-t0}
ok('return to straight: pin-up again <=8 s',settle!==null&&settle<=8000,settle+'ms bearing='+sb.mapObj.bearing);
const held=sb.mapObj.bearing;writes=0;
for(let i=0;i<120;i++){phone=[-14,10,0,16,-5][i%5];tick(50)}
ok('green again: map fixed, zero writes',sb.mapObj.bearing===held&&writes===0,held+'->'+sb.mapObj.bearing+' writes='+writes);

// brief deviation 40 deg for 1 s: lock must NOT release (proof).
resetMap(0);phone=0;for(let i=0;i<40;i++)tick(50);
phone=40;for(let i=0;i<20;i++)tick(50);
ok('brief 1 s deviation: still locked, map still',run('mapGreenLock')===true&&sb.mapObj.bearing===0,
 'lock='+run('mapGreenLock')+' bearing='+sb.mapObj.bearing);

// no target: deliberate 90 deg turn still followed, one sweep.
sb.navTarget=null;resetMap(0);phone=0;for(let i=0;i<20;i++)tick(50);
phone=90;t0=sb.__now;settle=null;
for(let i=0;i<200;i++){tick(50);
 if(settle===null&&angD(90,sb.mapObj.bearing)<=10)settle=sb.__now-t0}
ok('no target: 90 deg turn followed within 10 deg <=6 s',settle!==null&&settle<=6000,settle+'ms bearing='+sb.mapObj.bearing);

// hidden pin: no green lock (1.252 rule).
sb.navTarget={lat:22.00436,lng:57.0};sb.navTargetHidden=()=>true;
resetMap(0);phone=0;for(let i=0;i<40;i++)tick(50);
ok('hidden pin: no green lock',run('mapGreenLock')===false);
sb.navTargetHidden=()=>false;

// arrival zone: bearing holds exactly even if rotated.
sb.myLoc={lat:22.0043,lng:57.0,acc:4};sb.dispLoc=null;
resetMap(30);phone=0;writes=0;
for(let i=0;i<60;i++)tick(50);
ok('arrival zone: bearing held exactly, zero writes',sb.mapObj.bearing===30&&writes===0,sb.mapObj.bearing+' writes='+writes);
sb.myLoc={lat:22.0,lng:57.0,acc:4};

ok('version 1.257 in app.js',src.includes("APP_VERSION='1.257'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
