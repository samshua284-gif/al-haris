'use strict';
/* 1.320 — Hilal's report: after downloading a pack for a saved place
   through copying its coordinate, arrow + dashed line direction seem
   inaccurate in ALL positions; the last direction edit (1.311) was
   very good and must not break. Cause: the 1.309/1.310 entry reset
   left the pointer element's witnesses (smoothed phone front, travel
   trail, deviation/corridor vectors), the GPS course, and a possibly
   capped gated azimuth alive through entry and the whole download.
   Fix: one COMPLETE freshGuidanceState shared by every entry and
   every finished pack download, a native requestAzimuth re-push, and
   arming the saved place whose copied coordinate centred the pack. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.320',src.includes("const APP_VERSION='1.320';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.320 vc321',man.includes('versionName="1.320"')&&man.includes('versionCode="321"'));}catch(e){ok('manifest 1.320 vc321',false)}
try{const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
  ok('native requestAzimuth re-push',java.includes('public void requestAzimuth()')&&java.includes('lastAz = -1f'));}catch(e){ok('native requestAzimuth re-push',false)}
ok('freshGuidanceState exists',src.includes('function freshGuidanceState()'));
ok('armPlaceAfterPack exists',src.includes('function armPlaceAfterPack(job)'));
ok('pack done arms/freshens',src.includes('armPlaceAfterPack(doneJob)'));
if(!src.includes('function freshGuidanceState()')){console.log(pass+'/'+(pass+fail));process.exit(1)}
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
const T={lat:22.9333004,lng:57.5333004}; /* saved place, full precision */
const P0={name:'old',lat:22.9200,lng:57.5200};
const sel={value:'p0',options:[{value:'p0'},{value:'p1'},{value:'w'}]};
let azReq=0,lineData=null;
const sb={console,__now:1000000,__raf:[],navTarget:null,myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>sb.__az,__az:0,
 navTargetHidden:()=>false,curPage:'map',
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 requestAnimationFrame:cb=>{sb.__raf.push(cb)},L:a=>a,
 GN:{requestAzimuth:()=>{azReq++}},
 state:{places:[P0,{name:'saved',lat:T.lat,lng:T.lng}],whispers:[{lat:T.lat,lng:T.lng}]},
 $:id=>id==='arrowTarget'?sel:null,
 focusPlaceAt:()=>{},hideAllPlacePins:()=>{},locCadence:()=>{},
 openMap:()=>{},updateNav:()=>{},renderCompass:()=>{},healMapSoon:()=>{},
 renderArrow:()=>{},renderHomeArrow:()=>{},scheduleAzRender:()=>{},
 setTimeout:()=>0,clearTimeout:()=>{},setInterval:()=>0,clearInterval:()=>{}};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
 flyTo(){},getBearing(){return this.bearing},isZooming:()=>false,getZoom:()=>14,
 cameraForBounds:()=>null,getBounds:()=>({contains:()=>true}),once:()=>{},
 _src:null,getSource(){return this._src},
 addSource(id,o){this._src={setData:d=>{lineData=d}}},addLayer(){},
 setPaintProperty(){}};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,dispWalking=false,ptrLockBrg=null,ptrDevSigned=null;',
 'let azNative=null,azNativeTs=0;let window={};let navKind="place",journeyPin=null,startedOver=false;',
 'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0,navLine=null;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'effHeading'),
 src.slice(src.indexOf('/*1307 gate start*/'),src.indexOf('/*1307 gate end*/')),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),
 extractFn(src,'freshGuidanceState'),extractFn(src,'armPlaceAfterPack'),
 extractFn(src,'updatePtr'),extractFn(src,'openMapAt'),
 extractFn(src,'ensureNavLine'),extractFn(src,'navLinePaint'),extractFn(src,'renderNavLine')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<80){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
const green=()=>line.className==='mePtrLine on';
/* Complete stale state as left by a previous session + pack download:
   smoothed front 140 deg off, old trail, corridor, course, capped gate. */
function stale(){run('ptrKey="stale";ptrGreen=true;ptrDevSigned=33;ptrLockBrg=99;ptrSmooth=77;'+
 'smHeading=140;calmBeyondDir=1;bearingAnimN=99;gpsCourse=140;gpsCourseTs='+sb.__now+';courseFix={lat:22.9,lng:57.5};'+
 'headAnchor=200;gameAnchor=10;gatedHeading=205;azNative=205;headStableVal=200;gameStableVal=10;'+
 'applyHeadingUp._tbSm=123;applyHeadingUp._tbKey="x";applyHeadingUp._ts=999;startedOver=true');
 ptr._smPh=140;ptr._smPhTs=sb.__now;ptr._trail=[{lat:22.92,lng:57.52,ts:sb.__now-4000},{lat:22.921,lng:57.521,ts:sb.__now}];
 ptr._devVec={x:0.6,y:0.8,ts:sb.__now};ptr._mapVec={x:0.6,y:0.8,ts:sb.__now};
 ptr._corr={lat:22.92,lng:57.52,brg:99};ptr._fyHold=1;ptr._fyDev=30;}
function freshCheck(tag){
 const st=run('({ptrKey:ptrKey,pg:ptrGreen,pd:ptrDevSigned,sm:smHeading,ha:headAnchor,gh:gatedHeading,gc:gpsCourse,cf:courseFix})');
 ok(tag+': complete fresh state',st.ptrKey===''&&st.pg===false&&st.pd===null&&st.sm===null&&
   st.ha===null&&st.gh===null&&st.gc===null&&st.cf===null&&
   ptr._smPh===null&&ptr._trail.length===0&&ptr._devVec===null&&ptr._corr===null&&ptr._fyHold===0,
   JSON.stringify(st));}
/* ALL positions: saved, return, newest pin, signal — each freshens. */
sb.myLoc=off(0,-548);sb.dispLoc=sb.myLoc;
for(const [tag,pre,call] of [
  ['saved entry','selReset()','openMapAt('+T.lat+','+T.lng+')'],
  ['return entry','', 'openMapAt('+T.lat+','+T.lng+')'],
  ['newest entry','journeyPin={lat:'+T.lat+',lng:'+T.lng+'}','openMapAt('+T.lat+','+T.lng+')'],
  ['signal entry','','openMapAt('+T.lat+','+T.lng+',\'w\')']]){
  sb.selReset=()=>{sel.value=''};
  stale();const before=azReq;
  if(pre)run(pre);
  run(call);
  freshCheck(tag);
  ok(tag+': fresh azimuth requested',azReq===before+1);
}
/* Capped gated azimuth sitting still: fresh raw pair re-anchors true. */
stale();run('openMapAt('+T.lat+','+T.lng+')');
run('window.__onGameAz(200)');run('window.__onAz(0)');
ok('stale capped azimuth replaced by fresh raw pair',run('azNative')===0,run('azNative'));
/* Guidance after copied-coordinate pack: sitting straight at the pin
   is pin-up green from the first seconds, stale witnesses gone. */
function guide(o){
 stale();sel.value='p0';run('journeyPin=null;navTarget={lat:'+P0.lat+',lng:'+P0.lng+'}');
 /* pack downloaded around the copied coordinate (6 dp) arms the place */
 const copied={kind:'pack',lat:+T.lat.toFixed(6),lng:+T.lng.toFixed(6),radius:25};
 const armed=run('armPlaceAfterPack('+JSON.stringify(copied)+')');
 if(o.checkArm){ok('copied-coordinate pack arms saved place',armed===true&&sel.value==='p1'&&
   run('navTarget.lat')===T.lat&&run('navKind')==='place');freshCheck('after pack arm');}
 sb.mapObj.bearing=35;run('lastBearingApplied=35');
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
let g=guide({heading:0,phone:0,secs:15,speed:0,checkArm:true});
console.log('MEASURE sit straight b@5='+g.bearings[50].toFixed(1)+' a='+g.arrow[50].toFixed(1)+' green2-15='+frac(g.samples,2,15).toFixed(2));
ok('after copied pack sitting straight: pin-up green, arrow up',
  Math.abs(g.bearings[50])<=2&&Math.abs(g.arrow[50])<=2&&frac(g.samples,2,15)>=0.98);
/* Dashed line endpoints exact: displayed position -> saved place. */
run('renderNavLine()');
const coords=lineData&&lineData.geometry.coordinates;
ok('dashed line dispLoc -> saved place exact',!!coords&&coords.length===2&&
  Math.abs(coords[0][0]-sb.dispLoc.lng)<1e-9&&Math.abs(coords[0][1]-sb.dispLoc.lat)<1e-9&&
  coords[1][0]===T.lng&&coords[1][1]===T.lat,JSON.stringify(coords));
/* Non-matching pack never re-arms. */
run('navTarget={lat:'+P0.lat+',lng:'+P0.lng+'}');sel.value='p0';
ok('far pack does not arm saved place',
  run('armPlaceAfterPack({kind:"pack",lat:23.5,lng:58.5,radius:25})')===false&&
  run('navTarget.lat')===P0.lat&&sel.value==='p0');
/* 1.311 settlement unbroken: deviated sitting yellow/phone-front,
   walking straight swing green stable pin-up. */
g=guide({heading:0,speed:0,secs:35,phone:t=>t<10?0:(t<11?30*(t-10):(t<20?30:(t<21?30-30*(t-20):0)))});
console.log('MEASURE sit turn b@15='+g.bearings[150].toFixed(1)+' a='+g.arrow[150].toFixed(1)+' return b@30='+g.bearings[300].toFixed(1)+' green25-35='+frac(g.samples,25,35).toFixed(2));
ok('deviated sitting: yellow, map phone-front, arrow counter',
  frac(g.samples,15,20)===0&&Math.abs(g.bearings[150]-30)<=4&&Math.abs(g.arrow[150]+30)<=4);
ok('return sitting: pin-up green',Math.abs(g.bearings[300])<=2.5&&frac(g.samples,25,35)>=0.98);
g=guide({heading:0,speed:1.4,secs:45,phone:t=>21*Math.sin(t*Math.PI)});
const br=g.bearings.slice(200,450);
console.log('MEASURE walk straight green='+frac(g.samples,20,45).toFixed(2)+' bearingRange='+(Math.max(...br)-Math.min(...br)).toFixed(1));
ok('walking straight swing: green stable, map pin-up (1.311 kept)',
  frac(g.samples,20,45)>=0.9&&(Math.max(...br)-Math.min(...br))<=3);
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
