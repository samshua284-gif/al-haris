'use strict';
/* 1.321 — Hilal: 1.320 made sitting arrow/line direction worse;
   make it like the last good edit of yesterday, 1.312. Fix: the
   whole 1.320 guidance change is reverted (complete fresh-state
   reset on every entry and pack completion, native azimuth
   re-push, arming the saved place on pack completion). Direction
   code is then byte-identical to 1.312, proven below against the
   pre-1.313 backup when present. Non-direction 1.313-1.319 work
   (area name, pack order/delete, notices, estimate) stays. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.321',src.includes("const APP_VERSION='1.321';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.321 vc322',man.includes('versionName="1.321"')&&man.includes('versionCode="322"'));}catch(e){ok('manifest 1.321 vc322',false)}
ok('no freshGuidanceState (1.320 reverted)',!src.includes('freshGuidanceState'));
ok('no armPlaceAfterPack (1.320 reverted)',!src.includes('armPlaceAfterPack'));
ok('no requestAzimuth call (1.320 reverted)',!src.includes('requestAzimuth'));
try{const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
  ok('native requestAzimuth removed',!java.includes('requestAzimuth'));}catch(e){ok('native requestAzimuth removed',false)}
/* 1.311 rule intact: native azimuth never replaced */
ok('1.311 phoneHeading rule',src.includes('function phoneHeading(){return azNative!=null?azNative:heading}'));
/* entry reset is the 1.309/1.310 one, witnesses survive entry */
ok('entry reset as 1.312',src.includes("ptrKey='';smHeading=null;calmBeyondSince=0;calmBeyondDir=0;bearingAnimN=0;"));
ok('smoothed front witness not cleared on entry',!/_smPh=null;ptr\._smPhTs=0/.test(src));
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)return null;
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
 return null}
try{
  const old=fs.readFileSync(dir+'/app.js.pre1313.bak','utf8'); /* = 1.312 */
  ok('backup is 1.312',old.includes("const APP_VERSION='1.312';"));
  for(const fn of ['applyHeadingUp','updatePtr','phoneHeading','effHeading','ptrHeading','openMapAt','renderNavLine'])
    ok(fn+' identical to 1.312',extractFn(src,fn)===extractFn(old,fn));
  const gate=s=>s.slice(s.indexOf('/*1307 gate start*/'),s.indexOf('/*1307 gate end*/'));
  ok('gyro gate identical to 1.312',gate(src)===gate(old));
}catch(e){ok('1.312 backup comparison',false,String(e))}
/* sitting silence trace through the real gate: still phone, native
   pushes stop, heading must hold (never fall to deviceorientation) */
const vm=require('vm');
const gateSrc=src.slice(src.indexOf('/*1307 gate start*/'),src.indexOf('/*1307 gate end*/'));
const sb={console,window:{},scheduleAzRender(){},heading:170,azNative:null,azNativeTs:0};
sb.window=sb;vm.createContext(sb);
vm.runInContext(gateSrc+'\nfunction phoneHeading(){return azNative!=null?azNative:heading}',sb);
sb.__onGameAz(80);sb.__onAz(80);
ok('sitting heading accepted',sb.phoneHeading()===80,sb.phoneHeading());
/* silence: no more pushes; value holds */
ok('sitting silence holds native heading',sb.phoneHeading()===80&&sb.phoneHeading()!==170);
/* magnetic slew while still is capped by the gate */
sb.__onGameAz(80);sb.__onAz(216);
ok('still-phone magnetic slew capped',Math.abs(sb.phoneHeading()-86)<=0.01,sb.phoneHeading());
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
