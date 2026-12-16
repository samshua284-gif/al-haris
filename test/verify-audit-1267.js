'use strict';
/* 1.267 — Hilal's audit order. Findings proven before the fix:
   (1) Near map rotation: the <=12 m bearing hold meant the map
       NEVER rotated in the near distance (11 m aligned, map 40 deg
       off: zero writes; quarter circle around the pin at 11 m: map
       stayed 0 while pin bearing swept to 270). Arrow reflected
       (1.264), map did not. Fix: hold only <=2.5 m, slower pin-
       bearing smoothing + wider band very near vs GPS wander.
   (2) Zoom heaviness: azimuth pushes ran five DOM renderers every
       frame during pinch/button zoom (1.265 stopped only the
       bearing write), two painting invisible pages. Fix: defer
       azimuth renders during gesture/zoom, paint only visible page.
   (3) Three leftover "tell Grandma" strings in public error
       messages (his 1.249 rule) removed. */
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
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}}
ok('version 1.267',src.includes("APP_VERSION='1.267'"));
ok('no Grandma strings in app.js',!/جدّتك|Grandma/.test(src));
let phone=0,writes=0;
const T={lat:22.9333,lng:57.5333};
const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false,
 requestAnimationFrame:cb=>{sb.__raf.push(cb)}};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,setBearing(b){writes++;this.bearing=b},easeTo(o){writes++;this.bearing=o.bearing},
 getBearing(){return this.bearing},isZooming:()=>false};
vm.createContext(sb);
vm.runInContext(['let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false;',
 'let mapGreenLock=false,smHeading=null,smHeadingTs=0,greenRelSince=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'effHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}
function tick(ms){sb.__now+=ms;run('applyHeadingUp()');pump()}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function reset(b){run('lastBearingApplied='+b+';calmBeyondSince=0;calmBeyondDir=0;bearingAnim=false;bearingAnimN=0;bearingStepTs=0;mapGreenLock=false;smHeading=null;greenRelSince=0;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0');
 sb.mapObj.bearing=b;sb.__raf.length=0;writes=0;sb.dispLoc=null;sb.gpsCourse=null}
const angD=(a,b)=>Math.abs(((a-b+540)%360)-180);
// 11 m aligned, map 40 off: now rotates to pin-up (was zero writes)
sb.myLoc=off(0,-11);reset(40);phone=0;for(let i=0;i<200;i++)tick(50);
ok('11m aligned: map rotates to pin-up <=6deg',angD(0,sb.mapObj.bearing)<=6,sb.mapObj.bearing);
ok('11m aligned: bearing writes happened',writes>0,writes);
// quarter circle around pin at 11 m: map follows pin bearing
reset(0);let maxLag=0;
for(let i=0;i<=400;i++){const th=i/400*Math.PI/2,e=11*Math.sin(th),n=-11*Math.cos(th);
 sb.myLoc=off(e,n);sb.dispLoc=sb.myLoc;phone=(th*180/Math.PI+90)%360;tick(50);
 const tb=(Math.atan2(-e,-n)*180/Math.PI+360)%360,lag=angD(tb,sb.mapObj.bearing);
 if(i>20&&lag>maxLag)maxLag=lag}
ok('11m quarter circle: map follows, lag <=15deg',maxLag<=15,maxLag);
for(let i=0;i<100;i++)tick(50);
ok('11m quarter circle: settles near 270',angD(270,sb.mapObj.bearing)<=10,sb.mapObj.bearing);
// GPS wander standing 11 m: map must not sway wildly
sb.myLoc=off(0,-11);reset(0);phone=0;let mn=0,mx=0;
for(let i=0;i<400;i++){const e=3*Math.sin(i*0.7),n=-11+3*Math.cos(i*0.53);
 sb.myLoc=off(e,n);sb.dispLoc=sb.myLoc;tick(50);
 const b=((sb.mapObj.bearing+540)%360)-180;if(b<mn)mn=b;if(b>mx)mx=b}
ok('11m wander +-3m: map sway <=20deg total',(mx-mn)<=20,(mx-mn).toFixed(1));
// on the pin <=2.5 m: holds exactly
sb.myLoc=off(0,-2);reset(40);phone=0;for(let i=0;i<100;i++)tick(50);
ok('2m on pin: bearing holds',sb.mapObj.bearing===40&&writes===0,sb.mapObj.bearing+'/'+writes);
// far straight stability untouched (1.257)
sb.myLoc=off(0,-500);reset(0);phone=0;for(let i=0;i<200;i++){phone=20*Math.sin(i*0.5);tick(50)}
ok('500m straight swing: map stays pin-up <=12deg',angD(0,sb.mapObj.bearing)<=12,sb.mapObj.bearing);
// zoom deferral wiring present
ok('azimuth renders defer during gesture/zoom',src.includes('azDeferred=true;return'));
ok('only visible page paints',src.includes("curPage==='map'){renderCompass()"));
ok('dispLoc renders skip mid-gesture',/mapUserMarker&&!\(typeof mapGesturing/.test(src));
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
