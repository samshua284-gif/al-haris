'use strict';
/* 1.256 — Hilal: the map moves too much now. Fix the map while the
   arrow is green (straight at the pin); on deviation the arrow
   changes with the map toward the pin without map oscillation.
   Green lock = same 21/25 deg alignment hysteresis as the arrow
   colour; while green zero bearing writes. Deviation = damped
   follow: 8 deg band, 350 ms same-direction proof under 30 deg,
   glide <=3 deg/frame — sustained turn followed in one sweep,
   alternating noise never accumulates. */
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
const sb={console,__now:100000,__raf:[],
 navTarget:{lat:22.01,lng:57.0},myLoc:{lat:22.0,lng:57.0,acc:4},dispLoc:null,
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
 'let mapGreenLock=false;',
 extractFn(src,'hav'),extractFn(src,'brg'),
 extractFn(src,'effHeading'),extractFn(src,'ptrHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'mapAlignmentGreen'),
 extractFn(src,'applyHeadingUp')
].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(frames){for(let i=0;i<frames;i++){sb.__now+=16;const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function resetMap(b){run('lastBearingApplied='+b+';calmBeyondSince=0;calmBeyondDir=0;bearingAnim=false;bearingAnimN=0;bearingStepTs=0;mapGreenLock=false');
 sb.mapObj.bearing=b;sb.__raf.length=0;writes=0}
const angD=(a,b)=>Math.abs(((a-b+540)%360)-180);

// pin due north (tb=0). Straight at it with azimuth wobble +-18 deg
// (inside green band): map perfectly fixed, zero bearing writes.
resetMap(0);
for(let i=0;i<120;i++){phone=[0,12,-15,18,-8,5][i%6];sb.__now+=50;run('applyHeadingUp()');pump(1)}
ok('green: azimuth wobble +-18 deg, map bearing exactly fixed',sb.mapObj.bearing===0,sb.mapObj.bearing);
ok('green: zero bearing writes while locked',writes===0,writes);
ok('green lock engaged',run('mapGreenLock')===true);

// hysteresis: 23 deg (between 21 and 25) keeps the lock and the still map
phone=23;for(let i=0;i<20;i++){sb.__now+=50;run('applyHeadingUp()');pump(1)}
ok('23 deg inside hysteresis: still locked, map still',run('mapGreenLock')===true&&sb.mapObj.bearing===0,sb.mapObj.bearing);

// deviation: sustained 40 deg off the pin — lock releases, map turns
// with him in ONE monotonic sweep (no oscillation), capped steps.
phone=40;let prev=sb.mapObj.bearing,maxStep=0,signFlips=0,lastSign=0,t0=sb.__now,settle=null;
run('applyHeadingUp()');prev=sb.mapObj.bearing;
for(let i=0;i<180;i++){pump(1);sb.__now+=0;run('applyHeadingUp()');
 const b=sb.mapObj.bearing,st=((b-prev+540)%360)-180;
 if(Math.abs(st)>0.001){const s=Math.sign(st);if(lastSign&&s!==lastSign)signFlips++;lastSign=s}
 maxStep=Math.max(maxStep,Math.abs(st));prev=b;
 if(settle===null&&angD(40,b)<=8)settle=sb.__now-t0}
ok('deviation 40 deg: lock released',run('mapGreenLock')===false);
ok('deviation: map follows to within 8 deg',settle!==null&&settle<=1500,settle+'ms bearing='+sb.mapObj.bearing);
ok('deviation: one sweep, no oscillation (no direction flips)',signFlips===0,signFlips);
ok('deviation: glide capped ~3 deg a frame (pump+sensor call)',maxStep<=3.21,maxStep);

// back straight at the pin: green re-engages and the map fixes again
// wherever it settled — further wobble moves nothing.
phone=2;sb.__now+=100;run('applyHeadingUp()');pump(2);
const held=sb.mapObj.bearing;writes=0;
for(let i=0;i<60;i++){phone=[-14,10,0,16,-5][i%5];sb.__now+=50;run('applyHeadingUp()');pump(1)}
ok('green again: map fixed at held bearing, zero writes',
 run('mapGreenLock')===true&&sb.mapObj.bearing===held&&writes===0,
 held+'->'+sb.mapObj.bearing+' writes='+writes);

// oscillation while NOT green: pin east (tb=90), heading alternating
// 2/22 deg every 100 ms around bearing 12 — proof never completes,
// map does not oscillate.
sb.navTarget={lat:22.0,lng:57.01};resetMap(12);
for(let i=0;i<100;i++){phone=(i%2?22:2);sb.__now+=100;run('applyHeadingUp()');pump(2)}
ok('alternating noise +-10 deg off bearing: map still (no oscillation)',
 sb.mapObj.bearing===12,sb.mapObj.bearing);

// sustained small deviation 15 deg (not green, pin east): proof then
// one damped sweep to within the 8 deg band.
resetMap(0);phone=15;t0=sb.__now;settle=null;prev=0;signFlips=0;lastSign=0;
run('applyHeadingUp()');
for(let i=0;i<180;i++){pump(1);run('applyHeadingUp()');
 const b=sb.mapObj.bearing,st=((b-prev+540)%360)-180;
 if(Math.abs(st)>0.001){const s=Math.sign(st);if(lastSign&&s!==lastSign)signFlips++;lastSign=s}
 prev=b;if(settle===null&&angD(15,b)<=8)settle=sb.__now-t0}
ok('sustained 15 deg: map settles within band <=1.5 s, no flips',
 settle!==null&&settle<=1500&&signFlips===0,settle+'ms bearing='+sb.mapObj.bearing+' flips='+signFlips);

// no target: heading-up still turns the map (deliberate 90 deg)
sb.navTarget=null;resetMap(0);phone=90;t0=sb.__now;settle=null;
run('applyHeadingUp()');
for(let i=0;i<180;i++){pump(1);run('applyHeadingUp()');
 if(settle===null&&angD(90,sb.mapObj.bearing)<=8)settle=sb.__now-t0}
ok('no target: deliberate 90 deg turn still followed <=1.2 s',
 settle!==null&&settle<=1200,settle+'ms bearing='+sb.mapObj.bearing);

// hidden pin: no green lock (1.252 rule carries over)
sb.navTarget={lat:22.01,lng:57.0};sb.navTargetHidden=()=>true;
resetMap(0);phone=0;run('applyHeadingUp()');
ok('hidden pin: no green lock',run('mapGreenLock')===false);
sb.navTargetHidden=()=>false;

ok('version 1.256 in app.js',src.includes("APP_VERSION='1.256'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
