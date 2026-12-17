'use strict';
/* 1.309 — Hilal's field verdict: return to a pinned place is a
   dazzling success sitting and walking, but going from saved
   places / the newest pinned place is where the fault happens.
   The return chip alone armed the return-target select before
   opening; the saved row and newest card never did, and every
   entry carried stale guidance state (gyro anchor, colour
   verdicts). Place entry now arms centrally in openMapAt exactly
   as return did, with fresh guidance state. Signal entry ('w')
   untouched — Hilal: the signal map is fine. */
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
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>sb.__az,__az:0,
 navTargetHidden:()=>false,curPage:'map',
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 requestAnimationFrame:cb=>{sb.__raf.push(cb)},L:a=>a,
 state:{places:[P0,{name:'new',lat:T.lat,lng:T.lng}],whispers:[]},
 $:id=>id==='arrowTarget'?sel:null,
 focusPlaceAt:()=>{},hideAllPlacePins:()=>{},locCadence:()=>{},
 openMap:()=>{},updateNav:()=>{},renderCompass:()=>{},healMapSoon:()=>{},
 renderArrow:()=>{},renderHomeArrow:()=>{},scheduleAzRender:()=>{},
 setTimeout:()=>0,clearTimeout:()=>{},setInterval:()=>0,clearInterval:()=>{}};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
 flyTo(){},getBearing(){return this.bearing},isZooming:()=>false,getZoom:()=>14,
 cameraForBounds:()=>null,getBounds:()=>({contains:()=>true}),once:()=>{}};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,dispWalking=false,ptrLockBrg=null,ptrDevSigned=null;',
 'let azNative=null,azNativeTs=0;let window={};let navKind="place",journeyPin=null,startedOver=false;',
 'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0,navLine=null;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'effHeading'),
 src.slice(src.indexOf('/*1307 gate start*/'),src.indexOf('/*1307 gate end*/')),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),
 extractFn(src,'updatePtr'),extractFn(src,'openMapAt')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<80){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
const green=()=>line.className==='mePtrLine on';
function stale(){run('ptrKey="stale";smHeading=140;calmBeyondDir=1;bearingAnimN=99;'+
 'headAnchor=200;gameAnchor=10;gatedHeading=205;headStableVal=200;gameStableVal=10;'+
 'applyHeadingUp._tbSm=123;applyHeadingUp._tbKey="x";applyHeadingUp._ts=999;startedOver=true')}
function entryState(){return run('({sel:document.__sel,ptrKey:ptrKey,sm:smHeading,ha:headAnchor,ga:gameAnchor,'+
 'gh:gatedHeading,so:startedOver,jp:journeyPin,nt:navTarget,nk:navKind,tb:applyHeadingUp._tbSm})')}
/* saved-places entry: select unarmed, stale guidance state */
sb.myLoc=off(0,-548);sb.dispLoc=sb.myLoc;sel.value='';stale();
run('journeyPin={lat:'+P0.lat+',lng:'+P0.lng+'};openMapAt('+T.lat+','+T.lng+')');
let st=entryState();
ok('saved entry arms return target like return chip',sel.value==='p1'&&st.so===false,sel.value);
ok('saved entry fresh guidance state',st.ptrKey===''&&st.sm===null&&st.ha===null&&st.ga===null&&st.gh===null&&st.tb===null);
ok('saved entry navTarget set, stale journey cleared',st.nt.lat===T.lat&&st.jp===null&&st.nk==='place');
/* newest-place entry: journeyPin preset to same place, select unarmed */
sel.value='';stale();run('journeyPin={lat:'+T.lat+',lng:'+T.lng+'};openMapAt('+T.lat+','+T.lng+')');
st=entryState();
ok('newest entry arms return target, journey kept',sel.value==='p1'&&st.jp&&st.jp.lat===T.lat);
ok('newest entry fresh guidance state',st.ptrKey===''&&st.ha===null&&st.sm===null);
/* return entry: select already armed — identical final state */
sel.value='p1';stale();run('journeyPin=null;openMapAt('+T.lat+','+T.lng+')');
st=entryState();
ok('return entry identical arming (not broken)',sel.value==='p1'&&st.ptrKey===''&&st.ha===null&&st.nt.lat===T.lat);
/* signal entry untouched */
sel.value='p1';stale();run('openMapAt('+T.lat+','+T.lng+',\'w\')');
st=entryState();
ok('signal entry untouched (select/state preserved)',sel.value==='p1'&&st.ptrKey==='stale'&&st.ha===200&&st.nk==='w');
/* guidance after saved entry: sitting straight, deviated, return */
function guide(o){
 sel.value='';stale();run('journeyPin=null;openMapAt('+T.lat+','+T.lng+')');
 for(const k of Object.keys(ptr))if(k!=='style'&&k!=='children')delete ptr[k];
 line.className='mePtrLine';sb.mapObj.bearing=35;run('lastBearingApplied=35;ptrGreen=false;ptrSmooth=null');
 let e=0,n=-548;const samples=[],bearings=[],arrow=[];
 const steps=o.secs*10;
 for(let i=0;i<steps;i++){sb.__now+=100;const t=i/10;
  const hd=(typeof o.heading==='function'?o.heading(t):o.heading)*Math.PI/180;
  e+=(o.speed||0)*0.1*Math.sin(hd);n+=(o.speed||0)*0.1*Math.cos(hd);
  sb.myLoc=off(e,n);sb.dispLoc=off(e,n);
  const phone=typeof o.phone==='function'?o.phone(t):o.phone;
  run('dispWalking='+(o.speed?'true':'false'));
  run('window.__onGameAz('+(200+phone)+')');
  run('window.__onAz('+phone+')');sb.__az=run('azNative');
  run('applyHeadingUp()');run('updatePtr()');pump();
  samples.push(green());bearings.push(((sb.mapObj.bearing+540)%360)-180);
  const m=/rotate\(([-\d.]+)deg\)/.exec(ptr.style.transform||'');
  arrow.push(m?((+m[1]+540)%360)-180:0);}
 return{samples,bearings,arrow};}
const frac=(s,a,b)=>{const x=s.slice(a*10,b*10);return x.filter(Boolean).length/Math.max(1,x.length)};
let g=guide({heading:0,phone:0,secs:25,speed:0});
console.log('MEASURE sit straight b@20='+g.bearings[200].toFixed(1)+' a='+g.arrow[200].toFixed(1)+' green='+frac(g.samples,10,25).toFixed(2));
ok('after saved entry sitting straight: pin-up green',Math.abs(g.bearings[200])<=2&&Math.abs(g.arrow[200])<=2&&frac(g.samples,10,25)>=0.98);
g=guide({heading:0,speed:0,secs:35,phone:t=>t<10?0:(t<11?30*(t-10):(t<20?30:(t<21?30-30*(t-20):0)))});
console.log('MEASURE sit turn b@15='+g.bearings[150].toFixed(1)+' a='+g.arrow[150].toFixed(1)+' return b@30='+g.bearings[300].toFixed(1)+' green25-35='+frac(g.samples,25,35).toFixed(2));
ok('after entry sitting deviated: yellow, map phone-front, arrow counter',
  frac(g.samples,15,20)===0&&Math.abs(g.bearings[150]-30)<=4&&Math.abs(g.arrow[150]+30)<=4);
ok('after entry sitting return: pin-up green',Math.abs(g.bearings[300])<=2.5&&frac(g.samples,25,35)>=0.98);
g=guide({heading:0,speed:1.4,secs:45,phone:t=>21*Math.sin(t*Math.PI)});
const br=g.bearings.slice(200,450);
console.log('MEASURE walk straight green='+frac(g.samples,20,45).toFixed(2)+' bearingRange='+(Math.max(...br)-Math.min(...br)).toFixed(1));
ok('after entry walking straight swing: green stable, map pin-up',
  frac(g.samples,20,45)>=0.9&&(Math.max(...br)-Math.min(...br))<=3);
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
