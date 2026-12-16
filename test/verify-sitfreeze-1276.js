'use strict';
/* 1.276 — Hilal: all works, but sitting with the map directed at a
   pin it moves by itself; careful fix chosen. Stationary (1.275
   raw-fix walking detector says not walking) + armed target:
   desired bearing is the PIN bearing green or yellow, so compass
   wander cannot creep the map. Walking: 1.275 logic untouched. */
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
const T={lat:22.9333,lng:57.5333};
let phone=0;
const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,writes:0,setBearing(b){this.bearing=b;this.writes++},
 easeTo(o){this.bearing=o.bearing},isZooming:()=>false};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0,dispWalking=false;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'effHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<80){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function reset(bearing){run('ptrGreen=false;lastBearingApplied='+bearing+';smHeading=null;dispWalking=false;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;calmBeyondSince=0;calmBeyondDir=0;bearingStepTs=0;');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;sb.mapObj.bearing=bearing;sb.mapObj.writes=0;phone=0}
/* tick 100ms; o: e,n metres from pin, phone fn/deg, green, walking,
   secs. Records bearing each tick. Position fixed (dispLoc frozen
   sitting; walking cases keep range ~constant for bearing logic). */
function sim(o){const rec=[];
 run('ptrGreen='+(o.green?'true':'false')+';dispWalking='+(o.walking?'true':'false'));
 const loc=off(o.e||0,o.n,o.acc||5);sb.myLoc=loc;sb.dispLoc=loc;
 const steps=Math.round(o.secs*10);
 for(let i=0;i<steps;i++){sb.__now+=100;
  phone=typeof o.phone==='function'?o.phone(i/10):o.phone;
  if(typeof o.green==='function')run('ptrGreen='+!!o.green(i/10));
  if(typeof o.walking==='function')run('dispWalking='+!!o.walking(i/10));
  run('applyHeadingUp()');pump();rec.push(sb.mapObj.bearing)}
 return rec}
const travel=r=>r.reduce((a,v,i)=>a+(i?Math.abs(((v-r[i-1]+540)%360)-180):0),0);
const wander=t=>35*Math.sin(t*0.7)+18*Math.sin(t*2.3+1); /* compass creep sitting */

// 1 sitting far, yellow, compass wander: map must not move
reset(0);let r=sim({n:-500,phone:wander,green:false,walking:false,secs:60});
ok('sitting far yellow wander: bearing travel <1deg/60s',travel(r)<1,travel(r).toFixed(2));
// 2 sitting far, green flipping yellow by wander: still frozen pin-up
reset(0);r=sim({n:-500,phone:wander,green:t=>Math.abs(wander(t))<19,walking:false,secs:60});
ok('sitting far green<->yellow flips: travel <1deg',travel(r)<1,travel(r).toFixed(2));
// 3 sitting, bearing left 40deg off pin-up: glides pin-up once, then stays
reset(40);r=sim({n:-500,phone:wander,green:false,walking:false,secs:30});
ok('sitting offset 40: settles pin-up (<3deg) and stays (travel last 20s <1)',
 Math.abs(((r[r.length-1]+540)%360)-180)<3&&travel(r.slice(100))<1,
 r[r.length-1].toFixed(1)+'/'+travel(r.slice(100)).toFixed(2));
// 4 sitting near 50m yellow wander: frozen
reset(0);r=sim({n:-50,phone:wander,green:false,walking:false,secs:60});
ok('sitting near 50m yellow wander: travel <1deg',travel(r)<1,travel(r).toFixed(2));
// 5 sitting very near 15m: frozen
reset(0);r=sim({n:-15,phone:wander,green:false,walking:false,secs:60});
ok('sitting near 15m: travel <1deg',travel(r)<1,travel(r).toFixed(2));
// 6 sitting facing away (phone 180): map stays pin-up, no creep to heading
reset(0);r=sim({n:-500,phone:180,green:false,walking:false,secs:30});
ok('sitting facing away: map stays pin-up',travel(r)<1&&Math.abs(sb.mapObj.bearing)<3,sb.mapObj.bearing.toFixed(1));
// 7 walking deviated 40 far: 1.275 rotation resumes (bearing -> ~40)
reset(0);r=sim({n:-500,phone:40,green:false,walking:true,secs:20});
ok('walking deviated 40: map rotates with him (>30deg by 20s)',sb.mapObj.bearing>30,sb.mapObj.bearing.toFixed(1));
// 8 walking straight green: pin-up fixed despite swing
reset(0);r=sim({n:-500,phone:t=>35*Math.sin(t*2.2),green:true,walking:true,secs:30});
ok('walking straight green: travel <2deg',travel(r)<2,travel(r).toFixed(2));
// 9 walking opposite: pin behind (bearing -> ~180)
reset(0);r=sim({n:-300,phone:180,green:false,walking:true,secs:30});
ok('walking opposite: bearing turns to ~180',Math.abs(Math.abs(((sb.mapObj.bearing+540)%360)-180)-180)<25,sb.mapObj.bearing.toFixed(1));
// 10 transition: sit 20s wander (frozen), then walking deviated 40:
//    rotation starts promptly once walking detector fires
reset(0);r=sim({n:-500,phone:t=>t<20?wander(t):40,green:false,walking:t=>t>=20,secs:35});
const sitTravel=travel(r.slice(0,200));
let firstMove=-1;for(let i=200;i<r.length;i++){if(Math.abs(((r[i]+540)%360)-180)>5){firstMove=(i-200)/10;break}}
ok('sit->walk deviated: frozen sitting, rotates <=3s after walking fires',
 sitTravel<1&&firstMove>=0&&firstMove<=3,'sit '+sitTravel.toFixed(2)+' firstMove '+firstMove+'s');
// 11 transition near: sit frozen, walk deviated near rotates
reset(0);r=sim({n:-50,phone:t=>t<10?wander(t):40,green:false,walking:t=>t>=10,secs:25});
ok('near sit->walk: frozen sitting, rotates walking',
 travel(r.slice(0,100))<1&&sb.mapObj.bearing>25,sb.mapObj.bearing.toFixed(1));
// 12 walking detector is the only gate: no new thresholds in code path
ok('stationary gate uses dispWalking only',src.includes("const stationary=(typeof dispWalking!=='undefined'&&!dispWalking)"));
// version pins
ok('APP_VERSION 1.276',src.includes("APP_VERSION='1.276'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.276 vc277',man.includes('versionName="1.276"')&&man.includes('versionCode="277"'));
ok('build.sh guardian-1.276.apk',fs.readFileSync(dir+'/build.sh','utf8').includes('guardian-1.276.apk'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
