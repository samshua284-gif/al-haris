'use strict';
/* 1.323 — Hilal sitting on 1.322: right deviation still does not
   respond quickly; also more arrow/line accuracy toward the pin.
   Measured on 1.322 FULL chain (green start, phone ramp 0.4 s):
   dead time 1.58 s before yellow/map moved (1.322 only sped the
   glide after yellow); with compass reading 8 deg low (his right
   side) true +30 right yellowed at 2.0 s vs 1.1 s left, and
   +20 right NEVER yellowed (map stayed pin-up green).
   Fix, sitting only: quicker front/deviation smoothing, fast-
   yellow evidence RELATIVE to the aligned green baseline
   (compass offset included) firing after 350 ms on a proven
   turn, no second map proof, stop bands 0.6 deg, and desired
   bearing corrected by the baseline so map/arrow/line settle
   at the true deviation. Walking paths untouched — proven
   identical swing travel vs the pre-1.323 backup below. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.323',src.includes("const APP_VERSION='1.323';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.323 vc324',man.includes('versionName="1.323"')&&man.includes('versionCode="324"'));}catch(e){ok('manifest 1.323 vc324',false)}
ok('1.311 phoneHeading rule intact',src.includes('function phoneHeading(){return azNative!=null?azNative:heading}'));
ok('no 1.320 freshGuidanceState',!src.includes('freshGuidanceState'));
ok('line geometry exact dot->pin',src.includes('coordinates:show?[[from.lng,from.lat],[tgt.lng,tgt.lat]]:[]'));
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}throw new Error(name)}
function make(code){
 const line={className:'mePtrLine'};const ptr={style:{},children:[line]};
 const sb={console,__now:1000000,__raf:[],navTarget:{lat:22.9433,lng:57.5333},
  myLoc:{lat:22.9333,lng:57.5333,acc:5},dispLoc:{lat:22.9333,lng:57.5333,acc:5},
  gpsCourse:null,gpsCourseTs:0,navTargetHidden:()=>false,
  document:{getElementById:id=>id==='mePtr'?ptr:null},
  requestAnimationFrame:cb=>{sb.__raf.push(cb)},performance:{now:()=>sb.__now},L:a=>a};
 sb.Date={now:()=>sb.__now};
 sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
  getBearing(){return this.bearing},isZooming:()=>false,getZoom:()=>11};
 vm.createContext(sb);
 vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,dispWalking=false,ptrLockBrg=null,ptrDevSigned=null;',
  'let azNative=null,azNativeTs=0;let window={};let scheduleAzRender=()=>{};let headingUp=true,lastBearingApplied=null,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0;',
  'function phoneHeading(){return azNative}',
  extractFn(code,'hav'),extractFn(code,'brg'),extractFn(code,'angDiff'),
  extractFn(code,'effHeading'),
  code.slice(code.indexOf('/*1307 gate start*/'),code.indexOf('/*1307 gate end*/')),
  extractFn(code,'bearingRetry'),extractFn(code,'applyHeadingUp'),extractFn(code,'updatePtr')].join('\n'),sb);
 const run=e=>vm.runInContext(e,sb);
 function pump(){let g=0;while(sb.__raf.length&&g++<80){const q=sb.__raf.splice(0);q.forEach(cb=>cb())}}
 function frame(c){sb.__now+=16.7;
   run('window.__onGameAz('+(200+c)+')');run('window.__onAz('+((c+360)%360)+')');
   run('applyHeadingUp()');run('updatePtr()');pump();}
 const green=()=>line.className==='mePtrLine on';
 const brgNow=()=>((sb.mapObj.bearing+540)%360)-180;
 const arrowNow=()=>{const m=/rotate\(([-0-9.]+)deg\)/.exec(ptr.style.transform||'');
   return m?((+m[1]+540)%360)-180:0};
 function turn(off,deg){
  for(let i=0;i<300;i++)frame(off);
  const green0=green();let tYellow=null,tFirst=null,t90=null;
  for(let i=0;i<360;i++){const t=(i+1)/60;frame(off+deg*Math.min(1,t/0.4));
   if(tYellow==null&&!green())tYellow=t;
   if(tFirst==null&&Math.abs(brgNow())>1)tFirst=t;
   if(t90==null&&Math.abs(brgNow())>=Math.abs(deg)*0.9)t90=t;}
  const held={final:brgNow(),arrow:arrowNow(),green:green()};
  let tGreen=null; /* return to straight */
  for(let i=0;i<360;i++){const t=(i+1)/60;frame(off+deg*(1-Math.min(1,t/0.4)));
   if(tGreen==null&&green())tGreen=t;}
  return{green0,tYellow,tFirst,t90,held,tGreen,final:brgNow(),greenEnd:green()};}
 function still(off){
  for(let i=0;i<300;i++)frame(off);
  let travel=0,prev=brgNow(),yellow=0;const N=1800;
  for(let i=0;i<N;i++){const t=i/60;
   frame(off+3*Math.sin(2*Math.PI*0.13*t)+2*Math.sin(2*Math.PI*0.31*t+1));
   /* game az held still in frame() via compass: re-push still game */
   travel+=Math.abs(brgNow()-prev);prev=brgNow();if(!green())yellow++;}
  return{travel,yellowFrac:yellow/N};}
 return{turn,still};
}
/* walking swing: applyHeadingUp alone, dispWalking=true (1.322 harness) */
function swing(code){
 const ptr={_fyHold:1};let phone=0;
 const sb={console,__now:1000000,__raf:[],navTarget:{lat:22.9433,lng:57.5333},
  myLoc:{lat:22.9333,lng:57.5333,acc:5},dispLoc:{lat:22.9333,lng:57.5333,acc:5},
  gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false,
  document:{getElementById:id=>id==='mePtr'?ptr:null},
  requestAnimationFrame:cb=>{sb.__raf.push(cb)},L:a=>a};
 sb.Date={now:()=>sb.__now};
 sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
  getBearing(){return this.bearing},isZooming:()=>false};
 vm.createContext(sb);
 vm.runInContext(['let ptrGreen=false,ptrLockBrg=null,ptrDevSigned=null,dispWalking=true;',
  'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0;',
  extractFn(code,'hav'),extractFn(code,'brg'),extractFn(code,'effHeading'),
  extractFn(code,'bearingRetry'),extractFn(code,'applyHeadingUp')].join('\n'),sb);
 const run=e=>vm.runInContext(e,sb);
 function pump(){let g=0;while(sb.__raf.length&&g++<80){const q=sb.__raf.splice(0);q.forEach(cb=>cb())}}
 for(let i=0;i<20;i++){sb.__now+=100;run('applyHeadingUp()');pump()}
 sb.mapObj.bearing=0;run('lastBearingApplied=0;smHeading=0;');
 let travel=0,prev=0,mn=1e9,mx=-1e9;
 for(let i=0;i<350;i++){sb.__now+=100;const t=i/10;
  phone=30+28*Math.sin(2*Math.PI*0.7*t);
  run('applyHeadingUp()');pump();
  const b=((sb.mapObj.bearing+540)%360)-180;
  if(t>5){travel+=Math.abs(b-prev);mn=Math.min(mn,b);mx=Math.max(mx,b)}prev=b;}
 return{travel,range:mx-mn};
}
const m=make(src);
const R30=m.turn(0,30),L30=make(src).turn(0,-30);
const Ro30=make(src).turn(-8,30),Lo30=make(src).turn(-8,-30);
const Ro20=make(src).turn(-8,20),Lo20=make(src).turn(-8,-20);
console.log('R30',JSON.stringify(R30));console.log('Ro30',JSON.stringify(Ro30));
console.log('Ro20',JSON.stringify(Ro20));console.log('Lo20',JSON.stringify(Lo20));
ok('sitting right 30 yellow <=0.9s, map 90% <=1.0s',R30.tYellow<=0.9&&R30.t90<=1.0,R30.tYellow+'/'+R30.t90);
ok('sitting left 30 symmetric <=0.9s',L30.tYellow<=0.9&&L30.t90<=1.0,L30.tYellow+'/'+L30.t90);
ok('right 30 with compass -8 yellow <=0.9s (was 2.0)',Ro30.tYellow<=0.9,Ro30.tYellow);
ok('right 20 with compass -8 yellows <=1.0s (was never)',Ro20.tYellow!=null&&Ro20.tYellow<=1.0,Ro20.tYellow);
ok('left 20 with compass -8 symmetric <=1.0s',Lo20.tYellow!=null&&Lo20.tYellow<=1.0,Lo20.tYellow);
ok('accuracy: held bearing within 1 deg of true deviation (offset -8)',
  Math.abs(Ro30.held.final-30)<=1&&Math.abs(Lo30.held.final+30)<=1&&Math.abs(Ro20.held.final-20)<=1,
  Ro30.held.final+'/'+Lo30.held.final+'/'+Ro20.held.final);
ok('accuracy: arrow screen angle = -deviation within 1 deg (offset -8)',
  Math.abs(Ro30.held.arrow+30)<=1&&Math.abs(Ro20.held.arrow+20)<=1,
  Ro30.held.arrow+'/'+Ro20.held.arrow);
ok('return straight: green back <=2.5s, map pin-up within 1 deg',
  Ro30.tGreen!=null&&Ro30.tGreen<=2.5&&Math.abs(Ro30.final)<=1&&Ro30.greenEnd,
  Ro30.tGreen+'/'+Ro30.final);
for(const off of [0,-8,8]){
 const st=make(src).still(off);console.log('still',off,JSON.stringify(st));
 ok('still straight offset '+off+': no yellow, map does not move',st.yellowFrac===0&&st.travel===0,JSON.stringify(st));}
const sw=swing(src);console.log('walking swing',JSON.stringify(sw));
try{
 const old=fs.readFileSync(dir+'/app.js.pre1323.bak','utf8');
 ok('backup is 1.322',old.includes("const APP_VERSION='1.322';"));
 const co30=make(old).turn(-8,30),co20=make(old).turn(-8,20);
 console.log('control Ro30',JSON.stringify(co30));console.log('control Ro20',JSON.stringify(co20));
 ok('control right 30 was slow >=1.8s',co30.tYellow>=1.8,co30.tYellow);
 ok('control right 20 never yellowed',co20.tYellow==null,co20.tYellow);
 const swo=swing(old);console.log('control swing',JSON.stringify(swo));
 ok('walking swing identical to 1.322/1.312',Math.abs(sw.travel-swo.travel)<0.01&&Math.abs(sw.range-swo.range)<0.01,
   sw.travel+' vs '+swo.travel);
}catch(e){ok('backup comparison',false,String(e))}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
