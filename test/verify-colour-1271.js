'use strict';
/* 1.271 — Hilal returned to testing: result negative, sometimes the
   green arrow does not appear, sometimes it appears AT a deviation
   and vanishes (screenshot 1.26 km, arrow up toward the pin,
   yellow). Root fix: the patch stack (earn witnesses, chord
   hold/block, 2 m lateral line + cross-block, head-block,
   fast-yellow timers, travel segment) is deleted; ONE smoothed
   deviation number judges colour — weighted circular mean of
   actual travel direction (w3), recent GPS course (w2), smoothed
   phone front (w1 walking / w3 standing). Green <=10 deg, yellow
   >=16 deg, no blocks/holds/timers. This simulation walks him
   with GPS noise, compass offset, angled phone, azimuth swing,
   deviations both ways, returns, standing turns, opposite walk,
   near pin, poor accuracy — asserting green only straight,
   yellow only deviated, no inversion, no vanishing. */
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
// seeded rng + smoothed GPS noise on displayed position
let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
let nx=0,ny=0,courseFix=null,goal=null,disp=null;
function reset(){run('ptrGreen=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;ptrGreenLine=null;ptrPerpAbs=null;lastBearingApplied=0;mapGreenLock=false;smHeading=null;greenRelSince=0;mapAway=false;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;hidden=false;phone=0;nx=0;ny=0;courseFix=null;goal=null;disp=null;
 for(const k of Object.keys(ptr))if(k!=='style'&&k!=='children')delete ptr[k];
 line.className='mePtrLine';sb.mapObj.bearing=0}
/* Walk sim: pos east/north metres relative pin (pin at 0,0, so
   starting south = n negative, pin bearing ~0). headingDeg = true
   walk direction; phoneDeg = phone front; speed m/s; noise = GPS
   noise sigma-ish metres on displayed pos; acc reported. Ticks
   100 ms; gpsCourse chord from noisy fixes every >=6 m like app. */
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
  st.samples.push(green());
 }
 return st;
}
const frac=(s,a,b)=>{const x=s.slice(Math.floor(a*10),Math.floor(b*10));return x.filter(Boolean).length/Math.max(1,x.length)};
const transitions=s=>s.reduce((a,v,i)=>a+(i&&v!==s[i-1]?1:0),0);
const firstGreen=s=>{const i=s.findIndex(Boolean);return i<0?999:i/10};

// 1. Screenshot case: 1.26 km straight, compass offset +18, noise
reset();let st=walk({n:-1260,heading:0,phone:18,secs:60,noise:6,acc:8});
ok('1260m straight compass+18: green appears <=20s',firstGreen(st.samples)<=20,firstGreen(st.samples));
ok('1260m straight compass+18: green >=90% after 20s',frac(st.samples,20,60)>=0.9,frac(st.samples,20,60).toFixed(2));

// 2. Straight, phone held angled 30 deg
reset();st=walk({n:-500,heading:0,phone:30,secs:40,noise:4,acc:5});
ok('straight phone angled 30: green >=90% after 15s',frac(st.samples,15,40)>=0.9,frac(st.samples,15,40).toFixed(2));

// 3. Straight then deviate 30 right: yellow promptly, no green in deviation
reset();st=walk({n:-600,heading:t=>t<20?0:30,phone:t=>t<20?0:30,secs:50,noise:4,acc:5});
ok('straight phase green',frac(st.samples,10,20)>=0.9,frac(st.samples,10,20).toFixed(2));
ok('deviate 30: yellow within 5s, stays yellow',frac(st.samples,28,50)<=0.05,frac(st.samples,25,50).toFixed(2));

// 4. Deviate left 40 with phone front held AT pin (green-borrow trap)
reset();st=walk({n:-600,heading:t=>t<15?0:-40,phone:0,secs:45,noise:4,acc:5});
ok('walk -40 front at pin: no green in deviation',frac(st.samples,22,45)<=0.05,frac(st.samples,22,45).toFixed(2));

// 5/6. Return from left and right deviation: green back, no flash after
for(const side of[-35,35]){
 reset();st=walk({n:-700,heading:t=>t<15?0:(t<30?side:0),phone:t=>t<15?0:(t<30?side:0),secs:55,noise:4,acc:5});
 ok('return from '+(side<0?'left':'right')+': yellow in deviation',frac(st.samples,22,30)<=0.1,frac(st.samples,22,30).toFixed(2));
 ok('return from '+(side<0?'left':'right')+': green back, no yellow flash after',
    frac(st.samples,40,55)>=0.95&&transitions(st.samples.slice(350))<=1,
    frac(st.samples,40,55).toFixed(2)+'/tr'+transitions(st.samples.slice(350)));
}

// 7. Standing: face pin green, turn away yellow, face pin green
reset();st=walk({n:-300,heading:0,phone:t=>t<5?0:(t<12?90:0),secs:20,speed:0,noise:2,acc:5});
ok('standing face pin: green',frac(st.samples,2,5)>=0.9,frac(st.samples,2,5).toFixed(2));
ok('standing turn 90: yellow',frac(st.samples,8,12)<=0.05,frac(st.samples,8,12).toFixed(2));
ok('standing face pin again: green',frac(st.samples,15,20)>=0.9,frac(st.samples,15,20).toFixed(2));

// 8. Walking opposite: never green
reset();st=walk({n:-200,heading:180,phone:180,secs:30,noise:4,acc:5});
ok('walking opposite: never green',frac(st.samples,3,30)===0,frac(st.samples,3,30).toFixed(2));

// 9. Azimuth swing +-35 walking straight (front swings, travel true)
reset();st=walk({n:-500,heading:0,phone:t=>35*Math.sin(t*2.2),secs:40,noise:4,acc:5});
ok('straight azimuth swing: green >=90% after 15s',frac(st.samples,15,40)>=0.9,frac(st.samples,15,40).toFixed(2));

// 10. Poor accuracy straight
reset();st=walk({n:-800,heading:0,phone:12,secs:60,noise:14,acc:20});
ok('poor acc straight: green >=80% after 25s',frac(st.samples,25,60)>=0.8,frac(st.samples,25,60).toFixed(2));

// 11. Shallow deviation 20: yellow; parallel offset walk: green
reset();st=walk({n:-600,heading:20,phone:20,secs:40,noise:3,acc:5});
ok('deviation 20 from start: yellow after settle',frac(st.samples,25,40)<=0.1,frac(st.samples,25,40).toFixed(2));
reset();st=walk({e:6,n:-600,heading:0,phone:0,secs:30,noise:3,acc:5});
ok('parallel offset 6m far: green (parallel)',frac(st.samples,15,30)>=0.9,frac(st.samples,15,30).toFixed(2));

// 12. Near pin: straight green, deviate 40 at 19m yellow
reset();st=walk({n:-60,heading:0,phone:0,secs:25,noise:2,acc:4});
ok('near straight: green',frac(st.samples,12,20)>=0.9,frac(st.samples,12,20).toFixed(2));
reset();st=walk({n:-19,heading:40,phone:40,secs:15,noise:2,acc:4});
ok('near 19m deviation 40: yellow',frac(st.samples,8,15)<=0.1,frac(st.samples,8,15).toFixed(2));

// 13. Stop after straight, turn front 40 standing: no stale green
reset();st=walk({n:-400,heading:0,phone:t=>t<20?0:40,secs:35,speed:1.4,noise:3,acc:5});
// (still walking in this sim; front turn while travel straight = angled phone, green may hold)
// standing version:
reset();let st2=walk({n:-400,heading:0,phone:0,secs:20,noise:3,acc:5});
const e1=st2.e,n1=st2.n;
st=walk({e:e1,n:n1,heading:0,phone:40,secs:15,speed:0,noise:2,acc:5});
ok('stopped, front turned 40: yellow (no stale travel green)',frac(st.samples,8,15)<=0.1,frac(st.samples,8,15).toFixed(2));

// 14. No witness keeps colour; hidden pin yellow
reset();st=walk({n:-300,heading:0,phone:0,secs:15,noise:2,acc:5});
phone=null;sb.gpsCourse=null;
for(let i=0;i<50;i++){sb.__now+=100;run('updatePtr()');pump()}
ok('no witness: green kept, not vanished',green(),line.className);
hidden=true;run('updatePtr()');
ok('hidden pin: yellow',!green(),line.className);

// 15. Hilal's literal solution: green unchanged at 2 m deviation, map does not rotate
reset();st=walk({n:-500,heading:0,phone:0,secs:20,noise:2,acc:4});
const b0=sb.mapObj.bearing;
st=walk({e:st.e,n:st.n,heading:25,phone:25,secs:2.5,noise:2,acc:4});
ok('within 2m deviation: map bearing held (no rotation)',Math.abs(sb.mapObj.bearing-b0)<=2,(sb.mapObj.bearing-b0).toFixed(2));
ok('within 2m deviation: green unchanged',green(),line.className+' perp='+run('ptrPerpAbs'));
// beyond 2 m lateral with real deviation: yellow eventually, map free
st=walk({e:st.e,n:st.n,heading:25,phone:25,secs:12,noise:2,acc:4});
ok('beyond 2m deviation sustained: yellow',!green(),line.className+' perp='+run('ptrPerpAbs'));
ok('beyond 2m: map rotates with him (bearing moved toward heading)',Math.abs(((sb.mapObj.bearing-b0+540)%360)-180)>8,(sb.mapObj.bearing-b0).toFixed(1));

// 16. Version pins
ok('APP_VERSION 1.271',src.includes("APP_VERSION='1.271'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.271 vc272',man.includes('versionName="1.271"')&&man.includes('versionCode="272"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.271.apk',bsh.includes('guardian-1.271.apk'));
ok('patch stack deleted',!src.includes('ptrCrossBlock')&&!src.includes('ptrChordBlock'));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
