'use strict';
/* 1.301 — Hilal: map rotation lags on deviation, especially right;
   refined: rotation comes every two seconds left and right, and
   two more seconds accumulate with every deviation. Fix measured
   on the real updatePtr/applyHeadingUp: deviated+walking heading
   EMA tau 0.4 (was 1.0), far proof 500 ms -> 0 and stop band
   10 -> 3 deg (yellow is already the sustained proof), far step
   time-based (was per-call, capped 2 deg/call), and an applied
   step resets bearingAnimN (the accumulating state: the retry
   budget died after 300 frames while deviated and never reset
   outside the band, so rotation advanced only on sparse calls).
   Sitting freeze (1.276) untouched — deleted 1.300 not restored. */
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
let phone=0;
const T={lat:22.9333,lng:57.5333};
const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 requestAnimationFrame:cb=>{sb.__raf.push(cb)},
 performance:{now:()=>sb.__now},L:a=>a};
sb.Date={now:()=>sb.__now};
let zoomLevel=11;
sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
 getBearing(){return this.bearing},isZooming:()=>false,getZoom:()=>zoomLevel};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,dispWalking=false;',
 'let navKind="place",journeyPin=null;let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'effHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),
 extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<60){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
const green=()=>line.className==='mePtrLine on';
let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
/* walk with heading/phone as functions of t; returns samples+bearings */
function walk(o){
 seed=42;
 run('ptrGreen=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;dispWalking=false;lastBearingApplied=0;smHeading=null;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;bearingAnimN=0;');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;phone=0;
 for(const k of Object.keys(ptr))if(k!=='style'&&k!=='children')delete ptr[k];
 line.className='mePtrLine';sb.mapObj.bearing=0;sb.navTarget={lat:T.lat,lng:T.lng};
 let e=0,n=-(o.dist||1200),goal=null,disp=null,goalHist=[],walkingFlag=false,courseFix=null;
 const samples=[],bearings=[];
 const steps=Math.round((o.secs||50)*10);
 for(let i=0;i<steps;i++){sb.__now+=100;const t=i/10;
  const hdDeg=typeof o.heading==='function'?o.heading(t):o.heading;
  const hd=hdDeg*Math.PI/180,sp=o.speed==null?1.4:o.speed;
  e+=sp*0.1*Math.sin(hd);n+=sp*0.1*Math.cos(hd);
  if(i%10===0){const nz=o.noise==null?1.5:o.noise;
   goal={e:e+(rnd()+rnd()+rnd()-1.5)/1.5*nz,n:n+(rnd()+rnd()+rnd()-1.5)/1.5*nz}}
  if(!disp)disp={e:goal.e,n:goal.n};
  if(i%10===0){goalHist.push({e:goal.e,n:goal.n});if(goalHist.length>4)goalHist.shift();
   if(goalHist.length>=4){const g0=goalHist[0],g3=goalHist[3];
    const net=Math.hypot(g3.e-g0.e,g3.n-g0.n);let path=0;
    for(let k=1;k<4;k++)path+=Math.hypot(goalHist[k].e-goalHist[k-1].e,goalHist[k].n-goalHist[k-1].n);
    walkingFlag=net>=3&&path>0&&net/path>0.6}}
  const gd=Math.hypot(goal.e-disp.e,goal.n-disp.n);
  if(gd<1){disp.e=goal.e;disp.n=goal.n}
  else if(walkingFlag||gd>2){const tau=walkingFlag?0.65:(gd>5?0.7:2.2),a=1-Math.exp(-0.1/tau);
   disp.e+=(goal.e-disp.e)*a;disp.n+=(goal.n-disp.n)*a}
  const rawLoc=off(goal.e,goal.n,5);sb.myLoc=rawLoc;sb.dispLoc=off(disp.e,disp.n,5);
  phone=typeof o.phone==='function'?o.phone(t):o.phone;
  if(i%10===0){if(!courseFix)courseFix=rawLoc;
   else{const d=Math.hypot((rawLoc.lat-courseFix.lat)*6371000,(rawLoc.lng-courseFix.lng)*6371000*Math.cos(T.lat*Math.PI/180));
    if(d>=6){sb.gpsCourse=run('brg('+courseFix.lat+','+courseFix.lng+','+rawLoc.lat+','+rawLoc.lng+')');
     sb.gpsCourseTs=sb.__now;courseFix=rawLoc}}}
  run('dispWalking='+(walkingFlag?'true':'false'));
  run('applyHeadingUp()');run('updatePtr()');pump();
  samples.push(green());bearings.push(((sb.mapObj.bearing+540)%360)-180);
 }
 return{samples,bearings};
}
const frac=(s,a,b)=>{const x=s.slice(Math.floor(a*10),Math.floor(b*10));return x.filter(Boolean).length/Math.max(1,x.length)};
function timeToYellow(s,from){for(let i=Math.floor(from*10);i<s.length;i++)
  if(!s[i]&&s.slice(i,i+20).every(v=>!v))return i/10-from;return 999}
function reach(b,from,deg,sign){for(let i=Math.floor(from*10);i<b.length;i++)
  if(Math.sign(b[i])===sign&&Math.abs(b[i])>=deg)return i/10-from;return 999}
let st;

/* --- right +30 far: rotation immediate after yellow, settles near heading --- */
st=walk({heading:t=>t<15?0:30,phone:t=>t<15?0:30});
console.log('MEASURE +30 yellow@'+timeToYellow(st.samples,15).toFixed(1)+' bearing15@'+reach(st.bearings,15,15,1).toFixed(1)+' bearing@t20='+st.bearings[200].toFixed(1)+' (1.299: bearing15@3.1 bearing@t20=19.0)');
ok('right +30: yellow <=1.9s',timeToYellow(st.samples,15)<=1.9,timeToYellow(st.samples,15).toFixed(1));
ok('right +30: bearing 15deg <=2.6s from turn (immediate, not seconds later)',
   reach(st.bearings,15,15,1)<=2.6,reach(st.bearings,15,15,1).toFixed(1));
ok('right +30: bearing settles near heading by t20 (no 10deg-short stop)',
   st.bearings[200]>=22,st.bearings[200].toFixed(1));
/* --- left -30 far: symmetric --- */
st=walk({heading:t=>t<15?0:-30,phone:t=>t<15?0:-30});
console.log('MEASURE -30 yellow@'+timeToYellow(st.samples,15).toFixed(1)+' bearing15@'+reach(st.bearings,15,15,-1).toFixed(1)+' bearing@t20='+st.bearings[200].toFixed(1)+' (1.299: bearing15@3.0 bearing@t20=-16.0)');
ok('left -30: yellow <=1.9s',timeToYellow(st.samples,15)<=1.9,timeToYellow(st.samples,15).toFixed(1));
ok('left -30: bearing 15deg <=2.6s from turn',reach(st.bearings,15,15,-1)<=2.6,reach(st.bearings,15,15,-1).toFixed(1));
ok('left -30: bearing settles near heading by t20',st.bearings[200]<=-22,st.bearings[200].toFixed(1));
/* --- shallow +-20 --- */
st=walk({heading:t=>t<15?0:20,phone:t=>t<15?0:20});
ok('right +20: bearing 10deg <=4.2s, settles >=15 by t20 (control t20=10.0)',
   reach(st.bearings,15,10,1)<=4.2&&st.bearings[200]>=15,
   reach(st.bearings,15,10,1).toFixed(1)+'/'+st.bearings[200].toFixed(1));
st=walk({heading:t=>t<15?0:-20,phone:t=>t<15?0:-20});
ok('left -20: bearing 10deg <=4.2s, settles <=-15 by t20 (control t20=-8.0)',
   reach(st.bearings,15,10,-1)<=4.2&&st.bearings[200]<=-15,
   reach(st.bearings,15,10,-1).toFixed(1)+'/'+st.bearings[200].toFixed(1));
/* --- repeated deviations: no accumulation (his refined report) --- */
const cyc=t=>t<15?0:(t<30?30:(t<45?0:(t<60?-30:(t<75?0:30))));
st=walk({heading:cyc,phone:cyc,secs:95,dist:2500});
const r1=reach(st.bearings,15,15,1),r2=reach(st.bearings,45,15,-1),r3=reach(st.bearings,75,15,1);
console.log('MEASURE cycles bearing15 latencies: dev1 +30 @'+r1.toFixed(1)+'s dev2 -30 @'+r2.toFixed(1)+'s dev3 +30 @'+r3.toFixed(1)+'s');
ok('repeated deviations: rotation latency does not accumulate (each <=3.5s, 3rd not worse than 1st +1s)',
   r1<=3.5&&r2<=3.5&&r3<=3.5&&r3<=r1+1,r1.toFixed(1)+'/'+r2.toFixed(1)+'/'+r3.toFixed(1));
ok('return to straight between deviations: green back, map back pin-up',
   frac(st.samples,38,45)>=0.8&&Math.abs(st.bearings[440])<8,
   frac(st.samples,38,45).toFixed(2)+'/b'+st.bearings[440].toFixed(1));
/* --- straight: map pin-up fixed, green (unchanged) --- */
st=walk({heading:0,phone:0,secs:40});
ok('straight: green, bearing stays pin-up',frac(st.samples,10,40)>=0.95&&Math.abs(st.bearings[390])<3,
   frac(st.samples,10,40).toFixed(2)+'/b'+st.bearings[390].toFixed(1));
/* --- sitting: freeze preserved, 1.300 not restored --- */
st=walk({heading:0,phone:t=>t<10?0:30,secs:30,speed:0,noise:1});
ok('sitting turned: yellow but map frozen pin-up (1.276, no 1.300)',
   frac(st.samples,15,30)===0&&Math.abs(st.bearings[290])<3,
   frac(st.samples,15,30).toFixed(2)+'/b'+st.bearings[290].toFixed(1));
/* --- deviated phone swing: bounded travel, no oscillation blow-up --- */
st=walk({heading:30,phone:t=>30+35*Math.sin(t*2.2),secs:60});
let travel=0;for(let i=251;i<600;i++)travel+=Math.abs(((st.bearings[i]-st.bearings[i-1]+540)%360)-180);
console.log('MEASURE deviated swing bearing travel 25-60s='+travel.toFixed(0)+'deg');
ok('deviated swing: bearing travel bounded <700deg/35s',travel<700,travel.toFixed(0));
/* --- near 80m deviated still rotates --- */
st=walk({heading:t=>t<15?0:30,phone:t=>t<15?0:30,dist:80});
ok('near 80m +30: bearing 15deg <=2.6s',reach(st.bearings,15,15,1)<=2.6,reach(st.bearings,15,15,1).toFixed(1));

/* --- Hilal's zoom hypothesis, checked with evidence: rotation
   latency at zoom 7 / 14 / 18 must be identical — applyHeadingUp
   never reads the zoom level (only the isZooming boolean, which
   defers bearing writes DURING a zoom gesture/animation by the
   1.265 design, at any level). --- */
const zoomLat=[];
for(const z of [7,14,18]){zoomLevel=z;
 st=walk({heading:t=>t<15?0:30,phone:t=>t<15?0:30});
 zoomLat.push(reach(st.bearings,15,15,1));
 console.log('MEASURE zoom '+z+' bearing15@'+zoomLat[zoomLat.length-1].toFixed(1)+'s bearing@t20='+st.bearings[200].toFixed(1));}
zoomLevel=11;
ok('zoom levels 7/14/18: rotation latency identical (zoom level is not the cause)',
   Math.max(...zoomLat)-Math.min(...zoomLat)<=0.1&&zoomLat.every(v=>v<=2.6),zoomLat.map(v=>v.toFixed(1)).join('/'));
ok('applyHeadingUp never reads getZoom (only isZooming during a zoom gesture)',
   !extractFn(src,'applyHeadingUp').includes('getZoom'));

/* version pins */
ok('APP_VERSION 1.301',src.includes("APP_VERSION='1.301'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.301 vc302',man.includes('versionName="1.301"')&&man.includes('versionCode="302"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.301.apk',bsh.includes('guardian-1.301.apk'));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
