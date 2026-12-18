'use strict';
/* 1.311 — Hilal's field verdict on 1.310: sitting, return and the
   newest pinned place rotate the map 90 deg; walking good for
   both; saved places fail sitting AND walking; signals succeed.
   Cause: native azimuth pushes only on >=1 deg change, so a still
   phone (sitting, or walking straight with a steady front) sends
   nothing for seconds and phoneHeading fell back after 3 s to the
   WebView deviceorientation heading — a constant ~90 deg off his
   phone's true front (proven 2026-11-24, MainActivity 1.155).
   Judge read 90 deg deviation: yellow, map turned 90. Swing
   walking kept pushes fresh (success); steady-front walking
   starved them (saved places fail walking); signals won on
   timing. Fix: native azimuth, once arrived, is never replaced;
   stale native = phone has not turned. deviceorientation only
   when native never arrives. */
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
const T={lat:22.9333,lng:57.5333};
const P0={name:'old',lat:22.9200,lng:57.5200};
const sel={value:''};
const sb={console,__now:1000000,__raf:[],navTarget:null,myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,
 navTargetHidden:()=>false,curPage:'map',
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 requestAnimationFrame:cb=>{sb.__raf.push(cb)},L:a=>a,
 state:{places:[P0,{name:'new',lat:T.lat,lng:T.lng}],whispers:[{lat:T.lat,lng:T.lng,net:'4G',dbm:-100}]},
 $:id=>id==='arrowTarget'?sel:null,
 focusPlaceAt:()=>{},hideAllPlacePins:()=>{},locCadence:()=>{},
 savePinSession:()=>{},clearPinSession:()=>{},pinDoorMode:null, // 1.333 session recording stub
 openMap:()=>{},updateNav:()=>{},renderCompass:()=>{},healMapSoon:()=>{},
 renderArrow:()=>{},renderHomeArrow:()=>{},scheduleAzRender:()=>{},
 setTimeout:()=>0,clearTimeout:()=>{},setInterval:()=>0,clearInterval:()=>{}};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
 flyTo(){},getBearing(){return this.bearing},isZooming:()=>false,getZoom:()=>14,
 cameraForBounds:()=>null,getBounds:()=>({contains:()=>true}),once:()=>{}};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,dispWalking=false,ptrLockBrg=null,ptrDevSigned=null;',
 'let azNative=null,azNativeTs=0,heading=null;let window={};let navKind="place",journeyPin=null,startedOver=false;',
 'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0,navLine=null;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'effHeading'),
 src.slice(src.indexOf('/*1307 gate start*/'),src.indexOf('/*1307 gate end*/')),
 extractFn(src,'phoneHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),
 extractFn(src,'updatePtr'),extractFn(src,'openMapAt')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<80){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
const green=()=>line.className==='mePtrLine on';
function stale(){run('ptrKey="stale";smHeading=140;calmBeyondDir=1;bearingAnimN=99;'+
 'headAnchor=200;gameAnchor=10;gatedHeading=205;headStableVal=200;gameStableVal=10;'+
 'applyHeadingUp._tbSm=123;applyHeadingUp._tbKey="x";applyHeadingUp._ts=999;startedOver=true')}
/* unit: stale native never replaced by the 90-deg-off fallback */
run('azNative=10;azNativeTs=1;heading=100');
ok('stale native azimuth kept, no 90-deg fallback',run('phoneHeading()')===10,run('phoneHeading()'));
run('azNative=null;heading=100');
ok('deviceorientation only when native never arrived',run('phoneHeading()')===100);
/* guide: native pushes sparse (still/steady phone: change <1 deg
   sends nothing); deviceorientation poison = true front + 90 */
function guide(o){
 sel.value=o.kind==='w'?'p1':'w';stale();
 run('journeyPin=null;azNative=null;azNativeTs=0;heading=null;openMapAt('+T.lat+','+T.lng+(o.kind==='w'?',\'w\'':'')+')');
 line.className='mePtrLine';sb.mapObj.bearing=35;run('lastBearingApplied=35;ptrGreen=false;ptrSmooth=null');
 let e=0,n=-548;const samples=[],bearings=[],arrow=[];
 const steps=o.secs*10;
 for(let i=0;i<steps;i++){sb.__now+=100;const t=i/10;
  const hd=(typeof o.heading==='function'?o.heading(t):o.heading)*Math.PI/180;
  e+=(o.speed||0)*0.1*Math.sin(hd);n+=(o.speed||0)*0.1*Math.cos(hd);
  sb.myLoc=off(e,n);sb.dispLoc=off(e,n);
  const phone=typeof o.phone==='function'?o.phone(t):o.phone;
  run('dispWalking='+(o.speed?'true':'false'));
  run('heading='+((phone+90)%360)); /* poison fallback, always present */
  const push=o.push?o.push(t):true;
  if(push){run('window.__onGameAz('+(200+phone)+')');run('window.__onAz('+phone+')')}
  run('applyHeadingUp()');run('updatePtr()');pump();
  samples.push(green());bearings.push(((sb.mapObj.bearing+540)%360)-180);
  const m=/rotate\(([-\d.]+)deg\)/.exec(ptr.style.transform||'');
  arrow.push(m?((+m[1]+540)%360)-180:0);}
 return{samples,bearings,arrow};}
const frac=(s,a,b)=>{const x=s.slice(a*10,b*10);return x.filter(Boolean).length/Math.max(1,x.length)};
/* sitting still facing the pin, native push only at entry:
   return / newest / saved place entry (one central door) */
let g=guide({heading:0,phone:0,secs:25,speed:0,push:t=>t===0});
console.log('MEASURE sit still place b@20='+g.bearings[200].toFixed(1)+' a='+g.arrow[200].toFixed(1)+' green='+frac(g.samples,10,25).toFixed(2)+' sel='+sel.value);
ok('place entry arms p1',sel.value==='p1',sel.value);
ok('sitting still place: no 90-deg rotation, pin-up green',
  Math.abs(g.bearings[200])<=2&&Math.abs(g.arrow[200])<=2&&frac(g.samples,10,25)>=0.98);
/* signals regression: sitting still signal entry stays success */
g=guide({kind:'w',heading:0,phone:0,secs:25,speed:0,push:t=>t===0});
console.log('MEASURE sit still signal b@20='+g.bearings[200].toFixed(1)+' green='+frac(g.samples,10,25).toFixed(2)+' sel='+sel.value);
ok('sitting still signal: pin-up green (success kept)',
  sel.value==='w'&&Math.abs(g.bearings[200])<=2&&frac(g.samples,10,25)>=0.98);
/* walking straight, steady front: native push every 5 s only */
g=guide({heading:0,phone:0,secs:45,speed:1.4,push:t=>Math.abs(t%5)<0.05});
const br=g.bearings.slice(200,450);
console.log('MEASURE walk steady green='+frac(g.samples,20,45).toFixed(2)+' bearingRange='+(Math.max(...br)-Math.min(...br)).toFixed(1)+' b@40='+g.bearings[400].toFixed(1));
ok('walking steady-front place: green stable, map pin-up',
  frac(g.samples,20,45)>=0.9&&(Math.max(...br)-Math.min(...br))<=3&&Math.abs(g.bearings[400])<=2);
/* real sitting turn still answers: continuous native while turning */
g=guide({heading:0,speed:0,secs:35,phone:t=>t<10?0:(t<11?30*(t-10):(t<20?30:(t<21?30-30*(t-20):0))),
  push:t=>t<1||(t>=10&&t<22)});
console.log('MEASURE sit turn b@15='+g.bearings[150].toFixed(1)+' a='+g.arrow[150].toFixed(1)+' return b@30='+g.bearings[300].toFixed(1)+' green25-35='+frac(g.samples,25,35).toFixed(2));
ok('sitting deviated: yellow, map phone-front, arrow counter',
  frac(g.samples,15,20)===0&&Math.abs(g.bearings[150]-30)<=4&&Math.abs(g.arrow[150]+30)<=4);
ok('sitting return then still: pin-up green, no 90 drift',
  Math.abs(g.bearings[300])<=2.5&&frac(g.samples,25,35)>=0.98);
/* walking swing regression (the good walking he reported) */
g=guide({heading:0,speed:1.4,secs:45,phone:t=>21*Math.sin(t*Math.PI)});
const br2=g.bearings.slice(200,450);
console.log('MEASURE walk swing green='+frac(g.samples,20,45).toFixed(2)+' bearingRange='+(Math.max(...br2)-Math.min(...br2)).toFixed(1));
ok('walking swing: green stable, map pin-up (good walking kept)',
  frac(g.samples,20,45)>=0.9&&(Math.max(...br2)-Math.min(...br2))<=3);
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
