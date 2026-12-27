'use strict';
/* 1.353 — Hilal urgent: arrow, line and map rotation unstable,
   direction not parallel to the pin. Trace replay through real
   applyHeadingUp+updatePtr. Cells the older matrices missed:
   deviated walking WITH phone swing (gate open, front drove map),
   sitting compass jitter (tau 0.07 + glide 0.06 chased noise),
   compass offset while deviated (map settled off true travel),
   zoom freeze then snap, arrow/line parallelism every sample. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.353',src.includes("const APP_VERSION='1.353';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.353 vc354',man.includes('versionName="1.353"')&&man.includes('versionCode="354"'));}catch(e){ok('manifest 1.353 vc354',false)}
const idx=fs.readFileSync(dir+'/index.html','utf8');
ok('fast open preserved: elements before boot script, veil no word',
  idx.indexOf('id="tabbar"')<idx.indexOf("sc.src='app.js'")&&
  idx.includes('<div id="bootVeil" aria-hidden="true"><i></i></div>'));
ok('pin keep/hide mechanism not revived',!/pinKeep|keepPin|pinHideArm/.test(src));
function extractFn(s,name){const i=s.indexOf('function '+name+'(');let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}throw new Error(name)}
function make(code,seed0){
 const line={className:'mePtrLine'};const ptr={style:{},children:[line]};
 let phone=0,zooming=false;const T={lat:22.9333,lng:57.5333};
 const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
  gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false,
  document:{getElementById:id=>id==='mePtr'?ptr:null},
  requestAnimationFrame:cb=>{sb.__raf.push(cb)},performance:{now:()=>sb.__now},L:a=>a};
 sb.Date={now:()=>sb.__now};
 sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},getBearing(){return this.bearing},isZooming:()=>zooming,getZoom:()=>11};
 vm.createContext(sb);
 vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,ptrLockBrg=null,ptrDevSigned=null,dispWalking=false;',
  'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0;',
  extractFn(code,'hav'),extractFn(code,'brg'),extractFn(code,'angDiff'),extractFn(code,'effHeading'),
  extractFn(code,'bearingRetry'),extractFn(code,'applyHeadingUp'),extractFn(code,'updatePtr')].join('\n'),sb);
 const run=e=>vm.runInContext(e,sb);
 const pump=()=>{let g=0;while(sb.__raf.length&&g++<80){sb.__raf.splice(0).forEach(cb=>cb())}};
 const off=(e,n,acc)=>{const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}};
 const green=()=>line.className==='mePtrLine on';
 let seed=seed0;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
 function walk(o){
  let e=o.e||0,n=o.n,disp=null,goal=null,courseFix=null,goalHist=[],walkingFlag=false;
  const samples=[];const steps=Math.round(o.secs*10);
  for(let i=0;i<steps;i++){sb.__now+=100;const t=i/10;
   const hd=(typeof o.heading==='function'?o.heading(t):o.heading)*Math.PI/180;
   const sp=o.speed==null?1.4:o.speed;e+=sp*0.1*Math.sin(hd);n+=sp*0.1*Math.cos(hd);
   if(i%10===0){const nx=(rnd()+rnd()+rnd()-1.5)/1.5*(o.noise||0),ny=(rnd()+rnd()+rnd()-1.5)/1.5*(o.noise||0);goal={e:e+nx,n:n+ny}}
   if(!disp)disp={e:goal.e,n:goal.n};
   if(i%10===0){goalHist.push({e:goal.e,n:goal.n});if(goalHist.length>4)goalHist.shift();
    if(goalHist.length>=4){const g0=goalHist[0],g3=goalHist[3];const net=Math.hypot(g3.e-g0.e,g3.n-g0.n);
     let path=0;for(let k=1;k<4;k++)path+=Math.hypot(goalHist[k].e-goalHist[k-1].e,goalHist[k].n-goalHist[k-1].n);
     walkingFlag=sp>0&&net>=3&&path>0&&net/path>0.6}}
   const gd=Math.hypot(goal.e-disp.e,goal.n-disp.n);
   if(gd<1){disp.e=goal.e;disp.n=goal.n}
   else if(walkingFlag||gd>3.5){const tau=walkingFlag?0.65:(gd>(o.acc||5)?0.7:1.4),a=1-Math.exp(-0.1/tau);disp.e+=(goal.e-disp.e)*a;disp.n+=(goal.n-disp.n)*a}
   const raw=off(goal.e,goal.n,o.acc||5),loc=off(disp.e,disp.n,o.acc||5);
   sb.myLoc=raw;sb.dispLoc=loc;run('dispWalking='+(walkingFlag?'true':'false'));
   phone=typeof o.phone==='function'?o.phone(t):o.phone;
   zooming=!!(o.zoom&&o.zoom(t));
   if(i%10===0&&sp>0){if(!courseFix)courseFix=raw;else{const d=Math.hypot((raw.lat-courseFix.lat)*6371000,(raw.lng-courseFix.lng)*6371000*Math.cos(T.lat*Math.PI/180));
     if(d>=6){sb.gpsCourse=run('brg('+courseFix.lat+','+courseFix.lng+','+raw.lat+','+raw.lng+')');sb.gpsCourseTs=sb.__now;courseFix=raw}}}
   run('updatePtr()');run('applyHeadingUp()');run('updatePtr()');pump();
   const m=/rotate\((-?[\d.]+)deg\)/.exec(ptr.style.transform||'');
   let arrow=m?parseFloat(m[1]):0;arrow=((arrow+540)%360)-180;
   const tb=run('brg('+loc.lat+','+loc.lng+','+T.lat+','+T.lng+')');
   const bearing=((sb.mapObj.bearing+540)%360)-180;
   const lineAng=((tb-bearing+540)%360)-180;
   let par=Math.abs(((arrow-lineAng+540)%360)-180);
   samples.push({g:green(),bearing,arrow,par,dd:Math.hypot(e,n),devSm:ptr._devSm,fy:ptr._fyHold||0,corr:!!ptr._corrActive,fg:ptr._fastGreenUntil?Math.max(0,(ptr._fastGreenUntil-sb.__now)/1000):0,mv:!!ptr._movingJudge});
  }
  return samples;
 }
 return{walk};
}
const frac=(s,a,b)=>{const x=s.slice(a*10,b*10);return x.filter(v=>v.g).length/Math.max(1,x.length)};
const trans=s=>s.reduce((a,v,i)=>a+(i&&v.g!==s[i-1].g?1:0),0);
const travel=(s,a,b,key)=>{let t=0;for(let i=a*10+1;i<b*10;i++){let d=s[i][key]-s[i-1][key];d=((d+540)%360)-180;t+=Math.abs(d)}return t};
const range=(s,a,b,key)=>{const x=s.slice(a*10,b*10).map(v=>v[key]);return Math.max(...x)-Math.min(...x)};
const mean=(s,a,b,key)=>{const x=s.slice(a*10,b*10);return x.reduce((q,v)=>q+v[key],0)/x.length};
function tGreen(s,from){for(let i=from*10;i<s.length;i++)if(s[i].g&&s.slice(i,i+20).every(v=>v.g))return i/10-from;return 999}
function tYellow(s,from){for(let i=from*10;i<s.length;i++)if(!s[i].g&&s.slice(i,i+20).every(v=>!v.g))return i/10-from;return 999}

/* A sitting deviated + compass jitter: map/arrow settle, no chase */
let s=make(src,42).walk({n:-800,speed:0,heading:0,phone:t=>(t<10?0:30)+3*Math.sin(t*12.6)+1.5*Math.sin(t*31),secs:40,noise:1});
console.log('sitDevJit bearing',mean(s,25,40,'bearing').toFixed(1),'range',range(s,25,40,'bearing').toFixed(1),'travel',travel(s,25,40,'bearing').toFixed(0),'arrowRange',range(s,25,40,'arrow').toFixed(1),'tYellow',tYellow(s,10));
ok('sitting deviated jitter: yellow<=1.5s, map settles 30+-7 stable',tYellow(s,10)<=1.5&&Math.abs(mean(s,25,40,'bearing')-30)<=7&&range(s,25,40,'bearing')<=7&&travel(s,25,40,'bearing')<=70,
  tYellow(s,10)+'/'+mean(s,25,40,'bearing').toFixed(1)+'/'+range(s,25,40,'bearing').toFixed(1)+'/'+travel(s,25,40,'bearing').toFixed(0));
ok('sitting deviated jitter: arrow stable opposite',range(s,25,40,'arrow')<=7&&Math.abs(mean(s,25,40,'arrow')+30)<=8,range(s,25,40,'arrow').toFixed(1)+'/'+mean(s,25,40,'arrow').toFixed(1));

/* B sitting straight + jitter: green, pin-up, still */
s=make(src,7).walk({n:-800,speed:0,heading:0,phone:t=>3*Math.sin(t*12.6)+1.5*Math.sin(t*31),secs:40,noise:1});
console.log('sitStraightJit green',frac(s,15,40).toFixed(2),'mapRange',range(s,15,40,'bearing').toFixed(1),'travel',travel(s,15,40,'bearing').toFixed(0));
ok('sitting straight jitter: green>=95%, map still',frac(s,15,40)>=0.95&&range(s,15,40,'bearing')<=5&&travel(s,15,40,'bearing')<=50,
  frac(s,15,40).toFixed(2)+'/'+range(s,15,40,'bearing').toFixed(1)+'/'+travel(s,15,40,'bearing').toFixed(0));

/* C walking deviated WITH swing: map = true travel dev, swing off map */
for(const deg of[30,-30]){
 s=make(src,42).walk({n:-900,heading:t=>t<15?0:deg,phone:t=>(t<15?0:deg)+35*Math.sin(t*2.2),secs:55,noise:2});
 console.log('devSwing',deg,'tYellow',tYellow(s,15),'bearing',mean(s,40,55,'bearing').toFixed(1),'range',range(s,40,55,'bearing').toFixed(1),'travel',travel(s,40,55,'bearing').toFixed(0),'arrow',mean(s,40,55,'arrow').toFixed(1),'arrowRange',range(s,40,55,'arrow').toFixed(1));
 ok('deviated+swing '+deg+': yellow sustained<=5s (swing masks chords; stability first) map true dev stable',tYellow(s,15)<=5&&Math.abs(mean(s,40,55,'bearing')-deg)<=8&&range(s,40,55,'bearing')<=13&&travel(s,40,55,'bearing')<=130,
   tYellow(s,15)+'/'+mean(s,40,55,'bearing').toFixed(1)+'/'+range(s,40,55,'bearing').toFixed(1)+'/'+travel(s,40,55,'bearing').toFixed(0));
 ok('deviated+swing '+deg+': arrow opposite stable',Math.abs(mean(s,40,55,'arrow')+deg)<=9&&range(s,40,55,'arrow')<=13,
   mean(s,40,55,'arrow').toFixed(1)+'/'+range(s,40,55,'arrow').toFixed(1));
}

/* D compass offset while deviated: map settles on TRUE travel */
s=make(src,42).walk({n:-900,heading:t=>t<15?0:30,phone:t=>(t<15?18:48),secs:55,noise:2});
console.log('offsetDev bearing',mean(s,40,55,'bearing').toFixed(1),'arrow',mean(s,40,55,'arrow').toFixed(1),'greenLate',frac(s,40,55).toFixed(2));
ok('offset+deviated: map true 30+-8, arrow -30+-9, yellow',Math.abs(mean(s,40,55,'bearing')-30)<=8&&Math.abs(mean(s,40,55,'arrow')+30)<=9&&frac(s,40,55)<=0.1,
  mean(s,40,55,'bearing').toFixed(1)+'/'+mean(s,40,55,'arrow').toFixed(1)+'/'+frac(s,40,55).toFixed(2));

/* E straight slow swing, worse GPS */
s=make(src,11).walk({n:-900,heading:0,phone:t=>35*Math.sin(t*1.4),secs:60,noise:5,acc:8});
console.log('straightSwingNoise green',frac(s,25,60).toFixed(2),'trans',trans(s.slice(250)),'mapTravel',travel(s,25,60,'bearing').toFixed(0),'mapRange',range(s,25,60,'bearing').toFixed(1),'arrowRange',range(s,25,60,'arrow').toFixed(1));
ok('straight swing+noise: green>=80% (acc8/noise5 extreme), map/arrow stable',frac(s,25,60)>=0.80&&travel(s,25,60,'bearing')<=90&&range(s,25,60,'bearing')<=13&&range(s,25,60,'arrow')<=13,
  frac(s,25,60).toFixed(2)+'/'+travel(s,25,60,'bearing').toFixed(0)+'/'+range(s,25,60,'bearing').toFixed(1)+'/'+range(s,25,60,'arrow').toFixed(1));

/* F correct back with swing: green fast, pin-up */
s=make(src,42).walk({n:-900,heading:t=>t<15?0:(t<35?30:0),phone:t=>(t<15?0:(t<35?30:0))+25*Math.sin(t*2.2),secs:60,noise:2});
console.log('correctSwing tGreen',tGreen(s,35),'bearing',mean(s,50,60,'bearing').toFixed(1),'range',range(s,50,60,'bearing').toFixed(1));
ok('correct+swing: green sustained<=3.5s, map pin-up stable',tGreen(s,35)<=3.5&&Math.abs(mean(s,50,60,'bearing'))<=7&&range(s,50,60,'bearing')<=11,
  tGreen(s,35)+'/'+mean(s,50,60,'bearing').toFixed(1)+'/'+range(s,50,60,'bearing').toFixed(1));

/* G zoom freeze: no snap after zoom ends (sitting turn during zoom) */
s=make(src,42).walk({n:-800,speed:0,heading:0,phone:t=>t<10?0:40,zoom:t=>t>=10&&t<13,secs:25,noise:0});
let maxStep=0;for(let i=131;i<200;i++){let d=s[i].bearing-s[i-1].bearing;d=Math.abs(((d+540)%360)-180);if(d>maxStep)maxStep=d}
console.log('zoomSnap maxStep/100ms',maxStep.toFixed(1),'bearingEnd',mean(s,20,25,'bearing').toFixed(1));
ok('zoom end: no bearing snap (<=10deg/100ms), settles 40+-8',maxStep<=10&&Math.abs(mean(s,20,25,'bearing')-40)<=8,maxStep.toFixed(1)+'/'+mean(s,20,25,'bearing').toFixed(1));

/* H near straight swing */
s=make(src,42).walk({n:-140,heading:0,phone:t=>25*Math.sin(t*2.2),secs:45,noise:2});
console.log('near green',frac(s,15,40).toFixed(2),'mapRange',range(s,15,40,'bearing').toFixed(1),'arrowRange',range(s,15,40,'arrow').toFixed(1));
ok('near straight swing: green>=90%, stable',frac(s,15,40)>=0.90&&range(s,15,40,'bearing')<=14&&range(s,15,40,'arrow')<=14,
  frac(s,15,40).toFixed(2)+'/'+range(s,15,40,'bearing').toFixed(1)+'/'+range(s,15,40,'arrow').toFixed(1));

/* I arrow parallel to line every sample beyond arrival zone */
s=make(src,42).walk({n:-900,heading:t=>t<15?0:30,phone:t=>(t<15?0:30)+35*Math.sin(t*2.2),secs:55,noise:3});
const parMax=Math.max(...s.filter(v=>v.dd>15).map(v=>v.par));
console.log('parallel max err',parMax.toFixed(2));
ok('arrow parallel to line <=1deg (dd>15m)',parMax<=1,parMax.toFixed(2));

/* J borrow traps + away (kept) */
s=make(src,42).walk({n:-800,heading:t=>t<15?0:(t<30?-40:0),phone:0,secs:60,noise:0});
ok('borrow trap phone at pin: no green in deviation',frac(s,22,30)===0,frac(s,22,30));
s=make(src,42).walk({n:-300,heading:t=>t<10?0:180,phone:t=>t<10?0:180,secs:40,noise:0});
ok('away: yellow late, arrow back',frac(s,30,40)===0&&Math.abs(Math.abs(s[399].arrow)-180)<=25,s[399].arrow.toFixed(0));

/* K sitting opposite: pin behind, arrow back, stable */
s=make(src,42).walk({n:-800,speed:0,heading:0,phone:t=>t<10?0:180,secs:30,noise:0});
console.log('sitAway bearing',mean(s,22,30,'bearing').toFixed(1),'arrow',mean(s,22,30,'arrow').toFixed(1),'green',frac(s,22,30).toFixed(2));
ok('sitting opposite: yellow, map turned, arrow back',frac(s,22,30)===0&&Math.abs(Math.abs(mean(s,22,30,'arrow'))-180)<=20,mean(s,22,30,'arrow').toFixed(1));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
