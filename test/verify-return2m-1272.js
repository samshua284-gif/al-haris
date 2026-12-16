'use strict';
/* 1.272 — Hilal completed his 2 m rule literally (2026-12-16 22:10):
   «وعند الرجوع في محيط مترين يتحول السهم من اصفر الى اخضر» — on
   returning within the 2 m perimeter the arrow turns yellow->green.
   With his standing rule: inside 2 m green fixed + map does not
   rotate; beyond 2 m map rotates + arrow yellow.
   Gap in 1.271: returning diagonally toward the line (deviation
   still >=17 deg) crossed back inside 2 m still yellow — the frozen
   -green branch required green already, and the deviation judge
   kept yellow. This simulation: straight (green), deviate 25 deg
   beyond 2 m (yellow, map rotates), return diagonally -30 deg
   crossing inside 2 m (must turn green at entry, map held while
   inside), continue out the other side beyond 2 m (yellow again,
   map rotates), return again +30 deg inside 2 m (green again).
   Also: starting yellow inside the corridor at a deviation must
   NOT borrow green (1.271 complaint), and walking plainly away
   crossing the corridor must not turn green. */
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
let phone=0,hidden=false;
const T={lat:22.9333,lng:57.5333};
const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>hidden,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 requestAnimationFrame:cb=>{sb.__raf.push(cb)},
 performance:{now:()=>sb.__now},L:a=>a};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
 getBearing(){return this.bearing},isZooming:()=>false};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,ptrGreenLine=null,ptrPerpAbs=null,ptrMoving=false;',
 'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,mapGreenLock=false,smHeading=null,smHeadingTs=0,greenRelSince=0,mapAway=false;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'ptrCrossTrack'),extractFn(src,'effHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<60){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
const green=()=>line.className==='mePtrLine on';
let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
let nx=0,ny=0,courseFix=null,goal=null,disp=null;
function reset(){run('ptrGreen=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;ptrGreenLine=null;ptrPerpAbs=null;lastBearingApplied=0;mapGreenLock=false;smHeading=null;greenRelSince=0;mapAway=false;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;hidden=false;phone=0;nx=0;ny=0;courseFix=null;goal=null;disp=null;
 for(const k of Object.keys(ptr))if(k!=='style'&&k!=='children')delete ptr[k];
 line.className='mePtrLine';sb.mapObj.bearing=0}
function walk(o){
 const st={e:o.e||0,n:o.n,samples:[]};
 const steps=Math.round(o.secs*10);
 for(let i=0;i<steps;i++){
  sb.__now+=100;
  const hd=(typeof o.heading==='function'?o.heading(i/10,st):o.heading)*Math.PI/180;
  const sp=o.speed==null?1.4:o.speed;
  st.e+=sp*0.1*Math.sin(hd);st.n+=sp*0.1*Math.cos(hd);
  if(i%10===0){nx=(rnd()+rnd()+rnd()-1.5)/1.5*(o.noise||0);ny=(rnd()+rnd()+rnd()-1.5)/1.5*(o.noise||0);
   goal={e:st.e+nx,n:st.n+ny}}
  if(!disp)disp={e:goal.e,n:goal.n};
  const gd=Math.hypot(goal.e-disp.e,goal.n-disp.n);
  const tau=gd<=(o.acc||5)?2.0:0.7,a=1-Math.exp(-0.1/tau);
  disp.e+=(goal.e-disp.e)*a;disp.n+=(goal.n-disp.n)*a;
  const rawLoc=off(goal.e,goal.n,o.acc||5);
  const loc=off(disp.e,disp.n,o.acc||5);
  sb.myLoc=rawLoc;sb.dispLoc=loc;
  phone=typeof o.phone==='function'?o.phone(i/10,st):o.phone;
  if(i%10===0){if(!courseFix)courseFix=rawLoc;
   else{const d=Math.hypot((rawLoc.lat-courseFix.lat)*6371000,(rawLoc.lng-courseFix.lng)*6371000*Math.cos(T.lat*Math.PI/180));
    if(d>=6){sb.gpsCourse=run('brg('+courseFix.lat+','+courseFix.lng+','+rawLoc.lat+','+rawLoc.lng+')');
      sb.gpsCourseTs=sb.__now;courseFix=rawLoc}}}
  run('applyHeadingUp()');run('updatePtr()');pump();
  st.samples.push({g:green(),perp:run('ptrPerpAbs'),b:sb.mapObj.bearing,e:st.e,n:st.n});
 }
 return st;
}
const frac=(s,a,b)=>{const x=s.slice(Math.floor(a*10),Math.floor(b*10));return x.filter(v=>v.g).length/Math.max(1,x.length)};

/* Main: straight -> deviate beyond 2m -> diagonal return inside 2m
   -> out other side -> diagonal return again. */
reset();
let st=walk({n:-500,heading:0,phone:0,secs:20,noise:2,acc:4});
ok('straight: green',frac(st.samples,10,20)>=0.9,frac(st.samples,10,20).toFixed(2));
const bStraight=sb.mapObj.bearing;
st=walk({e:st.e,n:st.n,heading:25,phone:25,secs:30,noise:2,acc:4});
const perpDev=run('ptrPerpAbs');
ok('deviate 25: beyond 2m',perpDev>3,'perp='+perpDev);
ok('beyond 2m: yellow',!green(),line.className+' perp='+perpDev);
ok('beyond 2m: map rotated',Math.abs(((sb.mapObj.bearing-bStraight+540)%360)-180)>8,
   (sb.mapObj.bearing-bStraight).toFixed(1));
// diagonal return toward line, deviation still ~30 deg
st=walk({e:st.e,n:st.n,heading:-30,phone:-30,secs:40,noise:2,acc:4});
const greenBeyond=st.samples.slice(20).filter(s=>s.g&&s.perp!=null&&s.perp>2.5).length;
ok('return: no green while still beyond 2m',greenBeyond===0,'greenBeyond='+greenBeyond);
const entry=st.samples.findIndex(s=>s.perp!=null&&s.perp<=2);
ok('return: crosses inside 2m',entry>=0,'entry='+(entry/10)+'s');
const beforeEntry=entry>=10?st.samples.slice(entry-10,entry):[];
ok('return: still yellow just before entry',beforeEntry.length&&beforeEntry.filter(s=>s.g).length<=2,beforeEntry.map(s=>(s.g?'G':'Y')+s.perp.toFixed(1)).join(' '));
const atEntry=entry>=0?st.samples.slice(entry,entry+15):[];
ok('return inside 2m: yellow->green at entry (<=1.5s)',
   atEntry.some(s=>s.g),atEntry.map(s=>(s.g?'G':'Y')+(s.perp==null?'?':s.perp.toFixed(1))).join(' '));
const inside=entry>=0?st.samples.slice(entry).filter(s=>s.perp!=null&&s.perp<=2):[];
ok('inside 2m: green held while inside',
   inside.length>10&&inside.filter(s=>s.g).length/inside.length>=0.9,
   inside.filter(s=>s.g).length+'/'+inside.length);
if(inside.length>10){
 const bIn=inside[5].b,bOut=inside[inside.length-1].b;
 ok('inside 2m: map does not rotate',
    Math.abs(((bOut-bIn+540)%360)-180)<=2,(bOut-bIn).toFixed(2));
}
// continue out the other side: already walked 16s at -30, perp should be >2 again
const perpOut=run('ptrPerpAbs');
ok('out other side beyond 2m: yellow again',perpOut>2&&!green(),
   line.className+' perp='+perpOut);
// return again diagonally +30
st=walk({e:st.e,n:st.n,heading:30,phone:30,secs:30,noise:2,acc:4});
const entry2=st.samples.findIndex(s=>s.perp!=null&&s.perp<=2);
ok('second return: crosses inside 2m',entry2>=0,'entry='+(entry2/10)+'s');
const atEntry2=entry2>=0?st.samples.slice(entry2,entry2+15):[];
ok('second return inside 2m: yellow->green at entry',
   atEntry2.some(s=>s.g),atEntry2.map(s=>(s.g?'G':'Y')+(s.perp==null?'?':s.perp.toFixed(1))).join(' '));

/* Guard: yellow from the start inside corridor at deviation —
   no borrowed green (never was beyond 2m). */
reset();
st=walk({n:-500,heading:0,phone:0,secs:20,noise:1,acc:4});
st=walk({e:st.e,n:st.n,heading:35,phone:35,secs:2,noise:1,acc:4});
ok('deviating inside 2m from green: green unchanged (his rule)',green(),line.className+' perp='+run('ptrPerpAbs'));

/* Guard: walking plainly away crossing corridor: no green. */
reset();
st=walk({n:-500,heading:0,phone:0,secs:20,noise:2,acc:4});
st=walk({e:st.e,n:st.n,heading:25,phone:25,secs:30,noise:2,acc:4});
st=walk({e:st.e,n:st.n,heading:180,phone:180,secs:10,noise:2,acc:4});
ok('walking away: yellow, no corridor green',!green(),line.className);

/* Beyond 2m walking parallel (never returns): stays yellow —
   green only on return inside 2m (or straight at the pin). */
reset();
st=walk({n:-500,heading:0,phone:0,secs:20,noise:2,acc:4});
st=walk({e:st.e,n:st.n,heading:25,phone:25,secs:30,noise:2,acc:4});
st=walk({e:st.e,n:st.n,heading:0,phone:0,secs:25,noise:2,acc:4});
ok('beyond 2m parallel, no return: stays yellow',!green()&&run('ptrPerpAbs')>2,
   line.className+' perp='+run('ptrPerpAbs'));

/* Beyond 2m straight AT the pin: yellow while beyond (his rule,
   no exception), green on the return inside 2m near the pin. */
reset();
st=walk({n:-200,heading:0,phone:0,secs:10,noise:2,acc:4});
st=walk({e:st.e,n:st.n,heading:25,phone:25,secs:20,noise:2,acc:4});
const atPin=(t,st2)=>Math.atan2(-st2.e,-st2.n)*180/Math.PI;
st=walk({e:st.e,n:st.n,heading:atPin,phone:atPin,secs:110,noise:2,acc:4});
const midBeyond=st.samples.slice(200,300).filter(s=>s.perp!=null&&s.perp>2.5);
ok('straight at pin beyond 2m: yellow while beyond',
   midBeyond.length>50&&midBeyond.filter(s=>s.g).length===0,
   midBeyond.filter(s=>s.g).length+'/'+midBeyond.length);
const entry3=st.samples.findIndex(s=>s.perp!=null&&s.perp<=2);
ok('straight at pin: green on return inside 2m',
   entry3>=0&&st.samples.slice(entry3,entry3+15).some(s=>s.g),
   'entry='+(entry3/10)+'s');

/* Version pins */
ok('APP_VERSION 1.272',src.includes("APP_VERSION='1.272'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.272 vc273',man.includes('versionName="1.272"')&&man.includes('versionCode="273"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.272.apk',bsh.includes('guardian-1.272.apk'));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
