'use strict';
/* 1.270 — Hilal's field report (screenshot, remaining 79 m): walking
   OPPOSITE the pin, yet the pin stayed up and the arrow pointed up
   toward it — why does the pin not go behind him and the arrow point
   back? Cause: near (<100 m) the desired map bearing was ALWAYS the
   smoothed pin bearing (1.263 map/arrow/pin together), so inside
   100 m the map never turned with him however he walked; far away it
   already turned to his heading on deviation. Fix: near, a smoothed
   heading in the plainly away (>=120 deg off the pin bearing;
   sideways 90 keeps pin-up) engages heading-up: desired bearing is
   his smoothed heading, the pin goes behind, the arrow (pin bearing
   minus map bearing) points back, yellow. Hysteresis releases at
   <=60 deg back to pin-up. Deviation <120 near keeps 1.263 pin-up;
   straight-at-pin stability (1.257) untouched.
   Addition (Hilal): in some distance yellow does not turn green.
   Walking direct with the phone front held angled >=22 deg: the
   travel witness was blocked by the smoothed front, the <=8 s course
   witness by front >25 deg, and any green earned was fast-yellowed
   by the angled front itself (1.265) and head-blocked. Actual travel
   is the truth over front angle: travel witness now stands when the
   recent course is not plainly deviated, and fast-yellow does not
   fire while travel is direct. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
 throw new Error('unbalanced '+name)}
const line={className:'mePtrLine'};
const ptr={style:{},children:[line]};
let phone=0,writes=0;
const T={lat:22.9333,lng:57.5333};
const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 requestAnimationFrame:cb=>{sb.__raf.push(cb)},
 performance:{now:()=>sb.__now},L:a=>a};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,setBearing(b){writes++;this.bearing=b},easeTo(o){writes++;this.bearing=o.bearing},
 getBearing(){return this.bearing},isZooming:()=>false};
vm.createContext(sb);
vm.runInContext(['let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false;',
 'let mapGreenLock=false,smHeading=null,smHeadingTs=0,greenRelSince=0,mapAway=false;',
 'let ptrGreen=false,ptrChordHoldSince=0,ptrChordBlock=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,ptrGreenLine=null,ptrCrossBlock=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'effHeading'),extractFn(src,'angDiff'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),
 extractFn(src,'ptrHeading'),extractFn(src,'ptrCrossTrack'),extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let guard=0;while(sb.__raf.length&&guard++<50){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function tick(ms){sb.__now+=ms;run('applyHeadingUp()');pump();run('updatePtr()')}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function reset(b){run('lastBearingApplied='+b+';calmBeyondSince=0;calmBeyondDir=0;bearingAnim=false;bearingAnimN=0;bearingStepTs=0;mapGreenLock=false;smHeading=null;greenRelSince=0;mapAway=false;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;ptrGreen=false;ptrChordHoldSince=0;ptrChordBlock=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;ptrGreenLine=null;ptrCrossBlock=0;');
 sb.mapObj.bearing=b;sb.__raf.length=0;writes=0;sb.dispLoc=null;sb.gpsCourse=null;sb.gpsCourseTs=0;
 for(const k of Object.keys(ptr))if(k!=='style'&&k!=='children')delete ptr[k];
 ptr.style.opacity='1';line.className='mePtrLine'}
const angD=(a,b)=>Math.abs(((a-b+540)%360)-180);
const green=()=>line.className==='mePtrLine on';
const arrowDeg=()=>{const m=/rotate\(([-\d.]+)deg\)/.exec(ptr.style.transform||'');return m?+m[1]:null};

// Screenshot: 79 m south of pin (pin north, tb=0), walking south
// (phone 180), map pin-up bearing 0. Map must turn to his heading:
// bearing ~180, pin behind (tb-bearing ~180), arrow points back
// (~180), yellow.
reset(0);let y=-79;
for(let i=0;i<200;i++){sb.myLoc=off(0,y);sb.dispLoc=sb.myLoc;phone=180;
 sb.gpsCourse=180;sb.gpsCourseTs=sb.__now;tick(50);y-=0.07}
ok('79m walking opposite: map turns to heading ~180',angD(180,sb.mapObj.bearing)<=12,sb.mapObj.bearing);
ok('79m opposite: pin behind (tb-bearing ~180)',angD(180,(0-sb.mapObj.bearing+360)%360)<=12,sb.mapObj.bearing);
ok('79m opposite: arrow points back ~180',arrowDeg()!=null&&angD(180,arrowDeg())<=15,ptr.style.transform);
ok('79m opposite: arrow YELLOW',!green(),line.className);

// Turn back toward pin near: map returns pin-up, arrow up, green
for(let i=0;i<300;i++){sb.myLoc=off(0,y);sb.dispLoc=sb.myLoc;phone=0;
 sb.gpsCourse=0;sb.gpsCourseTs=sb.__now;tick(50);y+=0.07}
ok('return toward pin near: map back pin-up ~0',angD(0,sb.mapObj.bearing)<=12,sb.mapObj.bearing);
ok('return toward pin near: arrow up ~0',arrowDeg()!=null&&angD(0,arrowDeg())<=15,ptr.style.transform);
ok('return toward pin near: GREEN',green(),line.className);

// Straight at pin near, azimuth swing: stability untouched (1.257)
reset(0);y=-79;let mn=0,mx=0;
for(let i=0;i<400;i++){sb.myLoc=off(0,y);sb.dispLoc=sb.myLoc;phone=28*Math.sin(i*0.5);
 sb.gpsCourse=0;sb.gpsCourseTs=sb.__now;tick(50);y+=0.07;
 const b=((sb.mapObj.bearing+540)%360)-180;if(b<mn)mn=b;if(b>mx)mx=b}
ok('79m straight swing +-28: map stays pin-up <=12deg',(mx-mn)<=24&&angD(0,sb.mapObj.bearing)<=12,(mx-mn).toFixed(1)+'/'+sb.mapObj.bearing);
ok('79m straight: GREEN',green(),line.className);

// Near deviation 40 deg: 1.263 pin-up together stands
reset(0);y=-79;
for(let i=0;i<200;i++){const d=i*0.07;sb.myLoc=off(d*Math.sin(40*Math.PI/180),-79+d*Math.cos(40*Math.PI/180));
 sb.dispLoc=sb.myLoc;phone=40;sb.gpsCourse=40;sb.gpsCourseTs=sb.__now;tick(50)}
ok('79m deviation 40: map stays pin-up (1.263)',angD(0,sb.mapObj.bearing)<=15,sb.mapObj.bearing);
ok('79m deviation 40: YELLOW',!green(),line.className);

// Near sideways 90: at the closest point pin-up stands; once past
// it the distance grows (away hemisphere) and heading-up engages.
reset(0);
for(let i=0;i<20;i++){sb.myLoc=off(i*0.07,-79);sb.dispLoc=sb.myLoc;phone=90;
 sb.gpsCourse=90;sb.gpsCourseTs=sb.__now;tick(50)}
ok('79m sideways 90 at closest point: pin-up stands',angD(0,sb.mapObj.bearing)<=20,sb.mapObj.bearing);
for(let i=20;i<300;i++){sb.myLoc=off(i*0.07,-79);sb.dispLoc=sb.myLoc;phone=90;
 sb.gpsCourse=90;sb.gpsCourseTs=sb.__now;tick(50)}
ok('79m sideways past pin (dev <120): pin-up stands',angD(0,sb.mapObj.bearing)<=20,sb.mapObj.bearing);
// Deviation 135 near: plainly away, heading-up engages
reset(0);
for(let i=0;i<200;i++){const d=i*0.07;sb.myLoc=off(d*Math.sin(135*Math.PI/180),-79+d*Math.cos(135*Math.PI/180));
 sb.dispLoc=sb.myLoc;phone=135;sb.gpsCourse=135;sb.gpsCourseTs=sb.__now;tick(50)}
ok('79m deviation 135: map turns to heading ~135',angD(135,sb.mapObj.bearing)<=15,sb.mapObj.bearing);
ok('79m deviation 135: YELLOW',!green(),line.className);

// Far opposite already worked, still works
reset(0);y=-500;
for(let i=0;i<300;i++){sb.myLoc=off(0,y);sb.dispLoc=sb.myLoc;phone=180;
 sb.gpsCourse=180;sb.gpsCourseTs=sb.__now;tick(50);y-=0.07}
ok('500m opposite: map heading-up ~180',angD(180,sb.mapObj.bearing)<=15,sb.mapObj.bearing);
ok('500m opposite: YELLOW',!green(),line.className);

// Crossing 100 m boundary walking opposite: no swing back to pin-up
reset(0);y=-90;let worst=0;
for(let i=0;i<400;i++){sb.myLoc=off(0,y);sb.dispLoc=sb.myLoc;phone=180;
 sb.gpsCourse=180;sb.gpsCourseTs=sb.__now;tick(50);y-=0.07;
 if(i>150){const dev=angD(180,sb.mapObj.bearing);if(dev>worst)worst=dev}}
ok('opposite across 100m: stays heading-up',worst<=20&&angD(180,sb.mapObj.bearing)<=12,worst.toFixed(1)+'/'+sb.mapObj.bearing);

// Addition: direct walk, front held angled 30 deg, course direct:
// green must earn and hold (was: never / fast-yellowed + blocked)
for(const front of [25,30,-30]){
 reset(0);y=-300;let greenAt=-1,flash=0,was=false;
 for(let i=0;i<160;i++){sb.myLoc=off(0,y);sb.dispLoc=sb.myLoc;phone=front;
  sb.gpsCourse=0;sb.gpsCourseTs=sb.__now;tick(1000);y+=1.4;
  if(green()&&greenAt<0)greenAt=-y;
  if(was&&!green())flash++;was=green()}
 ok('direct front angled '+front+': GREEN earned',greenAt>0,'greenAt='+greenAt);
 ok('direct front angled '+front+': GREEN holds, no yellow flash',green()&&flash===0,'flash='+flash+' '+line.className);
}
// Real deviation 25 with front 25: still yellow (travel deviated)
reset(0);phone=25;
for(let i=0;i<60;i++){const d=i*1.4;sb.myLoc=off(d*Math.sin(25*Math.PI/180),-300+d*Math.cos(25*Math.PI/180));
 sb.dispLoc=sb.myLoc;sb.gpsCourse=25;sb.gpsCourseTs=sb.__now;tick(1000)}
ok('deviation walk 25: stays YELLOW',!green(),line.className);
// Standing facing away after direct walk: yellow (no stale green)
reset(0);y=-300;
for(let i=0;i<40;i++){sb.myLoc=off(0,y);sb.dispLoc=sb.myLoc;phone=0;
 sb.gpsCourse=0;sb.gpsCourseTs=sb.__now;tick(1000);y+=1.4}
ok('direct setup GREEN',green(),line.className);
phone=180;sb.gpsCourseTs=sb.__now-20000;
for(let i=0;i<10;i++)tick(1000);
ok('standing facing away: YELLOW',!green(),line.className);

ok('version 1.270',src.includes("APP_VERSION='1.270'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
