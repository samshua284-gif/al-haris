'use strict';
/* 1.262 — Hilal's field report: near the pin the map did not rotate
   with the arrow to the arrow/pin direction smoothly. Causes: the
   arrival hold returned for the whole of R=max(20 m,acc) (bearing
   never moved inside ~20 m) and under 100 m the pin-up glide stopped
   up to 12 deg short at 15 deg/s. Fix: only <=12 m holds exactly;
   near (<100 m) desired = smoothed pin bearing (EMA tau by range),
   stop band a few degrees, time-based glide tau 0.35 s <=45 deg/s,
   pin-up aligned and while deviated <45 deg; hard deviation turns
   with smoothed heading damped. Far 1.257 stability untouched. */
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
const T={lat:22.9333,lng:57.5333};
const sb={console,__now:1000000,__raf:[],
 navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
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
function off(eastM,northM,acc){const t=Math.PI/180;return{
 lat:T.lat+(northM/6371000)/t,
 lng:T.lng+(eastM/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function resetMap(b){run('lastBearingApplied='+b+';calmBeyondSince=0;calmBeyondDir=0;bearingAnim=false;bearingAnimN=0;bearingStepTs=0;mapGreenLock=false;smHeading=null;greenRelSince=0;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0');
 sb.mapObj.bearing=b;sb.__raf.length=0;writes=0;sb.gpsCourse=null;sb.gpsCourseTs=0;sb.dispLoc=null}
const angD=(a,b)=>Math.abs(((a-b+540)%360)-180);
function track(frames,ms){let prev=sb.mapObj.bearing,flips=0,lastSign=0,travel=0,maxStep=0;
 for(let i=0;i<frames;i++){tick(ms);
  const b=sb.mapObj.bearing,st=((b-prev+540)%360)-180;
  travel+=Math.abs(st);if(Math.abs(st)>maxStep)maxStep=Math.abs(st);
  if(Math.abs(st)>0.001){const s=Math.sign(st);if(lastSign&&s!==lastSign)flips++;lastSign=s}
  prev=b}
 return{flips,travel,maxStep}}

// 19 m aligned, map left 40 deg off pin-up: must glide to pin-up
// (1.261: arrival hold, zero movement), one sweep, smooth steps.
sb.myLoc=off(0,-19);resetMap(40);phone=0;
let r=track(160,50);
ok('19 m aligned map 40 off: glides to pin-up <=3.5 deg',angD(0,sb.mapObj.bearing)<=3.5,sb.mapObj.bearing);
ok('19 m aligned glide: one sweep, no flips',r.flips===0,r.flips);
ok('19 m aligned glide: smooth, max 50 ms step <=2.5 deg',r.maxStep<=2.5,r.maxStep);

// 19 m deviated 40 deg (arrow yellow, pointing pinward): map still
// rotates to the arrow/pin direction smoothly.
sb.myLoc=off(0,-19);resetMap(0);phone=0;
for(let i=0;i<40;i++)tick(50);
phone=40;r=track(200,50);
ok('19 m deviated 40: map rotates to pin-up <=3.5 deg',angD(0,sb.mapObj.bearing)<=3.5,sb.mapObj.bearing);
ok('19 m deviated 40: no oscillation flips',r.flips===0,r.flips);

// 30 m, acc 15: old band stopped 12 deg short; now reaches pin-up.
sb.myLoc=off(0,-30,15);resetMap(35);phone=0;
r=track(160,50);
ok('30 m acc15 map 35 off: reaches pin-up <=3.5 deg',angD(0,sb.mapObj.bearing)<=3.5,sb.mapObj.bearing);

// near wander: lateral GPS sway +-3 m at 19 m (raw pin bearing
// +-9 deg, 0.5 Hz), phone aligned on average: map must not sway
// with it — bounded travel, stays near pin-up.
sb.myLoc=off(0,-19);resetMap(0);phone=0;
for(let i=0;i<40;i++)tick(50);
let maxOff=0;r={flips:0,travel:0,maxStep:0};
{let prev=sb.mapObj.bearing,lastSign=0;
 for(let i=0;i<600;i++){const t=i*0.05;
  sb.myLoc=off(3*Math.sin(2*Math.PI*0.5*t),-19);
  tick(50);
  const b=sb.mapObj.bearing,st=((b-prev+540)%360)-180;
  r.travel+=Math.abs(st);
  if(Math.abs(st)>0.001){const s=Math.sign(st);if(lastSign&&s!==lastSign)r.flips++;lastSign=s}
  prev=b;maxOff=Math.max(maxOff,angD(0,b))}}
ok('19 m wander +-3 m: map stays within 6 deg of pin-up',maxOff<=6,maxOff);
ok('19 m wander: bounded travel <=30 deg in 30 s',r.travel<=30,r.travel);

// tangential walk around the pin at 25 m: pin bearing rotates
// ~3.2 deg/s, phone aligned with it; map follows continuously,
// lagging only a few degrees, one direction, no flips.
resetMap(0);
let maxLag=0;r={flips:0,travel:0,maxStep:0};
{let prev=sb.mapObj.bearing,lastSign=0;
 for(let i=0;i<240;i++){const t=i*0.05,a=3.2*t*Math.PI/180;
  sb.myLoc=off(-25*Math.sin(a),-25*Math.cos(a));
  phone=(3.2*t)%360;
  tick(50);
  const b=sb.mapObj.bearing,st=((b-prev+540)%360)-180;
  r.travel+=Math.abs(st);
  if(Math.abs(st)>0.001){const s=Math.sign(st);if(lastSign&&s!==lastSign)r.flips++;lastSign=s}
  prev=b;if(t>3)maxLag=Math.max(maxLag,angD(3.2*t,b))}}
ok('25 m tangential walk: map follows pin bearing, lag <=10 deg',maxLag<=10,maxLag);
ok('25 m tangential walk: travel follows (~38 deg), no flips',r.travel>25&&r.flips===0,r.travel+' flips='+r.flips);

// on the pin (<=12 m): bearing holds exactly, zero writes.
sb.myLoc=off(0,-10);resetMap(30);phone=0;writes=0;
for(let i=0;i<60;i++)tick(50);
ok('10 m: bearing held exactly, zero writes',sb.mapObj.bearing===30&&writes===0,sb.mapObj.bearing+' writes='+writes);

// hard deviation near (90 deg): map turns with his heading, damped.
sb.myLoc=off(0,-19);resetMap(0);phone=0;
for(let i=0;i<40;i++)tick(50);
phone=90;r=track(240,50);
ok('19 m hard deviation 90: map turns with heading <=10 deg',angD(90,sb.mapObj.bearing)<=10,sb.mapObj.bearing);
ok('19 m hard deviation 90: no oscillation flips',r.flips===0,r.flips);

// far straight at pin, azimuth swing +-28: 1.257 stability kept.
sb.myLoc=off(0,-485,4);resetMap(0);
for(let i=0;i<1200;i++){const t=i*0.05;
 phone=28*Math.sin(2*Math.PI*0.85*t);
 if(i%86===0){sb.gpsCourse=0;sb.gpsCourseTs=sb.__now}
 tick(50)}
ok('far straight swing: map exactly fixed, zero writes',sb.mapObj.bearing===0&&writes===0,sb.mapObj.bearing+' writes='+writes);

// far sustained deviation 40: still follows heading (1.257).
phone=40;r=track(240,50);
ok('far deviation 40: map follows within 10 deg',angD(40,sb.mapObj.bearing)<=10,sb.mapObj.bearing);

// Hilal's addition: near the pin the arrow colour must not disappear
// inside the big blue accuracy circle — 'near' class (thicker rimmed
// line, outlined head, above the circle) and no <=12 m fade.
const css=fs.readFileSync(dir+'/style.css','utf8');
ok('near arrow CSS: thicker rimmed line + green glow + outlined head',
 css.includes('.mePtr.near .mePtrLine{width:7px')&&
 css.includes('.mePtr.near .mePtrLine.on')&&
 css.includes('.mePtr.near .mePtrHead'));
ok('arrow painted above blue circle (z-index)',/\.mePtr\{[^}]*z-index:6/.test(css));
ok('no <=12 m arrow fade left in app.js',!src.includes("ddPtr<=12?'.25'"));
{const line2={className:'mePtrLine'};
 const classes=new Set();
 const ptr2={style:{},children:[line2],
  classList:{toggle:(c,on)=>{on?classes.add(c):classes.delete(c)}}};
 let phone2=0;
 const sb2={console,__now:2000000,
  document:{getElementById:id=>id==='mePtr'?ptr2:null},
  navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
  mapObj:{getBearing:()=>0},gpsCourse:null,gpsCourseTs:0,
  phoneHeading:()=>phone2,navTargetHidden:()=>false,
  requestAnimationFrame:()=>{},performance:{now:()=>sb2.__now},L:a=>a};
 sb2.Date={now:()=>sb2.__now};
 vm.createContext(sb2);
 vm.runInContext(['let ptrGreen=false,ptrChordHoldSince=0,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\';',
  extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
  extractFn(src,'ptrHeading'),extractFn(src,'updatePtr')].join('\n'),sb2);
 const run2=e=>vm.runInContext(e,sb2);
 sb2.myLoc=off(0,-19);phone2=0;run2('updatePtr()');
 ok('19 m: near class on, opacity 1, green visible',
  classes.has('near')&&ptr2.style.opacity==='1'&&line2.className==='mePtrLine on',
  [...classes]+' '+ptr2.style.opacity+' '+line2.className);
 sb2.myLoc=off(0,-10);sb2.__now+=50;run2('updatePtr()');
 ok('10 m on pin: near class on, colour not faded',
  classes.has('near')&&ptr2.style.opacity==='1',ptr2.style.opacity);
 sb2.myLoc=off(0,-200);sb2.__now+=50;run2('updatePtr()');
 ok('200 m: near class off (far arrow unchanged)',!classes.has('near'),[...classes].join(','));
}

ok('version 1.262',src.includes("APP_VERSION='1.262'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
