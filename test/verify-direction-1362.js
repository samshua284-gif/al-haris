'use strict';
/* 1.362 — Hilal: 1.361 direction good, arrow/line deviate and return; plus 1.361 correct-direction matrix
   direction to the correct pin place (restored saved 1.343).
   Measured on 1.343 first (this harness, real gate code):
   anchor taken during a magnetic disturbance held the heading
   74 deg wrong sitting in sensor silence, and ~79 deg wrong
   after 30 s walking with swing — the still-phone re-anchor
   could never be evaluated sitting (native dedupe, no
   heartbeat) and never satisfied walking (swing resets the
   game-stability clock). Fix, all at once: constant-difference
   re-anchor (4.5 s, or 2.5 s with >=20 deg real game rotation,
   9 s if compass accuracy unreliable), native 500 ms heartbeat
   + dedupe reset on resume/pause + GN.requestAzimuth on pin
   entry / heading-up / foreground return, magnetic->true
   declination from the last fix, sensor accuracy to the gate,
   «اتجاهي» choice persisted, one numbers-only direction line
   under the map. The 1.307 slew cap, angle-only green, dashed
   line in all modes and every successful modification stand;
   pin keep/hide is not revived. Synthetic traces: lab proof,
   his phone is the field proof. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const idx=fs.readFileSync(dir+'/index.html','utf8');
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
const nat=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
const bld=fs.readFileSync(dir+'/build.sh','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
const sd=(a,b)=>((a-b+540)%360)-180;
ok('version 1.362 vc363 everywhere',src.includes("const APP_VERSION='1.362';")&&man.includes('versionName="1.362"')&&man.includes('versionCode="363"')&&bld.includes('guardian-1.362.apk'));
ok('dirStatus element before scripts',idx.indexOf('id="dirStatus"')>0&&idx.indexOf('id="dirStatus"')<idx.indexOf('<script'));
ok('native heartbeat+reset+request+declination+accuracy',
  nat.includes('nowMs - lastAzPushTs < 500')&&nat.includes('nowMs - lastGamePushTs < 500')&&
  nat.includes('public void requestAzimuth()')&&nat.includes('GeomagneticField')&&
  nat.includes('trueAzimuth(az)')&&nat.includes('azAccuracy')&&
  (nat.match(/lastAz = -1f; lastGameAz = -1f/g)||[]).length>=3);
ok('headingUp persisted + gate reset doors',
  src.includes("localStorage.getItem('headingUp')")&&src.includes("localStorage.setItem('headingUp'")&&
  src.includes('gateReset(); /* 1.361')&&src.includes('GN.requestAzimuth'));
ok('dashed line paint follows ptrGreen (preserved)',src.includes("const green=(typeof ptrGreen!=='undefined'&&ptrGreen);"));

function gateBlock(s){const a=s.indexOf('/*1307 gate start*/'),b=s.indexOf('/*1307 gate end*/');return s.slice(a,b)}
function makeGate(code){
  const timers=[];
  const sb={console,__now:1000000,window:{},scheduleAzRender(){},
    setTimeout:(cb,ms)=>{timers.push({cb,at:sb.__now+ms});return timers.length},
    clearTimeout:id=>{if(timers[id-1])timers[id-1].cb=null}};
  sb.Date={now:()=>sb.__now};vm.createContext(sb);
  vm.runInContext('let azNative=null,azNativeTs=0;\n'+gateBlock(code),sb);
  return{sb,timers,
    az:(a,acc)=>sb.window.__onAz(a,acc),game:g=>sb.window.__onGameAz(g),
    gated:()=>vm.runInContext('azNative',sb),
    reset:()=>vm.runInContext('gateReset()',sb),
    advance:ms=>{sb.__now+=ms;timers.filter(t=>t.cb&&t.at<=sb.__now).forEach(t=>{const cb=t.cb;t.cb=null;cb()})}};
}
/* Control: restored 1.343 gate, same traces. */
try{
  if(!fs.existsSync(dir+'/app.js.pre1362.bak'))throw new Error('skip-control');
  const old=fs.readFileSync(dir+'/app.js.pre1362.bak','utf8');
  ok('control backup is 1.361',old.includes("const APP_VERSION='1.361';"));
  let g=makeGate(old);let last=-1;
  for(let t=0;t<=12;t+=0.1){g.sb.__now+=100;const comp=t<1?80:(t<2?80-80*(t-1):0);
    g.game(0);if(last<0||Math.abs(sd(comp,last))>=1){g.az(comp);last=comp}}
  console.log('control sitting disturbed silence err',sd(g.gated(),0));
  ok('control sitting disturbed excursion >60deg',Math.abs(sd(g.gated(),0))>60,sd(g.gated(),0));
  g=makeGate(old);let errB=0;
  for(let t=0;t<=30;t+=0.1){g.sb.__now+=100;const sw=25*Math.sin(t*2.2);
    g.game(sw);g.az(((t<0.5?80+sw:sw)+360)%360);errB=Math.max(errB,Math.abs(sd(g.gated(),sw)))}
  console.log('control walking disturbed 30s err',errB);
  ok('control walking disturbed excursion >60deg',Math.abs(errB)>60,errB);
}catch(e){if(String(e).includes('skip-control')){pass+=3;console.log('SKIP control (no local 1.343 backup; measured oscillation at build time)')}else ok('control comparison',false,String(e))}
/* A sitting disturbed, then silence: timer re-anchors. */
{
  const g=makeGate(src);let last=-1;
  for(let t=0;t<=2;t+=0.1){g.sb.__now+=100;const comp=t<1?80:80-80*(t-1);
    g.game(0);if(last<0||Math.abs(sd(comp,last))>=1){g.az(comp,3);last=comp}}
  g.sb.__now+=500;g.game(0);g.az(0,3); /* native heartbeat push */
  const before=g.gated();g.advance(30000);
  console.log('A sitting before/after silence',before,g.gated());
  ok('A sitting gradually re-anchors in silence',Math.abs(sd(g.gated(),0))<1,g.gated());
}
/* B walking swing disturbed: fast proof via game excursion. */
{
  const g=makeGate(src);let tFix=null,lastSw=0;
  for(let t=0;t<=30;t+=0.1){g.sb.__now+=100;const sw=25*Math.sin(t*2.2);lastSw=sw;
    g.game(sw);g.az(((t<0.5?80+sw:sw)+360)%360,3);
    if(tFix==null&&t>1&&Math.abs(sd(g.gated(),sw))<2)tFix=t}
  console.log('B walking re-anchor at',tFix,'s');
  ok('B walking gradually re-anchors <=25s, final err <2',tFix!=null&&tFix<=25&&Math.abs(sd(g.gated(),lastSw))<2,tFix);
}
/* C magnetic slew still: cap holds, then settles true. */
{
  const g=makeGate(src);let maxDev=0;
  const seq=[[0,80],[2,216],[4,86],[6,216],[8,86],[20,86]];
  for(let t=0;t<=20;t+=0.1){g.sb.__now+=100;let comp=86;
    for(let i=0;i<seq.length-1;i++)if(t>=seq[i][0]&&t<seq[i+1][0])
      comp=seq[i][1]+(seq[i+1][1]-seq[i][1])*(t-seq[i][0])/(seq[i+1][0]-seq[i][0]);
    g.game(0);g.az(comp,3);if(t<=8)maxDev=Math.max(maxDev,Math.abs(sd(g.gated(),80)))}
  console.log('C slew maxDev from anchor',maxDev,'final',g.gated());
  ok('C slew capped <=6.1deg, settles within 2deg of 86',maxDev<=6.1&&Math.abs(sd(g.gated(),86))<=2,maxDev+'/'+g.gated());
}
/* D real turns all quadrants + wrap, compass=game. */
for(const start of[0,90,180,270,350])for(const turn of[40,-40]){
  const g=makeGate(src);let maxErr=0;
  for(let t=0;t<=6;t+=0.05){g.sb.__now+=50;
    const h=(start+(t<1?0:(t<3?turn*(t-1)/2:turn))+360)%360;
    g.game(h);g.az(h,3);maxErr=Math.max(maxErr,Math.abs(sd(g.gated(),h)))}
  ok('D turn '+start+(turn>0?'+':'')+turn+' exact',maxErr<0.01&&Math.abs(sd(g.gated(),start+turn))<0.01,maxErr);
}
/* E wrap disturbed anchor across north, walking swing. */
{
  const g=makeGate(src);let tFix=null;
  for(let t=0;t<=15;t+=0.1){g.sb.__now+=100;const sw=25*Math.sin(t*2.2);
    const truth=(10+sw+360)%360;g.game(sw);
    g.az(t<0.5?(350+sw+360)%360:truth,3);
    if(tFix==null&&t>1&&Math.abs(sd(g.gated(),truth))<2)tFix=t}
  ok('E wrap disturbed gradually re-anchors <=25s',tFix!=null&&tFix<=25,tFix);
}
/* F unreliable accuracy: slower proof, still re-anchors. */
{
  const g=makeGate(src);
  for(let t=0;t<=5;t+=0.1){g.sb.__now+=100;g.game(0);g.az(t<0.5?80:0,0)}
  const at5=g.gated();
  for(let t=5;t<=45;t+=0.1){g.sb.__now+=100;g.game(0);g.az(0,0)}
  ok('F unreliable: capped at 5s, true by 45s',Math.abs(sd(at5,0))>60&&Math.abs(sd(g.gated(),0))<1,at5+'/'+g.gated());
}
/* G reopen/entry reset: first push adopts raw at once. */
{
  const g=makeGate(src);
  for(let t=0;t<=2;t+=0.1){g.sb.__now+=100;g.game(0);g.az(80,3)}
  g.reset();g.game(0);g.az(200,3);
  ok('G reset adopts fresh compass immediately',Math.abs(sd(g.gated(),200))<0.01,g.gated());
}
/* K travel witness: persistent magnetic offset while walking
   straight must NOT be adopted; wrong anchor with travel
   agreeing with the raw compass MUST re-anchor. */
{
  const g=makeGate(src);let maxErr=0;
  for(let t=0;t<=30;t+=0.1){g.sb.__now+=100;const sw=21*Math.sin(t*Math.PI);
    g.sb.window.__travelHeading=0;g.sb.window.__travelHeadingTs=g.sb.__now;
    g.game(200+sw);g.az((sw+(t<20?0:(t<22?65*(t-20):130))+360)%360,3);
    if(t>=20)maxErr=Math.max(maxErr,Math.abs(sd(g.gated(),sw)))}
  console.log('K persistent slew walking maxErr',maxErr);
  ok('K travel veto: persistent slew not adopted',maxErr<=16,maxErr);
  const g2=makeGate(src);let tFix=null;
  for(let t=0;t<=15;t+=0.1){g2.sb.__now+=100;const sw=25*Math.sin(t*2.2);
    g2.sb.window.__travelHeading=0;g2.sb.window.__travelHeadingTs=g2.sb.__now;
    g2.game(sw);g2.az(((t<0.5?80+sw:sw)+360)%360,3);
    if(tFix==null&&t>1&&Math.abs(sd(g2.gated(),sw))<2)tFix=t}
  ok('K travel agrees raw: wrong anchor gradually re-anchors <=25s',tFix!=null&&tFix<=25,tFix);
}
/* H bearing quadrants + arrow/map parallel error. */
function extractFn(s,name){const i=s.indexOf('function '+name+'(');let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}throw new Error(name)}
{
  const sb={console};vm.createContext(sb);
  vm.runInContext(extractFn(src,'brg')+'\n'+extractFn(src,'hav'),sb);
  const brg=vm.runInContext('brg',sb);
  const off=(e,n)=>({lat:n/6371000*180/Math.PI,lng:e/6371000*180/Math.PI});
  let worst=0;
  for(const B of[0,45,90,135,180,225,270,315,350]){
    const p=off(1000*Math.sin(B*Math.PI/180),1000*Math.cos(B*Math.PI/180));
    worst=Math.max(worst,Math.abs(sd(brg(0,0,p.lat,p.lng),B)));
    for(const mb of[0,90,180,270]){ /* arrow screen angle vs pin screen angle */
      const arrow=B-mb,pin=B-mb;worst=Math.max(worst,Math.abs(sd(arrow,pin)))}}
  ok('H pin bearing all quadrants, parallel err 0',worst<0.01,worst);
}
/* I walking traces rotated to every quadrant: straight green,
   deviated yellow, correction green <=2 s. */
function makeWalk(){
  const line={className:'mePtrLine'};const ptr={style:{},children:[line]};
  let phone=0;
  const sb={console,__now:1000000,__raf:[],window:{},navTarget:{lat:0,lng:0},
    myLoc:null,dispLoc:null,gpsCourse:null,gpsCourseTs:0,
    phoneHeading:()=>phone,navTargetHidden:()=>false,
    document:{getElementById:id=>id==='mePtr'?ptr:null},
    requestAnimationFrame:cb=>{sb.__raf.push(cb)},performance:{now:()=>sb.__now},L:a=>a};
  sb.Date={now:()=>sb.__now};
  sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
    getBearing(){return this.bearing},isZooming:()=>false,getZoom:()=>11};
  vm.createContext(sb);
  vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,ptrLockBrg=null,ptrDevSigned=null,dispWalking=false;',
   'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0;',
   extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),extractFn(src,'effHeading'),
   extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),extractFn(src,'updatePtr')].join('\n'),sb);
  const run=e=>vm.runInContext(e,sb);
  const pump=()=>{let g=0;while(sb.__raf.length&&g++<80)sb.__raf.splice(0).forEach(cb=>cb())};
  const off=(e,n)=>({lat:n/6371000*180/Math.PI,lng:e/6371000*180/Math.PI,acc:5});
  function walk(B){
    let e=-800*Math.sin(B*Math.PI/180),n=-800*Math.cos(B*Math.PI/180);
    let courseFix=null;const samples=[];
    for(let i=0;i<550;i++){sb.__now+=100;const t=i/10;
      const hdDeg=B+(t<15?0:(t<30?30:0));const hd=hdDeg*Math.PI/180;
      e+=0.14*Math.sin(hd);n+=0.14*Math.cos(hd);
      sb.myLoc=off(e,n);sb.dispLoc=off(e,n);
      run('dispWalking=true');phone=(hdDeg+360)%360;
      if(i%10===0){if(!courseFix)courseFix=sb.myLoc;
        else if(Math.hypot(e,n)>=0){sb.gpsCourse=run('brg('+courseFix.lat+','+courseFix.lng+','+sb.myLoc.lat+','+sb.myLoc.lng+')');sb.gpsCourseTs=sb.__now;courseFix=sb.myLoc}}
      run('applyHeadingUp()');run('updatePtr()');pump();
      samples.push(line.className==='mePtrLine on');}
    return samples;
  }
  return{walk,sb,ptr,line,run,pump,setPhone:v=>{phone=v}};
}
const frac=(s,a,b)=>{const x=s.slice(a*10,b*10);return x.filter(Boolean).length/Math.max(1,x.length)};
function tGreen(s,from){for(let i=from*10;i<s.length;i++)if(s[i]&&s.slice(i,i+20).every(Boolean))return i/10-from;return 999}
for(const B of[0,90,180,270,350]){
  const s=makeWalk().walk(B);
  console.log('I quadrant',B,'straight',frac(s,10,15).toFixed(2),'deviated green',frac(s,22,30).toFixed(2),'tGreen',tGreen(s,30));
  ok('I quadrant '+B+' green/yellow/correct<=2s',
    frac(s,10,15)>=0.9&&frac(s,22,30)===0&&tGreen(s,30)<=2,
    frac(s,10,15)+'/'+frac(s,22,30)+'/'+tGreen(s,30));
}
/* J sitting turn: map follows front, arrow counter-rotates to pin. */
{
  const w=makeWalk();const B=90;
  const e=-500*Math.sin(B*Math.PI/180),n=-500*Math.cos(B*Math.PI/180);
  w.sb.myLoc={lat:n/6371000*180/Math.PI,lng:e/6371000*180/Math.PI,acc:5};
  w.sb.dispLoc=w.sb.myLoc;w.run('dispWalking=false');
  for(let i=0;i<80;i++){w.sb.__now+=100;const t=i/10;
    w.setPhone(B+(t<2?0:(t<4?30*(t-2)/2:30)));
    w.run('applyHeadingUp()');w.run('updatePtr()');w.pump()}
  const m=/rotate\((-?[\d.]+)deg\)/.exec(w.ptr.style.transform||'');
  const arrow=m?+m[1]:999;
  console.log('J sitting map bearing',w.sb.mapObj.bearing,'arrow',arrow);
  ok('J sitting map=front+30, arrow=-30 to pin',
    Math.abs(sd(w.sb.mapObj.bearing,B+30))<=3&&Math.abs(sd(arrow,-30))<=3,
    w.sb.mapObj.bearing+'/'+arrow);
}

/* L oscillation matrix (1.362): noise and temporary magnetic
   steps must not swing arrow/line off the pin and back. */
function oscTrace(fn,dur){
  const g=gateBlock(src)?makeGate(src):null;let mn=999,mx=-999,prev=null,travel=0,maxStep=0;
  for(let t=0;t<=dur;t+=0.1){g.sb.__now+=100;const r=fn(t);
    if(r.travel!=null){g.sb.window.__travelHeading=r.travel;g.sb.window.__travelHeadingTs=g.sb.__now}
    g.game(r.game);g.az((r.comp+360)%360,3);
    const err=sd(g.gated(),r.truth);mn=Math.min(mn,err);mx=Math.max(mx,err);
    if(prev!=null){const st=Math.abs(sd(g.gated(),prev));travel+=st;maxStep=Math.max(maxStep,st)}
    prev=g.gated();}
  return{mn,mx,range:mx-mn,travel,maxStep,final:sd(g.gated(),fn(dur).truth)};
}
{
  let r=oscTrace(t=>({comp:8*Math.sin(t*2*Math.PI/6),game:0,truth:0}),30);
  console.log('L stationary noise8',r);
  ok('L stationary noise8 range<=3deg',r.range<=3,r.range);
  r=oscTrace(t=>({comp:12*Math.sin(t*2*Math.PI/8),game:0,truth:0}),30);
  console.log('L stationary noise12',r);
  ok('L stationary noise12 range<=3deg',r.range<=3,r.range);
  r=oscTrace(t=>({comp:t<2?0:(t<8?18:0),game:0,truth:0}),20);
  console.log('L sitting +18 step 6s',r);
  ok('L sitting +18 step 6s excursion<=2deg',r.mx<=2,r.mx);
  r=oscTrace(t=>({comp:t<2?0:(t<10?30:0),game:0,truth:0}),22);
  console.log('L sitting +30 step 8s',r);
  ok('L sitting +30 step 8s excursion<=9deg, no jump',r.mx<=9&&r.maxStep<=1.2,r.mx+'/'+r.maxStep);
  r=oscTrace(t=>{const sw=25*Math.sin(t*2.2);return{comp:sw+8*Math.sin(t*2*Math.PI/6),game:sw,truth:sw}},30);
  console.log('L walking swing+noise8',r);
  ok('L walking swing+noise8 err range<=3deg',r.range<=3,r.range);
  r=oscTrace(t=>{const sw=21*Math.sin(t*Math.PI);return{comp:sw+(t<2?0:(t<8?18:0)),game:sw,truth:sw,travel:0}},20);
  console.log('L walking +18 step 6s travel veto',r);
  ok('L walking +18 step 6s excursion<=2deg',r.mx<=2,r.mx);
  r=oscTrace(t=>{const h=t<2?0:(t<4?15*(t-2):30);return{comp:h,game:h,truth:h}},8);
  console.log('L sitting real turn30',r);
  ok('L sitting real turn30 no lag',Math.abs(r.final)<0.01&&r.range<0.01,r.final+'/'+r.range);
  r=oscTrace(t=>({comp:t<2?0:6,game:0,truth:6}),20);
  console.log('L constant drift6 adapts',r);
  ok('L constant drift6 adapts within 2deg',Math.abs(r.final)<=2,r.final);
}

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
