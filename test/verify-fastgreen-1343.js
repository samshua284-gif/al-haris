'use strict';
/* 1.344 — Hilal: arrow+line late to green on straightening.
   Measured 1.342 walking (this harness, real updatePtr): correct
   from 30 deg 5.5 s to green, 20 deg 4.0 s, compass offset +18
   6.7 s; sitting already ~0.35 s (verify-rightdev-1323 harness).
   Causes: fast-green demanded phDevMax>=30 + short chord<=18 +
   900 ms sustain, and the fast-yellow hold (chord>=14) wiped the
   alignment timer every frame via pinYellow. Fix: correction
   evidence (phone turned back + travel closing: short chord
   straighter than long), 300 ms sustain, proven correction
   releases the yellow hold, yellow timer cannot refire on a
   fixed compass offset during fast-green hold. Borrow traps
   (phone held at pin / phone-only turn walking deviated) and
   straight swing must stay as 1.342. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.344',src.includes("const APP_VERSION='1.344';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.344 vc345',man.includes('versionName="1.344"')&&man.includes('versionCode="345"'));}catch(e){ok('manifest 1.344 vc345',false)}
ok('dashed line paint follows ptrGreen',src.includes("const green=(typeof ptrGreen!=='undefined'&&ptrGreen);")&&src.includes("rgba(61,255,122,.65)"));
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
 let phone=0;const T={lat:22.9333,lng:57.5333};
 const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
  gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false,
  document:{getElementById:id=>id==='mePtr'?ptr:null},
  requestAnimationFrame:cb=>{sb.__raf.push(cb)},performance:{now:()=>sb.__now},L:a=>a};
 sb.Date={now:()=>sb.__now};
 sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},getBearing(){return this.bearing},isZooming:()=>false,getZoom:()=>11};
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
  let e=o.e||0,n=o.n,nx=0,ny=0,disp=null,goal=null,courseFix=null,goalHist=[],walkingFlag=false;
  const samples=[];const steps=Math.round(o.secs*10);
  for(let i=0;i<steps;i++){sb.__now+=100;const t=i/10;
   const hd=(typeof o.heading==='function'?o.heading(t):o.heading)*Math.PI/180;
   const sp=o.speed==null?1.4:o.speed;e+=sp*0.1*Math.sin(hd);n+=sp*0.1*Math.cos(hd);
   if(i%10===0){nx=(rnd()+rnd()+rnd()-1.5)/1.5*(o.noise||0);ny=(rnd()+rnd()+rnd()-1.5)/1.5*(o.noise||0);goal={e:e+nx,n:n+ny}}
   if(!disp)disp={e:goal.e,n:goal.n};
   if(i%10===0){goalHist.push({e:goal.e,n:goal.n});if(goalHist.length>4)goalHist.shift();
    if(goalHist.length>=4){const g0=goalHist[0],g3=goalHist[3];const net=Math.hypot(g3.e-g0.e,g3.n-g0.n);
     let path=0;for(let k=1;k<4;k++)path+=Math.hypot(goalHist[k].e-goalHist[k-1].e,goalHist[k].n-goalHist[k-1].n);
     walkingFlag=net>=3&&path>0&&net/path>0.6}}
   const gd=Math.hypot(goal.e-disp.e,goal.n-disp.n);
   if(gd<1){disp.e=goal.e;disp.n=goal.n}
   else if(walkingFlag||gd>2){const tau=walkingFlag?0.65:(gd>(o.acc||5)?0.7:2.2),a=1-Math.exp(-0.1/tau);disp.e+=(goal.e-disp.e)*a;disp.n+=(goal.n-disp.n)*a}
   const raw=off(goal.e,goal.n,o.acc||5),loc=off(disp.e,disp.n,o.acc||5);
   sb.myLoc=raw;sb.dispLoc=loc;run('dispWalking='+(walkingFlag?'true':'false'));
   phone=typeof o.phone==='function'?o.phone(t):o.phone;
   if(i%10===0){if(!courseFix)courseFix=raw;else{const d=Math.hypot((raw.lat-courseFix.lat)*6371000,(raw.lng-courseFix.lng)*6371000*Math.cos(T.lat*Math.PI/180));
     if(d>=6){sb.gpsCourse=run('brg('+courseFix.lat+','+courseFix.lng+','+raw.lat+','+raw.lng+')');sb.gpsCourseTs=sb.__now;courseFix=raw}}}
   run('applyHeadingUp()');run('updatePtr()');pump();samples.push(green());
  }
  return samples;
 }
 return{walk};
}
const frac=(s,a,b)=>{const x=s.slice(a*10,b*10);return x.filter(Boolean).length/Math.max(1,x.length)};
const trans=s=>s.reduce((a,v,i)=>a+(i&&v!==s[i-1]?1:0),0);
function tGreen(s,from){for(let i=from*10;i<s.length;i++)if(s[i]&&s.slice(i,i+20).every(Boolean))return i/10-from;return 999}
const corr=(code,deg,noise,seed,off)=>make(code,seed||42).walk({n:-800,
 heading:t=>t<15?0:(t<30?deg:0),phone:t=>(t<15?0:(t<30?deg:0))+(off||0),secs:55,noise:noise||0});
let s=corr(src,30);console.log('correct30',tGreen(s,30));
ok('correct 30: yellow in deviation, green <=2s sustained',frac(s,22,30)===0&&tGreen(s,30)<=2,tGreen(s,30));
s=corr(src,-30);ok('correct -30: green <=2s',tGreen(s,30)<=2,tGreen(s,30));
s=corr(src,20);ok('correct 20: green <=2s',frac(s,22,30)===0&&tGreen(s,30)<=2,tGreen(s,30));
s=corr(src,30,0,42,18);ok('correct 30 compass+18: green <=2s',tGreen(s,30)<=2,tGreen(s,30));
s=corr(src,30,4,42);ok('correct 30 noise4: green <=2s',tGreen(s,30)<=2,tGreen(s,30));
s=make(src,42).walk({n:-800,heading:0,phone:t=>35*Math.sin(t*2.2),secs:60,noise:4});
ok('straight swing noise4: green >=95%, transitions <=2',frac(s,20,60)>=0.95&&trans(s.slice(200))<=2,frac(s,20,60).toFixed(2)+'/'+trans(s.slice(200)));
s=make(src,42).walk({n:-800,heading:t=>t<15?0:(t<30?-40:0),phone:0,secs:60,noise:0});
ok('borrow trap phone at pin: no green in deviation',frac(s,22,30)===0,frac(s,22,30));
s=make(src,42).walk({n:-800,heading:t=>t<15?0:35,phone:t=>t<15?0:(t<30?35:0),secs:50,noise:0});
ok('phone-only turn walking 35 deviated: stays yellow',frac(s,36,50)===0,frac(s,36,50));
s=make(src,42).walk({n:-800,heading:t=>t<15?0:20,phone:t=>t<15?0:(t<30?20:0),secs:50,noise:0});
ok('phone-only turn walking 20 deviated: stays yellow',frac(s,36,50)===0,frac(s,36,50));
s=make(src,42).walk({n:-800,heading:t=>t<15?0:30,phone:t=>t<15?0:(t<30?30:0),secs:50,noise:0});
ok('phone-only turn walking 30 deviated: stays yellow',frac(s,36,50)===0,frac(s,36,50));
try{
 const old=fs.readFileSync(dir+'/app.js.pre1343.bak','utf8');
 ok('backup is 1.342',old.includes("const APP_VERSION='1.342';"));
 const o30=tGreen(corr(old,30),30),o20=tGreen(corr(old,20),30),oOff=tGreen(corr(old,30,0,42,18),30);
 console.log('control 1.342 correct30/20/offset',o30,o20,oOff);
 ok('control was slow: 30>=5s, 20>=3.5s, offset>=6s',o30>=5&&o20>=3.5&&oOff>=6,o30+'/'+o20+'/'+oOff);
}catch(e){ok('backup comparison',false,String(e))}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
