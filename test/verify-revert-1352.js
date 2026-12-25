'use strict';
/* 1.352 — Hilal field verdict on 1.351: "now worse, direction
   deviates far". 1.350 deviated only slightly. Mechanisms in the
   1.351 bundle that can deviate FAR, measured here on real code:
   (1) stable-offset gate re-anchor: a large magnetic compass
       offset (+30) while walking swing travels the game witness
       >=20 deg in 3 s, so the gate re-anchors onto the disturbed
       compass whole — the 1.307 cap (allowed+4) is defeated.
       1.350 held it at 4 deg.
   (2) exact pin-bearing desired near (<100 m) with halved tbSm
       tau + 0.15 band: map chases GPS-wander bearing; corridor
       anchor (1.350) held desired stable while green.
   Fix per field-failure rule: return direction behaviour exactly
   to 1.350 (the differing path), keep every successful
   modification, version 1.352. No new guess stacked. */
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
const fs=require('fs'),vm=require('vm');
const dir='/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
const manifest=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
function extractGate(s){const a=s.indexOf('/*1307 gate start*/'),b=s.indexOf('/*1307 gate end*/');return s.slice(a,b)}
const sd=(a,b)=>((a-b+540)%360)-180;

function gateRun(mode){
 const sb={console,__now:1000000,scheduleAzRender:()=>{}};sb.window=sb;
 sb.Date={now:()=>sb.__now};
 vm.createContext(sb);
 vm.runInContext('let azNative=null,azNativeTs=0;\n'+extractGate(src)+
  '\nfunction phoneHeading(){return azNative}',sb);
 const run=e=>vm.runInContext(e,sb);
 for(let i=0;i<20;i++){sb.__now+=100;run('window.__onGameAz(0)');run('window.__onAz(0)')}
 let maxErr=0,lateErr=0;
 if(mode==='offset-walk'){
  /* magnetic disturbance: compass offset +30, true front = swing */
  for(let i=0;i<120;i++){sb.__now+=100;const t=i/10;
   const swing=35*Math.sin(2*Math.PI*t/4.5);
   run('window.__onGameAz('+swing+')');run('window.__onAz('+((swing+30+360)%360)+')');
   const e=Math.abs(sd(run('phoneHeading()'),swing));
   maxErr=Math.max(maxErr,e); if(t>=6)lateErr=Math.max(lateErr,e);
  }
 }else if(mode==='offset-still'){
  for(let i=0;i<40;i++){sb.__now+=100;run('window.__onGameAz(0)');run('window.__onAz(30)');
   maxErr=Math.max(maxErr,Math.abs(sd(run('phoneHeading()'),0)));}
 }else if(mode==='turn'){
  /* real turn 0->60 sitting, both witnesses agree: must follow */
  for(let i=0;i<=60;i++){sb.__now+=100;run('window.__onGameAz('+i+')');run('window.__onAz('+i+')')}
  lateErr=Math.abs(sd(run('phoneHeading()'),60));
 }
 return {maxErr,lateErr};
}
let r=gateRun('offset-walk');
ok('walking magnetic offset +30 capped <=4.01 (1.350 behaviour)',r.maxErr<=4.01,'maxErr='+r.maxErr.toFixed(2)+' late='+r.lateErr.toFixed(2));
r=gateRun('offset-still');
ok('still magnetic offset +30 capped <=4.01',r.maxErr<=4.01,'maxErr='+r.maxErr.toFixed(2));
r=gateRun('turn');
ok('real turn followed to 60',r.lateErr<=0.01,'err='+r.lateErr);

/* direction behaviour exactly as 1.350: no 1.351 mechanisms */
ok('no stable-offset re-anchor',!src.includes('gateDiffVal'));
ok('no declination correction',!java.includes('GeomagneticField')&&!java.includes('declination()'));
ok('corridor anchor desired restored (green+yellow)',
  (src.match(/ptrLockBrg!=='undefined'&&ptrLockBrg!=null\)\?ptrLockBrg/g)||[]).length>=2);
ok('near tbSm tau restored',src.includes('const tauTb=dd<12?0.9:(dd<25?0.5:(dd<60?0.4:0.3))'));
ok('walking front tau 0.6 restored',src.includes("dispWalking)?0.6:0.07"));
ok('green band restored',src.includes("band=near?band:((typeof dispWalking!=='undefined'&&dispWalking)?0.4:0.25)"));
ok('yellow band restored',src.includes('band=_walkingNow?0.75:0.25'));
ok('native push 0.5deg restored',(java.match(/d < 0\.5f/g)||[]).length===2);
/* successful modifications kept */
ok('fast open / signal meter kept',src.includes('1.346')||fs.existsSync(dir+'/test/verify-signalfast-1346.js'));
ok('zoom-stable 1.350 kept',src.includes('1.350'));
ok('version 1.352',src.includes("APP_VERSION='1.352'")&&manifest.includes('android:versionName="1.352"')&&manifest.includes('android:versionCode="353"'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
