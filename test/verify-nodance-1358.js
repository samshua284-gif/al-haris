'use strict';
/* 1.358 — Hilal video: map/arrow/line spinning dance. Trace replay
   through real applyHeadingUp+updatePtr: contradictory witnesses
   (front to pin, travel/GPS wander opposite) must not spin the map. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.358',src.includes("const APP_VERSION='1.358';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.358 vc359',man.includes('versionName="1.358"')&&man.includes('versionCode="359"'));}catch(e){ok('manifest 1.358 vc359',false)}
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


const cmean=(s,a,b,key)=>{const x=s.slice(a*10,b*10);let vx=0,vy=0;x.forEach(v=>{const r=v[key]*Math.PI/180;vx+=Math.sin(r);vy+=Math.cos(r)});return Math.atan2(vx,vy)*180/Math.PI};
const crange=(s,a,b,key)=>{const m=cmean(s,a,b,key);const d=s.slice(a*10,b*10).map(v=>((v[key]-m+540)%360)-180);return Math.max(...d)-Math.min(...d)};
/* A sitting reverse across seam with compass jitter: pin behind, arrow back, no flip */
let s=make(src,42).walk({n:-1290,speed:0,heading:0,phone:t=>(t<8?0:180)+4*Math.sin(t*7.3)+2*Math.sin(t*17.1),secs:45,noise:1});
console.log('sitReverse bearing',cmean(s,30,45,'bearing').toFixed(1),'range',crange(s,30,45,'bearing').toFixed(1),'travel',travel(s,30,45,'bearing').toFixed(0),'arrow',cmean(s,30,45,'arrow').toFixed(1),'arrowRange',crange(s,30,45,'arrow').toFixed(1),'arrowTravel',travel(s,30,45,'arrow').toFixed(0),'green',frac(s,30,45).toFixed(2));
ok('sitting reverse: yellow, pin behind stable, arrow back no flip',
  frac(s,30,45)===0&&Math.abs(Math.abs(cmean(s,30,45,'bearing'))-180)<=12&&crange(s,30,45,'bearing')<=16&&travel(s,30,45,'bearing')<=90&&Math.abs(Math.abs(cmean(s,30,45,'arrow'))-180)<=14&&travel(s,30,45,'arrow')<=110,
  cmean(s,30,45,'bearing').toFixed(1)+'/'+crange(s,30,45,'bearing').toFixed(1)+'/'+travel(s,30,45,'bearing').toFixed(0)+'/'+cmean(s,30,45,'arrow').toFixed(1)+'/'+travel(s,30,45,'arrow').toFixed(0));

/* B sitting slow turn through 180 and hold just past seam */
s=make(src,7).walk({n:-1290,speed:0,heading:0,phone:t=>t<8?0:(t<14?(t-8)*31:186)+2*Math.sin(t*9.1),secs:45,noise:1});
console.log('sitTurnPast bearing',cmean(s,30,45,'bearing').toFixed(1),'range',crange(s,30,45,'bearing').toFixed(1),'travel',travel(s,30,45,'bearing').toFixed(0),'arrow',cmean(s,30,45,'arrow').toFixed(1),'arrowTravel',travel(s,30,45,'arrow').toFixed(0));
ok('sitting turn past seam: settles behind, no automatic flip back',
  Math.abs(Math.abs(cmean(s,30,45,'bearing'))-174)<=14&&crange(s,30,45,'bearing')<=16&&travel(s,30,45,'bearing')<=90&&Math.abs(Math.abs(cmean(s,30,45,'arrow'))-174)<=16&&travel(s,30,45,'arrow')<=110,
  cmean(s,30,45,'bearing').toFixed(1)+'/'+crange(s,30,45,'bearing').toFixed(1)+'/'+travel(s,30,45,'bearing').toFixed(0)+'/'+cmean(s,30,45,'arrow').toFixed(1));

/* C walking away with swing+noise: heading-up, pin behind, arrow back stable */
s=make(src,42).walk({n:-900,heading:t=>t<12?0:180,phone:t=>(t<12?0:180)+30*Math.sin(t*2.2),secs:65,noise:3});
console.log('walkAway bearing',cmean(s,45,65,'bearing').toFixed(1),'range',crange(s,45,65,'bearing').toFixed(1),'travel',travel(s,45,65,'bearing').toFixed(0),'arrow',cmean(s,45,65,'arrow').toFixed(1),'arrowTravel',travel(s,45,65,'arrow').toFixed(0),'green',frac(s,45,65).toFixed(2));
ok('walking away+swing: yellow, pin behind stable, arrow back',
  frac(s,45,65)===0&&Math.abs(Math.abs(cmean(s,45,65,'bearing'))-180)<=16&&crange(s,45,65,'bearing')<=22&&travel(s,45,65,'bearing')<=140&&Math.abs(Math.abs(cmean(s,45,65,'arrow'))-180)<=18&&travel(s,45,65,'arrow')<=160,
  cmean(s,45,65,'bearing').toFixed(1)+'/'+crange(s,45,65,'bearing').toFixed(1)+'/'+travel(s,45,65,'bearing').toFixed(0)+'/'+cmean(s,45,65,'arrow').toFixed(1)+'/'+travel(s,45,65,'arrow').toFixed(0));

/* D reverse then return to pin: green pin-up again, no stuck behind */
s=make(src,42).walk({n:-900,speed:0,heading:0,phone:t=>t<8?0:(t<28?180:0),secs:50,noise:0});
console.log('return bearing',mean(s,40,50,'bearing').toFixed(1),'arrow',mean(s,40,50,'arrow').toFixed(1),'green',frac(s,40,50).toFixed(2));
ok('reverse then return: green pin-up restored',frac(s,40,50)>=0.9&&Math.abs(mean(s,40,50,'bearing'))<=8&&Math.abs(mean(s,40,50,'arrow'))<=8,
  frac(s,40,50).toFixed(2)+'/'+mean(s,40,50,'bearing').toFixed(1)+'/'+mean(s,40,50,'arrow').toFixed(1));

/* E arrow parallel to line through reverse */
s=make(src,42).walk({n:-900,speed:0,heading:0,phone:t=>(t<8?0:180)+4*Math.sin(t*7.3),secs:40,noise:1});
const parMax=Math.max(...s.filter(v=>v.dd>15).map(v=>v.par));
console.log('parallel max err',parMax.toFixed(2));
ok('arrow parallel to line <=1deg through reverse',parMax<=1,parMax.toFixed(2));


/* F lighter rotation: sitting deviate 30 and return, time to 90% */
function tReach(s,from,target){for(let i=from*10;i<s.length;i++){let d=Math.abs(((s[i].bearing-target+540)%360)-180);if(d<=3&&s.slice(i,i+10).every(v=>Math.abs(((v.bearing-target+540)%360)-180)<=5))return i/10-from}return 999}
s=make(src,42).walk({n:-900,speed:0,heading:0,phone:t=>t<8?0:(t<28?30:0),secs:45,noise:0});
console.log('sitLight dev t90',tReach(s,8,30),'return t90',tReach(s,28,0),'bearingDev',mean(s,24,28,'bearing').toFixed(1),'bearingRet',mean(s,40,45,'bearing').toFixed(1));
ok('sitting rotation light both ways t90<=1.2s',tReach(s,8,30)<=1.2&&tReach(s,28,0)<=1.2,tReach(s,8,30)+'/'+tReach(s,28,0));

/* G lighter rotation walking deviate 30 and return with swing */
s=make(src,42).walk({n:-900,heading:t=>t<12?0:(t<40?30:0),phone:t=>(t<12?0:(t<40?30:0))+20*Math.sin(t*2.2),secs:65,noise:2});
const tFirst=(s,from,target)=>{for(let i=from*10;i<s.length;i++)if(Math.abs(((s[i].bearing-target+540)%360)-180)<=3)return i/10-from;return 999};
console.log('walkLight dev first90',tFirst(s,12,24),'return first90',tFirst(s,40,6),'dev sustained',tReach(s,12,30),'return sustained',tReach(s,40,0),'bearingDev',mean(s,35,40,'bearing').toFixed(1),'rangeDev',range(s,35,40,'bearing').toFixed(1),'bearingRet',mean(s,58,65,'bearing').toFixed(1),'greenRet',frac(s,58,65).toFixed(2));
ok('walking rotation a little faster both ways, stable (first80 dev<=10s return<=5s, baseline 10.2/4.7)',tFirst(s,12,24)<=10&&tFirst(s,40,6)<=5&&range(s,35,40,'bearing')<=15&&frac(s,58,65)>=0.8,
  tFirst(s,12,24)+'/'+tFirst(s,40,6)+'/'+range(s,35,40,'bearing').toFixed(1)+'/'+frac(s,58,65).toFixed(2));


/* H DANCE: facing pin (phone north) while ground travel is opposite
   (backwards / GPS wander witness south): front+travel blend vectors
   cancel, blend angle is meaningless and must not spin map/arrow/line */
s=make(src,99).walk({n:-1310,heading:180,phone:t=>4*Math.sin(t*1.7),secs:60,noise:4,acc:8});
console.log('danceBackwards bearing',cmean(s,35,60,'bearing').toFixed(1),'range',crange(s,35,60,'bearing').toFixed(1),'travel',travel(s,35,60,'bearing').toFixed(0),'arrowTravel',travel(s,35,60,'arrow').toFixed(0),'green',frac(s,35,60).toFixed(2));
ok('no dance: contradictory witnesses, map travel <=120deg/25s and range <=40',
  travel(s,35,60,'bearing')<=120&&crange(s,35,60,'bearing')<=40&&travel(s,35,60,'arrow')<=160,
  travel(s,35,60,'bearing').toFixed(0)+'/'+crange(s,35,60,'bearing').toFixed(1)+'/'+travel(s,35,60,'arrow').toFixed(0));

/* I DANCE sitting-ish: phone still facing pin, big GPS wander, speed 0 */
s=make(src,123).walk({n:-1310,speed:0,heading:0,phone:t=>3*Math.sin(t*2.1),secs:60,noise:8,acc:10});
console.log('danceStill bearing',cmean(s,35,60,'bearing').toFixed(1),'range',crange(s,35,60,'bearing').toFixed(1),'travel',travel(s,35,60,'bearing').toFixed(0),'arrowTravel',travel(s,35,60,'arrow').toFixed(0));
ok('no dance sitting wander: map travel <=90deg/25s range <=35',
  travel(s,35,60,'bearing')<=90&&crange(s,35,60,'bearing')<=35,
  travel(s,35,60,'bearing').toFixed(0)+'/'+crange(s,35,60,'bearing').toFixed(1));

/* J straight walk swing: stable pin-up */
s=make(src,42).walk({n:-1310,heading:0,phone:t=>30*Math.sin(t*2.2),secs:60,noise:3});
console.log('straightSwing travel',travel(s,35,60,'bearing').toFixed(0),'range',crange(s,35,60,'bearing').toFixed(1),'green',frac(s,35,60).toFixed(2));
ok('straight+swing stable',travel(s,35,60,'bearing')<=90&&crange(s,35,60,'bearing')<=25,
  travel(s,35,60,'bearing').toFixed(0)+'/'+crange(s,35,60,'bearing').toFixed(1));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
