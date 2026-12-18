'use strict';
/* 1.342 — Hilal's screenshot (compass شمال 347 deg, arrow
   pointing south down the screen): «عند اخفاء الدبوس يضل
   السهم يشير الى اتجاه الدبوس المفروض يشير الى مقدمة
   الهاتف». Hiding the pin took pin/ring/line/numbers but
   the arrow aim stayed the pin bearing beyond 12 m. Fix:
   hidden pin, the arrow aims at the smoothed phone front
   at any range (raw front, agreeing with the uncorrected
   map follow + compass reading), bypassing the arrival
   freeze, full opacity. Visible pin untouched. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.342',src.includes("const APP_VERSION='1.342';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.342 vc343',man.includes('versionName="1.342"')&&man.includes('versionCode="343"'));}catch(e){ok('manifest 1.342 vc343',false)}
ok('1.311 phoneHeading rule intact',src.includes('function phoneHeading(){return azNative!=null?azNative:heading}'));
ok('hidden front aim any range',src.includes('ddPtr<=12||navTargetHidden()'));
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}throw new Error(name)}
function make(code,hidden){
 const line={className:'mePtrLine'};const ptr={style:{},children:[line]};
 const sb={console,__now:1000000,__raf:[],__hidden:!!hidden,
  navTarget:{lat:22.9333,lng:57.5333},
  myLoc:{lat:22.9333,lng:57.5333,acc:5},dispLoc:{lat:22.9333,lng:57.5333,acc:5},
  gpsCourse:null,gpsCourseTs:0,
  document:{getElementById:id=>id==='mePtr'?ptr:null},
  requestAnimationFrame:cb=>{sb.__raf.push(cb)},performance:{now:()=>sb.__now},L:a=>a};
 sb.navTargetHidden=()=>sb.__hidden;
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
 function pump(){let g=0;while(sb.__raf.length&&g++<200){const q=sb.__raf.splice(0);q.forEach(cb=>cb())}}
 function frame(c){sb.__now+=16.7;
   run('window.__onGameAz('+(200+c)+')');run('window.__onAz('+((c%360+360)%360)+')');
   run('applyHeadingUp()');run('updatePtr()');pump();}
 const screen=()=>{const m=/rotate\(([-0-9.]+)deg\)/.exec(ptr.style.transform||'');
   return m?(((+m[1])%360)+360)%360:null};
 const arrowGeo=()=>{const s=screen();return s==null?null:(((s+sb.mapObj.bearing)%360)+360)%360};
 const diff=(a,b)=>Math.abs(((a-b+540)%360)-180);
 return{sb,run,frame,arrowGeo,screen,diff,ptr};
}
/* A: Hilal's screenshot — pin ~500 m SOUTH (bearing 180),
   pin hidden, phone front 347 north. Arrow geo must be the
   front 347, up on screen, NOT south to the hidden pin. */
{
 const h=make(src,true);
 h.sb.navTarget={lat:22.9288,lng:57.5333}; /* ~500 m south */
 for(let i=0;i<1200;i++)h.frame(347);
 const g=h.arrowGeo(),s=h.screen();
 ok('A hidden far front 347: arrow geo = front 347',g!=null&&h.diff(g,347)<=3,g&&g.toFixed(1));
 ok('A hidden far front 347: arrow not to hidden pin (180)',g!=null&&h.diff(g,180)>90,g&&g.toFixed(1));
 ok('A hidden far front 347: arrow up on screen',s!=null&&h.diff(s,0)<=12,s&&s.toFixed(1));
 ok('A hidden: arrow yellow/original line',h.ptr.children[0].className==='mePtrLine',h.ptr.children[0].className);
 /* turn east 90, still hidden: arrow follows the front */
 for(let i=0;i<1200;i++)h.frame(90);
 const g2=h.arrowGeo(),s2=h.screen();
 ok('A hidden turn east 90: arrow geo = 90',g2!=null&&h.diff(g2,90)<=3,g2&&g2.toFixed(1));
 ok('A hidden turn east 90: arrow up on screen',s2!=null&&h.diff(s2,0)<=12,s2&&s2.toFixed(1));
}
/* B: hidden near/on the pin (1 m north), front 244: arrow
   geo = front, full opacity (no arrival fade). */
{
 const h=make(src,true);
 h.sb.navTarget={lat:22.933309,lng:57.5333};
 for(let i=0;i<1200;i++)h.frame(244);
 const g=h.arrowGeo();
 ok('B hidden on pin front 244: arrow geo = 244',g!=null&&h.diff(g,244)<=3,g&&g.toFixed(1));
 ok('B hidden on pin: full opacity',h.ptr.style.opacity==='1',h.ptr.style.opacity);
}
/* C: visible pin far deviated — 1.305 untouched, arrow to pin. */
{
 const h=make(src,false);
 h.sb.navTarget={lat:22.9378,lng:57.5333}; /* ~500 m north */
 for(let i=0;i<900;i++)h.frame(0);
 for(let i=0;i<900;i++)h.frame(244);
 const g=h.arrowGeo();
 ok('C visible far deviated: arrow geo still pin (0)',g!=null&&h.diff(g,0)<=5,g&&g.toFixed(1));
}
/* D: visible on pin front 244 — 1.327/1.331 preserved. */
{
 const h=make(src,false);
 h.sb.navTarget={lat:22.933309,lng:57.5333};
 for(let i=0;i<900;i++)h.frame(0);
 for(let i=0;i<900;i++)h.frame(244);
 const g=h.arrowGeo(),s=h.screen();
 ok('D visible on pin front 244: arrow geo = 244',g!=null&&h.diff(g,244)<=3,g&&g.toFixed(1));
 ok('D visible on pin: arrow up on screen',s!=null&&h.diff(s,0)<=3,s&&s.toFixed(1));
 ok('D visible on pin: arrival fade kept',h.ptr.style.opacity==='.25',h.ptr.style.opacity);
}
/* E: hide mid-navigation — visible heading to pin south,
   then hide: arrow leaves the pin bearing for the front. */
{
 const h=make(src,false);
 h.sb.navTarget={lat:22.9288,lng:57.5333};
 for(let i=0;i<900;i++)h.frame(347);
 const gVis=h.arrowGeo();
 ok('E visible: arrow geo = pin south 180',gVis!=null&&h.diff(gVis,180)<=5,gVis&&gVis.toFixed(1));
 h.sb.__hidden=true;
 for(let i=0;i<1200;i++)h.frame(347);
 const g=h.arrowGeo();
 ok('E after hide: arrow geo = front 347',g!=null&&h.diff(g,347)<=3,g&&g.toFixed(1));
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
