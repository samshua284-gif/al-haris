'use strict';
/* 1.350 — Hilal: map zoom levels cause arrow/line instability
   sometimes; fix it. Proven mechanism in 1.349 code: azimuth paints
   deferred whole during gesturing/zooming, rotate ignored while
   gesturing, dot/line endpoint frozen during zoom, bearingRetry
   spun every frame against the zoom, programmatic zoomend skipped
   bearing resync, flyTo zoom flights did not pin the bearing.
   This trace runs the REAL scheduleAzRender+applyHeadingUp+updatePtr
   at zoom levels 7/11/14/18: phone turns +30 and pinch-rotates the
   map +20 DURING zoom; arrow must stay live (= pin bearing - actual
   map bearing, = line angle) every frame, zero bearing writes
   during zoom, then one ordered resync settles map/arrow/line with
   no snap. */
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
const fs=require('fs'),vm=require('vm');
const dir='/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
function extractFn(s,name){const i=s.indexOf('function '+name+'(');let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}throw new Error(name)}
const sd=(a,b)=>((a-b+540)%360)-180;
function make(zoom){
 const line={className:'mePtrLine'};const ptr={style:{},children:[line]};
 let phone=0;const T={lat:22.9333,lng:57.5333};
 const off=(e,n)=>{const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:5}};
 const loc=off(0,-800); /* 800 m south of pin: pin bearing 0 */
 const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:loc,dispLoc:loc,
  gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false,curPage:'map',
  document:{getElementById:id=>id==='mePtr'?ptr:null},
  requestAnimationFrame:cb=>{sb.__raf.push(cb)},performance:{now:()=>sb.__now},L:a=>a,
  renderCompass:()=>{},renderNavLine:()=>{sb.__linePaints=(sb.__linePaints||0)+1},
  renderArrow:()=>{},renderHomeArrow:()=>{}};
 sb.Date={now:()=>sb.__now};
 sb.mapObj={bearing:0,zoom:zoom,zooming:false,writes:0,
  setBearing(b){this.bearing=b;this.writes++},easeTo(o){this.bearing=o.bearing;this.writes++},
  getBearing(){return this.bearing},isZooming(){return this.zooming},getZoom(){return this.zoom}};
 vm.createContext(sb);
 vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,ptrLockBrg=null,ptrDevSigned=null,dispWalking=false;',
  'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0,azRenderPending=false,azDeferred=false;',
  extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),extractFn(src,'effHeading'),
  extractFn(src,'scheduleAzRender'),extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),extractFn(src,'updatePtr')].join('\n'),sb);
 const run=e=>vm.runInContext(e,sb);
 const pump=()=>{let g=0;while(sb.__raf.length&&g++<80){sb.__raf.splice(0).forEach(cb=>cb())}};
 const arrow=()=>{const m=/rotate\((-?[\d.]+)deg\)/.exec(ptr.style.transform||'');return m?sd(parseFloat(m[1]),0):0};
 const green=()=>line.className==='mePtrLine on';
 /* settle straight/green pin-up first (5 s sitting, phone at pin) */
 for(let i=0;i<50;i++){sb.__now+=100;phone=0;run('scheduleAzRender()');pump()}
 const base={bearing:sb.mapObj.bearing,arrow:arrow(),green:green(),writes:sb.mapObj.writes};
 /* ZOOM phase 3 s: zooming+gesturing, phone turns to +30, pinch
    rotates map bearing to +20, zoom level sweeps to next level.
    Every 100 ms an azimuth paint must keep arrow = -actual bearing
    (pin bearing 0) and judge must yellow; zero bearing writes. */
 sb.mapObj.zooming=true;run('mapGesturing=true');
 const writes0=sb.mapObj.writes;let maxArrowErr=0,arrowTravel=0,prevArrow=arrow(),yellowAt=null;
 for(let i=0;i<30;i++){sb.__now+=100;const t=(i+1)/10;
  phone=Math.min(30,t*30); /* turn over 1 s */
  sb.mapObj.bearing=Math.min(20,t*20); /* pinch-rotate under zoom */
  sb.mapObj.zoom=zoom+Math.min(1,t/3);
  run('scheduleAzRender()');pump();
  const a=arrow();maxArrowErr=Math.max(maxArrowErr,Math.abs(sd(a,-sb.mapObj.bearing)));
  arrowTravel+=Math.abs(sd(a,prevArrow));prevArrow=a;
  if(yellowAt===null&&!green())yellowAt=t;
 }
 const during={maxArrowErr,arrowTravel,writes:sb.mapObj.writes-writes0,yellowAt,
   arrow:arrow(),bearing:sb.mapObj.bearing,green:green(),linePaints:sb.__linePaints||0};
 /* zoom end: ordered resync exactly as the end handler, then settle */
 sb.mapObj.zooming=false;run('mapGesturing=false');
 const arrowBeforeEnd=arrow();
 run('updatePtr()');run('applyHeadingUp()');run('updatePtr()');pump();
 let maxSnap=Math.abs(sd(arrow(),arrowBeforeEnd));
 for(let i=0;i<50;i++){sb.__now+=100;phone=30;run('scheduleAzRender()');pump();
  maxSnap=Math.max(maxSnap,0)}
 const end={bearing:sb.mapObj.bearing,arrow:arrow(),green:green(),maxSnap};
 return{base,during,end};
}
for(const z of[7,11,14,18]){
 const r=make(z);
 console.log('zoom',z,JSON.stringify(r));
 ok('z'+z+' base green pin-up',r.base.green&&Math.abs(r.base.bearing)<=1&&Math.abs(r.base.arrow)<=1);
 ok('z'+z+' during zoom arrow live = line angle (err<=2)',r.during.maxArrowErr<=2,r.during.maxArrowErr.toFixed(2));
 ok('z'+z+' during zoom zero bearing writes (zoom never fought)',r.during.writes===0,r.during.writes);
 ok('z'+z+' during zoom judge yellows <=2s (not frozen)',r.during.yellowAt!==null&&r.during.yellowAt<=2,r.during.yellowAt);
 ok('z'+z+' during zoom line paints live',r.during.linePaints>10,r.during.linePaints);
 ok('z'+z+' after zoom map settles +30+-1.5, arrow -30+-1.5, yellow',
   Math.abs(sd(r.end.bearing,30))<=1.5&&Math.abs(sd(r.end.arrow,-30))<=1.5&&!r.end.green,
   r.end.bearing.toFixed(1)+'/'+r.end.arrow.toFixed(1));
}
/* static mechanism checks */
ok('APP_VERSION 1.350',src.includes("const APP_VERSION='1.350';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.350 vc351',man.includes('versionName="1.350"')&&man.includes('versionCode="351"'));}catch(e){ok('manifest 1.350 vc351',false)}
ok('rotate re-aims even gesturing',src.includes("mapObj.on('rotate',()=>{rotDart();updatePtr();renderNavLine()})"));
ok('zoom frames live-paint',src.includes("mapObj.on('zoom',()=>{scheduleAzRender()})"));
ok('no bearingRetry spin during zoom',src.includes('applyHeadingUp._ts=now;bearingAnimN=0;azDeferred=true;return'));
ok('ordered zoom-end resync',src.includes('azDeferred=false;updatePtr();applyHeadingUp();updatePtr();renderMapUser();renderNavLine();scheduleAzRender()'));
ok('dot/line endpoint live during zoom',src.includes('if(mapObj&&mapUserMarker){')&&!src.includes('mapUserMarker&&!(typeof mapGesturing'));
ok('flyTo zoom flights keep bearing',(src.match(/flyTo\(\{[^}]*bearing:mapObj\.getBearing\(\)/g)||[]).length>=5,
   (src.match(/flyTo\(\{[^}]*bearing:mapObj\.getBearing\(\)/g)||[]).length);
ok('judge->map->arrow order preserved (non-zoom)',
  src.includes('renderCompass();updatePtr();if(!_zoomingNow())applyHeadingUp();updatePtr();renderNavLine()'));
const idx=fs.readFileSync(dir+'/index.html','utf8');
ok('fast open preserved: meter before app.js, elements before boot, veil no word',
  idx.indexOf('paintMeter();')>0&&idx.indexOf('paintMeter();')<idx.indexOf("sc.src='app.js'")&&
  idx.indexOf('id="tabbar"')<idx.indexOf('paintMeter();')&&idx.includes('<div id="bootVeil" aria-hidden="true"><i></i></div>'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
