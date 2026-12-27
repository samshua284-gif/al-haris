'use strict';
/* 1.360 — Hilal video: map/arrow/line spinning dance. Trace replay
   through real applyHeadingUp+updatePtr: contradictory witnesses
   (front to pin, travel/GPS wander opposite) must not spin the map. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.360',src.includes("const APP_VERSION='1.360';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.360 vc361',man.includes('versionName="1.360"')&&man.includes('versionCode="361"'));}catch(e){ok('manifest 1.360 vc361',false)}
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
   const sp=(typeof o.speed==='function'?o.speed(t):(o.speed==null?1.4:o.speed));e+=sp*0.1*Math.sin(hd);n+=sp*0.1*Math.cos(hd);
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
 return{walk,sb,run,pump};
}
const frac=(s,a,b)=>{const x=s.slice(a*10,b*10);return x.filter(v=>v.g).length/Math.max(1,x.length)};
const trans=s=>s.reduce((a,v,i)=>a+(i&&v.g!==s[i-1].g?1:0),0);
const travel=(s,a,b,key)=>{let t=0;for(let i=a*10+1;i<b*10;i++){let d=s[i][key]-s[i-1][key];d=((d+540)%360)-180;t+=Math.abs(d)}return t};
const range=(s,a,b,key)=>{const x=s.slice(a*10,b*10).map(v=>v[key]);return Math.max(...x)-Math.min(...x)};
const mean=(s,a,b,key)=>{const x=s.slice(a*10,b*10);return x.reduce((q,v)=>q+v[key],0)/x.length};
function tGreen(s,from){for(let i=from*10;i<s.length;i++)if(s[i].g&&s.slice(i,i+20).every(v=>v.g))return i/10-from;return 999}
function tYellow(s,from){for(let i=from*10;i<s.length;i++)if(!s[i].g&&s.slice(i,i+20).every(v=>!v.g))return i/10-from;return 999}



const cmean=(s,a,b,key)=>{const x=s.slice(a*10,b*10);let vx=0,vy=0;x.forEach(v=>{const r=v[key]*Math.PI/180;vx+=Math.sin(r);vy+=Math.cos(r)});return Math.atan2(vx,vy)*180/Math.PI};
const crange=(s,a,b,key)=>{const m=cmean(s,a,b,key);const d=s.slice(a*10,b*10).map(v=>((v[key]-m+540)%360)-180);return Math.max(...d)-Math.min(...d)};
/* Reverse metrics: bearing magnitude progress after turn start (t=12), rebound = max retreat from running peak magnitude before settle window */
function revMetrics(s,from,to){
 let t90=999,t170=999,peak=0,rebound=0,apeak=0,arebound=0;
 for(let i=from*10;i<to*10;i++){const m=Math.abs(s[i].bearing),am=Math.abs(s[i].arrow);
  if(m>=90&&t90===999)t90=i/10-from;
  if(m>=170&&t170===999)t170=i/10-from;
  if(m>peak)peak=m; else rebound=Math.max(rebound,peak-m);
  if(am>apeak)apeak=am; else arebound=Math.max(arebound,apeak-am);}
 return{t90,t170,peak,rebound,arebound};
}
/* A walking gradual reverse: heading+phone turn 0->180 over 2s at t=12, swing +-30, noise3 */
let s=make(src,42).walk({n:-900,heading:t=>t<12?0:(t<14?(t-12)*90:180),phone:t=>(t<12?0:(t<14?(t-12)*90:180))+30*Math.sin(t*2.2),secs:50,noise:3});
let m=revMetrics(s,12,50);
console.log('walkReverseGradual t90',m.t90.toFixed(1),'t170',m.t170.toFixed(1),'peak',m.peak.toFixed(1),'rebound',m.rebound.toFixed(1),'arrowRebound',m.arebound.toFixed(1),'bearing',cmean(s,40,50,'bearing').toFixed(1),'range',crange(s,40,50,'bearing').toFixed(1),'travel',travel(s,40,50,'bearing').toFixed(0),'green',frac(s,40,50).toFixed(2));
ok('walking reverse prompt: t90<=4s t170<=7s',m.t90<=4&&m.t170<=7,m.t90.toFixed(1)+'/'+m.t170.toFixed(1));
ok('walking reverse no rebound: map<=12 arrow<=14',m.rebound<=12&&m.arebound<=14,m.rebound.toFixed(1)+'/'+m.arebound.toFixed(1));
ok('walking reverse settled behind stable yellow',frac(s,40,50)===0&&Math.abs(Math.abs(cmean(s,40,50,'bearing'))-180)<=16&&crange(s,40,50,'bearing')<=22&&travel(s,40,50,'bearing')<=140,cmean(s,40,50,'bearing').toFixed(1)+'/'+crange(s,40,50,'bearing').toFixed(1)+'/'+travel(s,40,50,'bearing').toFixed(0));
const parMax=Math.max(...s.filter(v=>v.dd>15).map(v=>v.par));
console.log('parallel max err',parMax.toFixed(2));
ok('arrow parallel to line <=1deg through reverse',parMax<=1,parMax.toFixed(2));
/* B walking reverse left (-180) */
s=make(src,11).walk({n:-900,heading:t=>t<12?0:(t<14?-(t-12)*90:-180),phone:t=>(t<12?0:(t<14?-(t-12)*90:-180))+30*Math.sin(t*2.2),secs:50,noise:3});
m=revMetrics(s,12,50);
console.log('walkReverseLeft t90',m.t90.toFixed(1),'t170',m.t170.toFixed(1),'rebound',m.rebound.toFixed(1),'arrowRebound',m.arebound.toFixed(1),'bearing',cmean(s,40,50,'bearing').toFixed(1),'range',crange(s,40,50,'bearing').toFixed(1));
ok('walking reverse left prompt no rebound settled',m.t90<=4&&m.t170<=7&&m.rebound<=12&&m.arebound<=14&&Math.abs(Math.abs(cmean(s,40,50,'bearing'))-180)<=16,m.t90.toFixed(1)+'/'+m.t170.toFixed(1)+'/'+m.rebound.toFixed(1)+'/'+m.arebound.toFixed(1));
/* C reverse then return walking: prompt green, no stuck latch */
s=make(src,42).walk({n:-900,heading:t=>t<12?0:(t<14?(t-12)*90:(t<34?180:(t<36?180-(t-34)*90:0))),phone:t=>(t<12?0:(t<14?(t-12)*90:(t<34?180:(t<36?180-(t-34)*90:0))))+25*Math.sin(t*2.2),secs:70,noise:3});
console.log('reverseReturn green',frac(s,60,70).toFixed(2),'bearing',cmean(s,60,70,'bearing').toFixed(1),'range',crange(s,60,70,'bearing').toFixed(1),'tGreenFrom36',tGreen(s,36).toFixed(1));
ok('reverse then return walking: green pin-up restored',frac(s,60,70)>=0.9&&Math.abs(cmean(s,60,70,'bearing'))<=10,frac(s,60,70).toFixed(2)+'/'+cmean(s,60,70,'bearing').toFixed(1));
/* D dance guard still: facing pin, travel opposite wander */
s=make(src,5).walk({n:-900,heading:180,phone:t=>0+3*Math.sin(t*5.1),secs:40,noise:4,acc:8});
console.log('dance bearing',cmean(s,15,40,'bearing').toFixed(1),'range',crange(s,15,40,'bearing').toFixed(1),'travel',travel(s,15,40,'bearing').toFixed(0));
ok('no dance: contradictory witnesses map stays',travel(s,15,40,'bearing')<=120&&crange(s,15,40,'bearing')<=40,travel(s,15,40,'bearing').toFixed(0)+'/'+crange(s,15,40,'bearing').toFixed(1));
/* E straight swing: no false reverse latch */
s=make(src,42).walk({n:-900,heading:0,phone:t=>35*Math.sin(t*1.4),secs:40,noise:3});
console.log('straightSwing green',frac(s,20,40).toFixed(2),'travel',travel(s,20,40,'bearing').toFixed(0),'range',crange(s,20,40,'bearing').toFixed(1));
ok('straight swing: no false latch, stable',travel(s,20,40,'bearing')<=60&&crange(s,20,40,'bearing')<=15,travel(s,20,40,'bearing').toFixed(0)+'/'+crange(s,20,40,'bearing').toFixed(1));
/* F sitting reverse prompt */
s=make(src,42).walk({n:-1290,speed:0,heading:0,phone:t=>(t<8?0:(t<10?(t-8)*90:180))+3*Math.sin(t*7.3),secs:40,noise:1});
m=revMetrics(s,8,40);
console.log('sitReverse t90',m.t90.toFixed(1),'t170',m.t170.toFixed(1),'rebound',m.rebound.toFixed(1),'bearing',cmean(s,30,40,'bearing').toFixed(1),'range',crange(s,30,40,'bearing').toFixed(1));
ok('sitting reverse prompt stable',m.t90<=3&&m.t170<=5&&Math.abs(Math.abs(cmean(s,30,40,'bearing'))-180)<=12,m.t90.toFixed(1)+'/'+m.t170.toFixed(1));

/* G screenshot: pin east 1.31km, phone east, stopped after walking north.
   Stale north travel must not hold yellow/north-up; green, bearing east, arrow up. */
s=make(src,42).walk({e:-1310,n:-17,heading:t=>t<12?0:90,speed:t=>t<12?1.4:0,
 phone:t=>(t<12?0:89)+2*Math.sin(t*7.3),secs:35,noise:1});
console.log('screenshotEast green',frac(s,28,35).toFixed(2),'bearing',cmean(s,28,35,'bearing').toFixed(1),
 'arrow',cmean(s,28,35,'arrow').toFixed(1),'range',crange(s,28,35,'bearing').toFixed(1),
 'travel',travel(s,28,35,'bearing').toFixed(0));
ok('screenshot east/east stopped: green pin-up arrow up stable',
 frac(s,28,35)>=0.95&&Math.abs(cmean(s,28,35,'bearing')-90)<=8&&Math.abs(cmean(s,28,35,'arrow'))<=8&&crange(s,28,35,'bearing')<=8,
 frac(s,28,35).toFixed(2)+'/'+cmean(s,28,35,'bearing').toFixed(1)+'/'+cmean(s,28,35,'arrow').toFixed(1));
/* H camera: arrow at left edge, pin centre -> recenter midpoint, both visible;
   far pin -> centre arrow itself; gesture never fought. */
{
 const vm2=require('vm');const sb2={console,headingUp:true,mapGesturing:false,curPage:'map',
  navTarget:{lat:0,lng:0.01},myLoc:{lat:0,lng:0},dispLoc:{lat:0,lng:0},navTargetHidden:()=>false};
 let center=[0.01,0],jumps=[];
 sb2.mapObj={getBearing:()=>0,getZoom:()=>14,isZooming:()=>false,getCanvas:()=>({clientWidth:900,clientHeight:1600}),
  project:ll=>({x:450+(ll[0]-center[0])*50000,y:800-(ll[1]-center[1])*50000}),
  jumpTo:o=>{jumps.push(o);center=o.center}};
 vm2.createContext(sb2);vm2.runInContext(extractFn(src,'keepNavArrowVisible'),sb2);
 vm2.runInContext('keepNavArrowVisible()',sb2);
 const pt=sb2.mapObj.project([0,0]),pin=sb2.mapObj.project([0.01,0]);
 console.log('camera midpoint arrow',pt.x.toFixed(0),pt.y.toFixed(0),'pin',pin.x.toFixed(0),pin.y.toFixed(0),'jumps',jumps.length);
 ok('camera recenters edge arrow, pin stays visible',jumps.length===1&&pt.x>=180&&pt.x<=720&&pin.x>=108&&pin.x<=792,pt.x+'/'+pin.x);
 center=[0.05,0];sb2.navTarget={lat:0,lng:0.05};jumps=[];
 vm2.runInContext('keepNavArrowVisible._ts=0;keepNavArrowVisible()',sb2);
 const pt2=sb2.mapObj.project([0,0]);
 ok('camera centres arrow when pin cannot fit',jumps.length===1&&Math.abs(pt2.x-450)<=1,pt2.x+'/'+jumps.length);
 sb2.mapGesturing=true;jumps=[];center=[0.05,0];
 vm2.runInContext('keepNavArrowVisible._ts=0;keepNavArrowVisible()',sb2);
 ok('camera never fights user gesture',jumps.length===0,jumps.length);
}
/* I reopen: east/east settled, then closing/reopening fit forces
   map north-up (bearing 0) with phone still — resync/apply must
   restore pin-up bearing and arrow up promptly, no dance. */
{
 const h=make(src,42);
 let s1=h.walk({e:-1310,n:-17,speed:0,heading:90,phone:89,secs:6,noise:1});
 console.log('reopen before bearing',cmean(s1,4,6,'bearing').toFixed(1),'green',frac(s1,4,6).toFixed(2));
 h.sb.mapObj.bearing=0; /* opening fit north-up, arrow at edge */
 let s2=h.walk({e:-1310,n:-17,speed:0,heading:90,phone:89,secs:4,noise:1});
 console.log('reopen after bearing',s2.map(v=>v.bearing.toFixed(0)).join(','),'arrow',cmean(s2,2,4,'arrow').toFixed(1),'green',frac(s2,2,4).toFixed(2));
 ok('reopen north-up fit resyncs pin-up promptly stable',
   Math.abs(cmean(s2,2,4,'bearing')-90)<=8&&Math.abs(cmean(s2,2,4,'arrow'))<=8&&frac(s2,2,4)>=0.95,
   cmean(s2,2,4,'bearing').toFixed(1)+'/'+cmean(s2,2,4,'arrow').toFixed(1));
}
ok('reopen resync wired: open/flight-end/moveend/toggle/visibility',
  src.includes('function resyncHeadingUp()')&&src.includes('setTimeout(resyncHeadingUp,400)')&&
  src.includes('resyncHeadingUp(); /* 1.360 flight end')&&src.includes('(azDeferred||headingUp)')&&
  src.includes('keepNavArrowVisible(true)}else if(mapObj)')&&src.includes('setTimeout(resyncHeadingUp,60)'));
ok('opening flight lands pin-up in heading-up mode',
  src.includes("const _flyB=(headingUp&&myLoc)?brg(myLoc.lat,myLoc.lng,lat,lng):mapObj.getBearing()"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
