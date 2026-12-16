'use strict';
/* 1.258 — Hilal's field report: everything good, but returning from a
   LEFT deviation the arrow turned green, then yellow for a second,
   then green; right deviation and return had no problem. Mechanism
   proven in simulation: on the return his phone front aligns while
   the GPS course is stale (>2.5 s), so the front earns green; then
   the next course lands fresh, but it is a chord over the last >=6 m
   still including the deviated segment, so ptrHeading switches to
   that lagging chord (>=25 deg off) and flips yellow until the course
   expires / next chord lands aligned. Fix: a deviated course does not
   turn the line yellow while his phone front itself is not deviated
   from the pin (<25 deg). A real deviation turns his front too, so
   yellow still arrives at once, both ways. Symmetric guard; the
   already-clean right return is unchanged. */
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
const sb={console,__now:1000000,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 navTarget:{lat:22.01,lng:57.0},myLoc:{lat:22.0,lng:57.0,acc:4},dispLoc:null,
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
function step(ms){sb.__now+=ms;run('updatePtr()')}
function reset(){run('ptrGreen=false;ptrChordHoldSince=0;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\'');
 sb.gpsCourse=null;sb.gpsCourseTs=0;sb.navTargetHidden=()=>false;delete ptr._ts;delete ptr._anim}
// pin due north (tb=0). Return sequence, one side: deviated walking
// (fresh course = phone = side*40) yellow; front aligns while course
// stale -> green; lagging chord lands fresh (side*32) with front
// aligned -> must HOLD green (1.257 flipped yellow here); chord
// expires -> green; next chord aligned -> green.
function returnSeq(side){
 reset();
 phone=side*40;sb.gpsCourse=(side*40+360)%360;sb.gpsCourseTs=sb.__now;step(50);
 const deviatedYellow=!green();
 step(3000);phone=0;step(50);              // course stale, front aligned
 const earnedGreen=green();
 sb.gpsCourse=(side*32+360)%360;sb.gpsCourseTs=sb.__now;step(50); // lagging chord lands
 const heldThroughChord=green();
 step(1000);const heldMidChord=green();    // chord still fresh
 step(2000);const afterExpiry=green();     // course stale again, front rules
 sb.gpsCourse=0;sb.gpsCourseTs=sb.__now;step(50);
 const nextChordGreen=green();
 return{deviatedYellow,earnedGreen,heldThroughChord,heldMidChord,afterExpiry,nextChordGreen};
}
const L=returnSeq(-1);
ok('left return: deviated walking is yellow',L.deviatedYellow);
ok('left return: front aligning earns green',L.earnedGreen);
ok('left return: lagging left chord does NOT flash yellow',L.heldThroughChord&&L.heldMidChord);
ok('left return: green after chord expiry and next chord',L.afterExpiry&&L.nextChordGreen);
const R=returnSeq(1);
ok('right return: deviated walking is yellow',R.deviatedYellow);
ok('right return: front aligning earns green (unchanged)',R.earnedGreen);
ok('right return: no yellow flash (unchanged)',R.heldThroughChord&&R.heldMidChord&&R.afterExpiry&&R.nextChordGreen);
// front inside hold band (24 deg) when chord lands: still holds green.
reset();phone=0;step(50);
sb.gpsCourse=328;sb.gpsCourseTs=sb.__now;phone=-24;step(50);
ok('left chord lands, front at 24 deg: green holds',green(),line.className);
// real deviation both ways: front itself deviates -> yellow at once,
// course stale (front rules) and course agreeing (chord rules).
for(const side of[-1,1]){
 reset();phone=0;step(50);
 phone=side*40;step(50);
 ok((side<0?'left':'right')+' real deviation, front turns: yellow at once',!green(),line.className);
 reset();phone=0;step(50);
 phone=side*40;sb.gpsCourse=(side*40+360)%360;sb.gpsCourseTs=sb.__now;step(50);
 ok((side<0?'left':'right')+' real deviation, course+front agree: yellow',!green(),line.className);
}
// fresh aligned course still rules while walking (1.254 unchanged):
// front swung away, course straight -> green holds.
reset();phone=0;step(50);
sb.gpsCourse=0;sb.gpsCourseTs=sb.__now;phone=40;step(50);
ok('fresh aligned course still rules over swung front',green(),line.className);
// band unchanged with no course: green 21, hold 24, yellow 25.
reset();phone=21;step(50);
ok('align within 21 deg -> green',green(),line.className);
phone=24;step(50);
ok('holds green at 24 deg',green(),line.className);
phone=25;step(50);
ok('deviate to 25 deg -> yellow',!green(),line.className);
// hidden pin still resets colour (1.252 preserved).
reset();phone=0;step(50);sb.navTargetHidden=()=>true;step(50);
ok('hidden pin: no green',!green(),line.className);
// sustained deviated walking, front held at pin: hold caps at 8 s,
// then yellow (green must not lie indefinitely).
reset();phone=0;step(50);
sb.gpsCourse=320;sb.gpsCourseTs=sb.__now;step(50);
ok('sideways deviated chord 1: green held in lag window',green(),line.className);
step(4000);sb.gpsCourse=320;sb.gpsCourseTs=sb.__now;step(50);
ok('sideways deviated chord 2 within 8 s: still held',green(),line.className);
step(4500);sb.gpsCourse=320;sb.gpsCourseTs=sb.__now;step(50);
ok('sideways deviated past 8 s cap: yellow',!green(),line.className);
// fresh aligned course resets the hold: a later lagging chord is a
// new episode and is held again.
reset();phone=0;step(50);
sb.gpsCourse=328;sb.gpsCourseTs=sb.__now;step(50);
step(4300);sb.gpsCourse=0;sb.gpsCourseTs=sb.__now;step(50);
ok('aligned chord after lagging chord: green',green(),line.className);
step(4300);sb.gpsCourse=328;sb.gpsCourseTs=sb.__now;step(50);
ok('new lagging chord after reset: held again',green(),line.className);
ok('version 1.258',src.includes("APP_VERSION='1.258'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
