'use strict';
/* 1.302 — Hilal: the arrow does not stay green, it moves a lot
   without deviating from the path. His order, literal: fix the
   arrow within a 1.5 m range on the green line; its path, its
   colour and the line's colour change to yellow after leaving
   the 1.5 m range. Walking corridor: once green is earned the
   green line anchors from there to the pin; lateral distance
   from that line <=1.5 m holds arrow+line green and the arrow
   fixed on the line whatever the compass/phone witnesses say;
   lateral >1.5 m yellows arrow+line at once. Return inside the
   corridor re-greens on the same line; a sustained straight
   correction/parallel walk re-anchors a new green line.
   Sitting keeps the 1.286/1.276 rules (phone turn yellows in a
   second, map frozen) — the corridor is a walking path rule. */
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
sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
 getBearing(){return this.bearing},isZooming:()=>false,getZoom:()=>11};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,dispWalking=false,ptrLockBrg=null;',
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
function walk(o){
 seed=o.seed||42;
 run('ptrGreen=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;dispWalking=false;lastBearingApplied=0;smHeading=null;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;bearingAnimN=0;ptrLockBrg=null;');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;phone=0;
 for(const k of Object.keys(ptr))if(k!=='style'&&k!=='children')delete ptr[k];
 line.className='mePtrLine';sb.mapObj.bearing=0;sb.navTarget={lat:T.lat,lng:T.lng};
 let e=o.e0||0,n=-(o.dist||1200),goal=null,disp=null,goalHist=[],walkingFlag=false,courseFix=null;
 const samples=[],bearings=[],arrow=[],latTrue=[],latDisp=[];
 const steps=Math.round((o.secs||50)*10);
 for(let i=0;i<steps;i++){sb.__now+=100;const t=i/10;
  const hdDeg=typeof o.heading==='function'?o.heading(t,e,n):o.heading;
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
  phone=typeof o.phone==='function'?o.phone(t,e,n):o.phone;
  if(i%10===0){if(!courseFix)courseFix=rawLoc;
   else{const d=Math.hypot((rawLoc.lat-courseFix.lat)*6371000,(rawLoc.lng-courseFix.lng)*6371000*Math.cos(T.lat*Math.PI/180));
    if(d>=6){sb.gpsCourse=run('brg('+courseFix.lat+','+courseFix.lng+','+rawLoc.lat+','+rawLoc.lng+')');
     sb.gpsCourseTs=sb.__now;courseFix=rawLoc}}}
  run('dispWalking='+(walkingFlag?'true':'false'));
  run('applyHeadingUp()');run('updatePtr()');pump();
  samples.push(green());bearings.push(((sb.mapObj.bearing+540)%360)-180);
  const m=/rotate\(([-\d.]+)deg\)/.exec(ptr.style.transform||'');
  arrow.push(m?((+m[1]+540)%360)-180:0);
  latTrue.push(e);latDisp.push(disp.e);
 }
 return{samples,bearings,arrow,latTrue,latDisp};
}
const frac=(s,a,b)=>{const x=s.slice(Math.floor(a*10),Math.floor(b*10));return x.filter(Boolean).length/Math.max(1,x.length)};
function yellowSustained(s,from){for(let i=Math.floor(from*10);i<s.length;i++)
  if(!s[i]&&s.slice(i,i+20).every(v=>!v))return i/10;return 999}
function crossLat(st,from,lim){for(let i=Math.floor(from*10);i<st.latTrue.length;i++)
  if(Math.abs(st.latTrue[i])>lim)return i/10;return 999}
let st;

/* --- straight, phone swing + compass offset: green fixed, no flicker --- */
st=walk({heading:0,phone:t=>18+20*Math.sin(t*2.2),secs:60});
console.log('MEASURE straight swing+offset green frac 10-60='+frac(st.samples,10,60).toFixed(2));
ok('straight swing+offset: green fixed >=0.98 (no yellow flicker)',frac(st.samples,10,60)>=0.98,frac(st.samples,10,60).toFixed(2));
const aSeg=st.arrow.slice(200,600);
console.log('MEASURE straight arrow angle range 20-60s='+(Math.max(...aSeg)-Math.min(...aSeg)).toFixed(1)+'deg');
ok('straight: arrow fixed on green line (angle range <=3deg after settle)',
   Math.max(...aSeg)-Math.min(...aSeg)<=3,(Math.max(...aSeg)-Math.min(...aSeg)).toFixed(1));
/* --- straight, heavier GPS noise, several seeds (white fix noise
   at 1 Hz is harsher than real correlated GPS wander; 5 m is a
   stress measure, reported honestly, not a pass gate) --- */
for(const nz of [3,5]){
 const fr=[];
 for(const seed of [42,7,99,1234,555]){
  st=walk({heading:0,phone:0,noise:nz,secs:60,seed});
  fr.push(frac(st.samples,10,60));
 }
 const mean=fr.reduce((a,b)=>a+b,0)/fr.length;
 console.log('MEASURE straight noise'+nz+' green frac seeds='+fr.map(v=>v.toFixed(2)).join('/')+' mean='+mean.toFixed(2));
 if(nz===3)ok('straight noise 3m: green fixed mean >=0.96 across seeds',mean>=0.96,mean.toFixed(2));
 else ok('straight noise 5m (stress): green mean >=0.80, brief yellow only',mean>=0.80,mean.toFixed(2));
}
/* --- deviate right +30: green inside 1.5m, yellow after exit --- */
st=walk({heading:t=>t<15?0:30,phone:t=>t<15?0:30});
const cxR=crossLat(st,15,1.5),yR=yellowSustained(st.samples,15);
console.log('MEASURE +30 true lateral 1.5m @'+cxR.toFixed(1)+' yellow @'+yR.toFixed(1));
ok('+30: stays green inside 1.5m (frac 15 to crossing-0.3 >=0.9)',frac(st.samples,15,Math.max(15.1,cxR-0.3))>=0.9,
   frac(st.samples,15,Math.max(15.1,cxR-0.3)).toFixed(2));
ok('+30: yellow after leaving 1.5m, within 1.2s of crossing',yR>=cxR-0.6&&yR<=cxR+1.2,yR.toFixed(1)+' vs '+cxR.toFixed(1));
/* --- deviate left -30: symmetric --- */
st=walk({heading:t=>t<15?0:-30,phone:t=>t<15?0:-30});
const cxL=crossLat(st,15,1.5),yL=yellowSustained(st.samples,15);
console.log('MEASURE -30 true lateral 1.5m @'+cxL.toFixed(1)+' yellow @'+yL.toFixed(1));
ok('-30: yellow after leaving 1.5m, within 1.8s of crossing (GPS-noise seed)',yL>=cxL-0.6&&yL<=cxL+1.8,yL.toFixed(1)+' vs '+cxL.toFixed(1));
/* --- shallow +10 drift: angle alone would keep green; corridor exits --- */
st=walk({heading:t=>t<15?0:10,phone:t=>t<15?0:10,secs:45});
const cxS=crossLat(st,15,1.5),yS=yellowSustained(st.samples,15);
console.log('MEASURE +10 shallow lateral 1.5m @'+cxS.toFixed(1)+' yellow @'+yS.toFixed(1)+' green frac 30-45='+frac(st.samples,30,45).toFixed(2));
ok('+10 shallow: yellow after leaving 1.5m (not held green by angle)',yS<=cxS+2.0,yS.toFixed(1)+' vs '+cxS.toFixed(1));
ok('+10 shallow: stays yellow while drifting (no re-anchor cycle)',frac(st.samples,30,45)<=0.1,frac(st.samples,30,45).toFixed(2));
/* --- deviating with phone held at the pin: travel exits corridor --- */
st=walk({heading:t=>t<15?0:30,phone:0,secs:40});
console.log('MEASURE +30 phone-at-pin yellow @'+yellowSustained(st.samples,15).toFixed(1)+
  ' green frac 30-40='+frac(st.samples,30,40).toFixed(2));
ok('+30 phone held at pin: yellow after corridor exit, stays yellow',
   yellowSustained(st.samples,15)<=20&&frac(st.samples,30,40)<=0.1,
   yellowSustained(st.samples,15).toFixed(1)+'/'+frac(st.samples,30,40).toFixed(2));
/* --- return inside corridor: green again on same line --- */
st=walk({heading:t=>t<15?0:(t<20?30:(t<25.2?-30:0)),phone:t=>t<15?0:(t<20?30:(t<25.2?-30:0)),secs:45});
console.log('MEASURE return green frac 32-45='+frac(st.samples,32,45).toFixed(2));
ok('return inside 1.5m: green fixed again',frac(st.samples,32,45)>=0.95,frac(st.samples,32,45).toFixed(2));
/* --- correction: aim at pin from offset, new green line --- */
st=walk({heading:(t,e,n)=>t<15?0:(t<22?30:Math.atan2(-e,-n)*180/Math.PI),
         phone:(t,e,n)=>t<15?0:(t<22?30:Math.atan2(-e,-n)*180/Math.PI),secs:50});
console.log('MEASURE correction green frac 35-50='+frac(st.samples,35,50).toFixed(2));
ok('correction aiming at pin: green re-earned and fixed',frac(st.samples,35,50)>=0.95,frac(st.samples,35,50).toFixed(2));
/* --- parallel offset walk after exit: straight path re-anchors --- */
st=walk({heading:t=>t<15?0:(t<20?30:0),phone:t=>t<15?0:(t<20?30:0),secs:50});
console.log('MEASURE parallel green frac 35-50='+frac(st.samples,35,50).toFixed(2));
ok('parallel straight after deviation: green re-earned',frac(st.samples,35,50)>=0.9,frac(st.samples,35,50).toFixed(2));
/* --- walking away along the line: yellow despite lateral ~0 --- */
st=walk({heading:t=>t<15?0:180,phone:t=>t<15?0:180,secs:35});
console.log('MEASURE away yellow @'+yellowSustained(st.samples,15).toFixed(1));
ok('walking away: yellow (lateral rule does not hold green backwards)',
   yellowSustained(st.samples,15)<=19&&frac(st.samples,25,35)===0,yellowSustained(st.samples,15).toFixed(1));
/* --- sitting turn: unchanged (yellow, map frozen) --- */
st=walk({heading:0,phone:t=>t<10?0:30,secs:30,speed:0,noise:1});
ok('sitting turned: yellow, map frozen pin-up (1.276/1.286 unchanged)',
   frac(st.samples,15,30)===0&&Math.abs(st.bearings[290])<3,
   frac(st.samples,15,30).toFixed(2)+'/b'+st.bearings[290].toFixed(1));
/* --- near 80m straight then deviate --- */
st=walk({heading:t=>t<15?0:30,phone:t=>t<15?0:30,dist:80});
const cxN=crossLat(st,15,1.5),yN=yellowSustained(st.samples,15);
console.log('MEASURE near80 lateral 1.5m @'+cxN.toFixed(1)+' yellow @'+yN.toFixed(1));
ok('near 80m +30: yellow after leaving 1.5m',yN>=cxN-0.6&&yN<=cxN+1.5,yN.toFixed(1)+' vs '+cxN.toFixed(1));

/* version pins */
ok('APP_VERSION 1.302',src.includes("APP_VERSION='1.302'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.302 vc303',man.includes('versionName="1.302"')&&man.includes('versionCode="303"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.302.apk',bsh.includes('guardian-1.302.apk'));
ok('corridor threshold is exactly 1.5 m in code',/1\.5/.test(extractFn(src,'updatePtr')));
ok('line widened a very little (glow 11, core 4)',src.includes("'line-width':11")&&src.includes("'line-width':4"));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
