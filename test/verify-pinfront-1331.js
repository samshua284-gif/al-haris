'use strict';
/* 1.331 — Hilal's screenshot (remaining 1 m, compass جنوب غرب
   244 deg): «عندما يكون اتجاه الهاتف للغرب مباشره في وضع الدبوس
   السهم يشير الى جنوب غرب» + «في السابق قمنا بالتعديل بدون وضع
   دبوس». Without a pin the map rotates with the front and the
   front arrow sits up; in pin mode the <=2.5 m map hold froze
   the map north-up while the 1.327 arrow aimed at the front, so
   the arrow lay south-west across the frozen map (screen angle
   = 244 in his screenshot). Fix: the hold applies only while
   straight/green; deviated on the pin the map rotates with the
   corrected front as without a pin, and the arrow aim takes
   the same baseline correction as the map (1.323). */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.331',src.includes("const APP_VERSION='1.331';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.331 vc332',man.includes('versionName="1.331"')&&man.includes('versionCode="332"'));}catch(e){ok('manifest 1.331 vc332',false)}
ok('1.311 phoneHeading rule intact',src.includes('function phoneHeading(){return azNative!=null?azNative:heading}'));
ok('map hold only while green',src.includes("if(dd<=2.5&&(typeof ptrGreen==='undefined'||ptrGreen))"));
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
 const sb={console,__now:1000000,__raf:[],
  navTarget:{lat:22.9333,lng:57.5333},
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
/* A: Hilal's screenshot — pin 1 m north, phone front 244.
   Map must rotate with the front (not freeze north-up) and the
   arrow must sit up on screen, geo = front 244. */
{
 const h=make(src);
 h.sb.navTarget={lat:22.933309,lng:57.5333}; /* ~1 m north */
 for(let i=0;i<900;i++)h.frame(0); /* arrive straight: map pin-up */
 for(let i=0;i<900;i++)h.frame(244); /* turn to front 244 on the pin */
 const g=h.arrowGeo(),s=h.screen(),mb=((h.sb.mapObj.bearing%360)+360)%360;
 ok('A on pin front 244: map rotates with front ~244',h.diff(mb,244)<=3,mb.toFixed(1));
 ok('A on pin front 244: arrow geo = front 244',g!=null&&h.diff(g,244)<=3,g&&g.toFixed(1));
 ok('A on pin front 244: arrow up on screen (not SW)',s!=null&&h.diff(s,0)<=3,s&&s.toFixed(1));
 /* turn west 270 at the pin: arrow west, up */
 for(let i=0;i<900;i++)h.frame(270);
 const g2=h.arrowGeo(),s2=h.screen();
 ok('A turn west 270 at pin: arrow geo = 270 west',g2!=null&&h.diff(g2,270)<=3,g2&&g2.toFixed(1));
 ok('A turn west 270 at pin: arrow up on screen',s2!=null&&h.diff(s2,0)<=3,s2&&s2.toFixed(1));
}
/* B: straight/green on the pin — map fixed pin-up, arrow up. */
{
 const h=make(src);
 h.sb.navTarget={lat:22.933309,lng:57.5333};
 for(let i=0;i<900;i++)h.frame(0);
 const mb=((h.sb.mapObj.bearing%360)+360)%360,s=h.screen();
 ok('B green on pin: map fixed pin-up ~0',h.diff(mb,0)<=3,mb.toFixed(1));
 ok('B green on pin: arrow up',s!=null&&h.diff(s,0)<=3,s&&s.toFixed(1));
 ok('B green on pin: ptrGreen',h.run('ptrGreen')===true);
}
/* C: compass offset -8 learned sitting green (pin north, reading
   352 = true north), then turn to reading 262 = true west 270:
   map and arrow both on true west, arrow up. */
{
 const h=make(src);
 h.sb.navTarget={lat:22.933309,lng:57.5333};
 for(let i=0;i<900;i++)h.frame(352);
 ok('C baseline learned ~-8',h.ptr._fyBase!=null&&Math.abs(h.ptr._fyBase+8)<=2,h.ptr._fyBase);
 for(let i=0;i<1200;i++)h.frame(262);
 const g=h.arrowGeo(),s=h.screen(),mb=((h.sb.mapObj.bearing%360)+360)%360;
 ok('C true west: map ~270',h.diff(mb,270)<=4,mb.toFixed(1));
 ok('C true west: arrow geo ~270',g!=null&&h.diff(g,270)<=4,g&&g.toFixed(1));
 ok('C true west: arrow up on screen',s!=null&&h.diff(s,0)<=4,s&&s.toFixed(1));
}
/* D: far from pin deviated — 1.305 rule untouched, arrow to pin. */
{
 const h=make(src);
 h.sb.navTarget={lat:22.9378,lng:57.5333}; /* ~500 m north */
 for(let i=0;i<900;i++)h.frame(0);
 for(let i=0;i<900;i++)h.frame(244);
 const g=h.arrowGeo();
 ok('D far deviated: arrow geo still pin (0)',g!=null&&h.diff(g,0)<=5,g&&g.toFixed(1));
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
