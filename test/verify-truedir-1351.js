'use strict';
/* 1.351 — Hilal: Guardian does not give the correct direction, it
   deviates slightly from the pin's place. Mechanisms measured:
   (1) native azimuth was MAGNETIC north, pin bearing/map TRUE
       north — declination (~1 deg Oman) never corrected;
   (2) the 1.307 gate cap held a persistent error when compass
       fusion recalibrated a few degrees: diff stable +7 walking
       held gatedHeading 3 deg off the true front indefinitely
       (both-stable re-anchor never fires under walking swing);
   (3) green/yellow desired used the corridor anchor bearing
       (up to 1.5 m lateral off path = 1-3 deg at near/mid range)
       and the glide stopped up to ~0.6 deg short (0.75 band).
   Trace runs REAL gate + applyHeadingUp + updatePtr. */
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
const fs=require('fs'),vm=require('vm');
const dir='/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
function extractFn(s,name){const i=s.indexOf('function '+name+'(');let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}throw new Error(name)}
function extractGate(s){const a=s.indexOf('/*1307 gate start*/'),b=s.indexOf('/*1307 gate end*/');
 return s.slice(a,b)}
const sd=(a,b)=>((a-b+540)%360)-180;

/* --- gate trace --- */
function gateRun(mode){
 const sb={console,__now:1000000,scheduleAzRender:()=>{}};sb.window=sb;
 sb.Date={now:()=>sb.__now};
 vm.createContext(sb);
 vm.runInContext('let azNative=null,azNativeTs=0;\n'+extractGate(src)+
  '\nfunction phoneHeading(){return azNative}',sb);
 const run=e=>vm.runInContext(e,sb);
 /* settle: compass=game=0 for 2 s */
 for(let i=0;i<20;i++){sb.__now+=100;run('window.__onGameAz(0)');run('window.__onAz(0)')}
 let maxErr=0;
 if(mode==='recal-walk'){
  /* compass fusion recalibrates +7 (true front still 0, compass now
     reads +7); walking swing game +-35 period 4.5 s, compass
     follows swing +7. Old: gated held allowed+4 = 3 deg error for
     ever. New: stable diff + game travel re-anchors ~3 s. */
  for(let i=0;i<120;i++){sb.__now+=100;const t=i/10;
   const swing=35*Math.sin(2*Math.PI*t/4.5);
   run('window.__onGameAz('+swing+')');run('window.__onAz('+((swing+7+360)%360)+')');
   if(t>=6)maxErr=Math.max(maxErr,Math.abs(sd(run('phoneHeading()'),swing+7)));
  }
 }else if(mode==='slew-still'){
  /* magnetic slew: compass jumps +30 and stays, phone still.
     Cap must hold gated <=4 for first 4 s (1.307 protection). */
  for(let i=0;i<40;i++){sb.__now+=100;run('window.__onGameAz(0)');run('window.__onAz(30)');
   maxErr=Math.max(maxErr,Math.abs(sd(run('phoneHeading()'),0)));}
 }
 return maxErr;
}
const recalErr=gateRun('recal-walk');
console.log('recal-walk gated error after 6s:',recalErr.toFixed(2));
ok('stable +7 recalibration while walking: gated error <=0.6 (was 3 held)',recalErr<=0.6,recalErr.toFixed(2));
const slewErr=gateRun('slew-still');
console.log('slew-still gated excursion:',slewErr.toFixed(2));
ok('magnetic slew phone still: cap holds <=4.1 (1.307 intact)',slewErr<=4.1,slewErr.toFixed(2));

/* --- map/arrow settle trace (1350 harness shape) --- */
function make(dev,lockOff,walking){
 const line={className:'mePtrLine'};const ptr={style:{},children:[line]};
 let phone=0;const T={lat:22.9333,lng:57.5333};
 const off=(e,n)=>{const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:5}};
 const loc=off(0,-800);
 const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:loc,dispLoc:loc,
  gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false,curPage:'map',
  document:{getElementById:id=>id==='mePtr'?ptr:null},
  requestAnimationFrame:cb=>{sb.__raf.push(cb)},performance:{now:()=>sb.__now},L:a=>a,
  renderCompass:()=>{},renderNavLine:()=>{},renderArrow:()=>{},renderHomeArrow:()=>{}};
 sb.Date={now:()=>sb.__now};
 sb.mapObj={bearing:0,zoom:14,zooming:false,writes:0,
  setBearing(b){this.bearing=b;this.writes++},easeTo(o){this.bearing=o.bearing;this.writes++},
  getBearing(){return this.bearing},isZooming(){return this.zooming},getZoom(){return this.zoom}};
 vm.createContext(sb);
 vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,ptrLockBrg=null,ptrDevSigned=null,dispWalking='+walking+';',
  'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0,azRenderPending=false,azDeferred=false;',
  extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),extractFn(src,'effHeading'),
  extractFn(src,'scheduleAzRender'),extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),extractFn(src,'updatePtr')].join('\n'),sb);
 const run=e=>vm.runInContext(e,sb);
 const pump=()=>{let g=0;while(sb.__raf.length&&g++<80){sb.__raf.splice(0).forEach(cb=>cb())}};
 const arrow=()=>{const m=/rotate\((-?[\d.]+)deg\)/.exec(ptr.style.transform||'');return m?sd(parseFloat(m[1]),0):0};
 /* settle straight green pin-up, corridor lock bearing offset */
 for(let i=0;i<50;i++){sb.__now+=100;phone=0;run('scheduleAzRender()');pump();
  if(lockOff)run('ptrLockBrg='+lockOff)}
 const greenSettle={bearing:sb.mapObj.bearing,arrow:arrow()};
 /* deviate to dev and settle (sitting yellow / walking via blend) */
 for(let i=0;i<120;i++){sb.__now+=100;phone=dev;run('scheduleAzRender()');pump();
  if(lockOff)run('ptrLockBrg='+lockOff)}
 return{greenSettle,bearing:sb.mapObj.bearing,arrow:arrow(),
  green:line.className==='mePtrLine on'};
}
for(const dev of[30,-30,20,-20]){
 const r=make(dev,2,false);
 console.log('sitting dev',dev,JSON.stringify(r));
 ok('sitting dev '+dev+' green settle exact pin-up despite lock +2 (err<=0.3)',
   Math.abs(sd(r.greenSettle.bearing,0))<=0.3&&Math.abs(sd(r.greenSettle.arrow,0))<=0.3,
   r.greenSettle.bearing.toFixed(2)+'/'+r.greenSettle.arrow.toFixed(2));
 ok('sitting dev '+dev+' settle bearing=dev arrow=-dev (err<=0.3, was band+lock short)',
   Math.abs(sd(r.bearing,dev))<=0.3&&Math.abs(sd(r.arrow,-dev))<=0.3&&!r.green,
   r.bearing.toFixed(2)+'/'+r.arrow.toFixed(2));
}
/* static mechanism checks */
ok('APP_VERSION 1.351',src.includes("const APP_VERSION='1.351';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.351 vc352',man.includes('versionName="1.351"')&&man.includes('versionCode="352"'));}catch(e){ok('manifest 1.351 vc352',false)}
ok('native declination correction (GeomagneticField, non-game only)',
  java.includes('new GeomagneticField(')&&java.includes('gf.getDeclination()')&&
  java.includes('if (!isGame) az += declination();'));
ok('native push threshold 0.25',java.includes('d < 0.25f'));
ok('gate stable-offset re-anchor',src.includes('gateGameTravel>=20'));
ok('exact pin desired, 0.15 bands',src.includes('band=0.15;proof=0;rate=90')&&
  !src.includes('desired=(typeof ptrLockBrg'));
const idx=fs.readFileSync(dir+'/index.html','utf8');
ok('fast open preserved: meter before app.js, elements before boot, veil no word',
  idx.indexOf('paintMeter();')>0&&idx.indexOf('paintMeter();')<idx.indexOf("sc.src='app.js'")&&
  idx.indexOf('id="tabbar"')<idx.indexOf('paintMeter();')&&idx.includes('<div id="bootVeil" aria-hidden="true"><i></i></div>'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
