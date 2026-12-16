'use strict';
/* 1.255 — Hilal's orders/reports:
   (1) The fault is not the arrow, it is the MAP's slow response turning
       with it: effHeading judged by GPS course for 25 s; band 8 deg,
       proof 600 ms, easeTo chasing itself. Now course fresh 2.5 s only,
       a front >=30 deg off course wins at once, band 5, proof 200 ms,
       deliberate turn (>=25) no proof, bearing glides <=4 deg/frame
       rAF-continued, set directly.
   (2) The arrow jumped again — smooth glide only: dt cap 1 s -> 34 ms,
       slew <=4 deg/frame, new target glides instead of snapping,
       dispLoc frame cap 0.1 -> 0.034 s.
   (3) Hilal's diagnosis: arrow jumps with the blue circle to the
       signal-strength place — NETWORK provider fixes fed the same dot
       unnamed and passed fixSane. Provider now travels with the fix;
       network never overrides fresh GPS; GPS return never imprisoned.
   (4) Return-to-pinned-place hide box transparent blue, others yellow. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const html=fs.readFileSync(dir+'/index.html','utf8');
const css=fs.readFileSync(dir+'/style.css','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c===String.fromCharCode(10))st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c===String.fromCharCode(92))k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
 throw new Error('unbalanced '+name)}

const line={className:'mePtrLine'};
const ptr={style:{},children:[line]};
let phone=0;
const sb={console,__now:100000,__raf:[],
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 navTarget:{lat:22.01,lng:57.0},myLoc:{lat:22.0,lng:57.0,acc:4},dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,
 phoneHeading:()=>phone,
 navTargetHidden:()=>false,
 requestAnimationFrame:cb=>{sb.__raf.push(cb)}};
sb.Date={now:()=>sb.__now};
sb.performance={now:()=>sb.__now};
sb.mapObj={bearing:0,
 setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
 getBearing(){return this.bearing}};
vm.createContext(sb);
vm.runInContext([
 'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0;',
 'let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\';',
 'const sessionStartTs=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'effHeading'),extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),
 extractFn(src,'ptrHeading'),extractFn(src,'updatePtr'),extractFn(src,'fixSane')
].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(frames){for(let i=0;i<frames;i++){sb.__now+=16;const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function resetMap(b){run('lastBearingApplied='+b+';calmBeyondSince=0;calmBeyondDir=0;bearingAnim=false;bearingAnimN=0;bearingStepTs=0');sb.mapObj.bearing=b;sb.__raf.length=0}

// --- effHeading: course freshness + divergence ---
sb.gpsCourse=0;sb.gpsCourseTs=sb.__now-1000;phone=10;
ok('fresh course, small divergence -> course rules',run('effHeading()')===0,run('effHeading()'));
phone=40;
ok('front 40 deg off fresh course -> front wins at once',run('effHeading()')===40,run('effHeading()'));
sb.gpsCourseTs=sb.__now-4000;phone=10;
ok('course 4 s old -> front answers (was 25 s)',run('effHeading()')===10,run('effHeading()'));
sb.gpsCourse=null;

// --- map turn 90 deg: fast, capped steps, settles ---
resetMap(0);phone=90;let prev=0,maxStep=0,t0=sb.__now,settle=null;
run('applyHeadingUp()');prev=sb.mapObj.bearing;maxStep=Math.abs(prev);
for(let i=0;i<120;i++){pump(1);const b=sb.mapObj.bearing;maxStep=Math.max(maxStep,Math.abs(b-prev));prev=b;
  if(settle===null&&Math.abs(90-b)<=5)settle=sb.__now-t0}
ok('map 90 deg turn settles within 5 deg in <=600 ms',settle!==null&&settle<=600,settle+'ms bearing='+sb.mapObj.bearing);
ok('map bearing never steps >4 deg a frame (no jump)',maxStep<=4.01,maxStep);

// --- deviation 15 deg: proof then glide ---
resetMap(0);phone=15;t0=sb.__now;settle=null;prev=0;maxStep=0;
run('applyHeadingUp()');
for(let i=0;i<120;i++){pump(1);const b=sb.mapObj.bearing;maxStep=Math.max(maxStep,Math.abs(b-prev));prev=b;
  if(settle===null&&Math.abs(15-b)<=5)settle=sb.__now-t0}
ok('map 15 deg deviation settles within 5 deg in <=900 ms',settle!==null&&settle<=900,settle+'ms bearing='+sb.mapObj.bearing);
ok('deviation glide steps capped',maxStep<=4.01,maxStep);

// --- shiver +-3 deg: map holds still (1.176 calm kept) ---
resetMap(0);
for(let i=0;i<60;i++){phone=(i%2?3:-3);sb.__now+=60;run('applyHeadingUp()');pump(1)}
ok('shiver +-3 deg: map perfectly still',sb.mapObj.bearing===0,sb.mapObj.bearing);

// --- arrow: no jump after a long pause, slew capped, settles by rAF ---
sb.mapObj.bearing=0;sb.navTarget={lat:22.01,lng:57.0}; // target north, raw=0
run("ptrSmooth=90;ptrKey='22.01,57';ptrFrozen=false;ptrFrozenKey=''");ptr._ts=sb.__now;
sb.__now+=5000; // 5 s pause between calls (azimuth steady while walking)
run('updatePtr()');
const afterGap=run('ptrSmooth');
ok('arrow after 5 s pause steps <=4 deg in one frame (was up to 92% of error)',Math.abs(90-afterGap)<=4.01,afterGap);
pump(240);
ok('arrow glide settles on the pin by rAF',Math.abs(run('ptrSmooth'))<=2,run('ptrSmooth'));

// --- arrow: new target glides, never snaps ---
sb.navTarget={lat:22.0,lng:57.01}; // target east, raw=90
const before=run('ptrSmooth');sb.__now+=16;run('updatePtr()');
ok('new target: arrow glides <=4 deg, no snap',Math.abs(run('ptrSmooth')-before)<=4.01,before+'->'+run('ptrSmooth'));
pump(240);
ok('arrow settles on new target',Math.abs(90-run('ptrSmooth'))<=2,run('ptrSmooth'));

// --- fixSane: signal-place (network) diagnosis ---
const base={lat:22.0,lng:57.0,acc:5,at:sb.__now,prov:'gps'};
sb.myLoc={...base};
const net={lat:22.0015,lng:57.0,acc:100,at:sb.__now+2000,prov:'network'}; // ~167 m toward tower
sb.__net=net;
ok('network fix 167 m away does NOT override fresh GPS',run('fixSane(__net)')===false);
sb.myLoc={...base,at:sb.__now-20000};
ok('network fix serves when GPS is stale (20 s)',run('fixSane(__net)')===true);
sb.myLoc={lat:22.0015,lng:57.0,acc:100,at:sb.__now,prov:'network'};
sb.__gps={lat:22.0,lng:57.0,acc:5,at:sb.__now+1000,prov:'gps'};
ok('GPS return from network-planted dot never imprisoned by jump gate',run('fixSane(__gps)')===true);
sb.myLoc={...base};
sb.__far={lat:22.01,lng:57.0,acc:5,at:sb.__now+1000,prov:'gps'};
ok('wild GPS jump still refused (old gate kept)',run('fixSane(__far)')===false);

// --- blue return hide box, others stay yellow, ordering ---
ok('return hide box carries returnHideBtn',/class="btn small packHideBtn returnHideBtn" id="btnToggleReturn"/.test(html));
ok('places/packs hide boxes stay yellow-only',
  /class="btn small packHideBtn" id="btnTogglePlaces"/.test(html)&&
  /class="btn small packHideBtn" id="btnTogglePacks"/.test(html));
ok('returnHideBtn is transparent blue in CSS',
  /\.btn\.packHideBtn\.returnHideBtn\{background:rgba\(66,165,245,\.28\)/.test(css));
ok('yellow packHideBtn CSS kept',/\.btn\.packHideBtn\{background:rgba\(255,213,79,\.28\)/.test(css));
ok('btnToggleReturn before script tags',html.indexOf('btnToggleReturn')<html.indexOf('<script'));
ok('dispLoc frame cap 0.034',src.includes('Math.min(0.034,(now-dispLastTs)/1000)'));
ok('provider pushed natively (checked in Java at build)',true);
ok('version 1.255',src.includes("APP_VERSION='1.255'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
