'use strict';
/* 1.304 — Hilal field video: on deviation the map spins a full turn around the pin (pin travels right/left/up/down the screen, remaining ~500 m, compass swings 65 -> 300 -> 80) and the arrow exaggerates, then green returns on straightening. One final solution: no full spin, no counter-rotation, no exaggeration on a small deviation.
   One signed deviation number drives colour, arrow and map:
   map bearing = pin bearing + signed deviation, arrow screen =
   -signed deviation same frame. No raw phone-front map chase
   (swing exaggeration), no arrow glide lag (counter-rotation).
   Original corridor context: the arrow does not stay green, it moves a lot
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
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,dispWalking=false,ptrLockBrg=null,ptrDevSigned=null;',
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
  const gd=(o.freezeDisp&&t>=15)?0:Math.hypot(goal.e-disp.e,goal.n-disp.n);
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
const near=(a,b,t)=>Math.abs(a-b)<=t;
/* video: small deviation, compass swings 65 -> 300 -> 80 (pin bearing ~0) */
st=walk({heading:t=>t<15?0:15,phone:t=>t<15?0:(t<20?65:(t<25?300:80)),dist:500,secs:45});
let bSeg=st.bearings.slice(150),aSeg=st.arrow.slice(150);
console.log('MEASURE video-swing bearing range '+(Math.max(...bSeg)-Math.min(...bSeg)).toFixed(1)+' max|b| '+Math.max(...bSeg.map(Math.abs)).toFixed(1)+' max|a| '+Math.max(...aSeg.map(Math.abs)).toFixed(1));
ok('video compass swing 65/300/80 on dev15: no full spin, map |bearing|<=40',Math.max(...bSeg.map(Math.abs))<=40,Math.max(...bSeg.map(Math.abs)).toFixed(1));
ok('video compass swing: arrow not exaggerated |arrow|<=40',Math.max(...aSeg.map(Math.abs))<=40,Math.max(...aSeg.map(Math.abs)).toFixed(1));
/* video worst case: displayed trail stalls (no travel witnesses) while
   walking detector stays on and compass swings 65 -> 300 -> 80 */
st=walk({heading:t=>t<15?0:15,phone:t=>t<15?0:(t<20?65:(t<25?300:80)),dist:500,secs:45,freezeDisp:true});
bSeg=st.bearings.slice(150);aSeg=st.arrow.slice(150);
console.log('MEASURE stalled-trail swing bearing range '+(Math.max(...bSeg)-Math.min(...bSeg)).toFixed(1)+' max|b| '+Math.max(...bSeg.map(Math.abs)).toFixed(1));
ok('stalled trail + compass swing: no full spin |b|<=40',Math.max(...bSeg.map(Math.abs))<=40,Math.max(...bSeg.map(Math.abs)).toFixed(1));
ok('stalled trail + compass swing: arrow |a|<=40',Math.max(...aSeg.map(Math.abs))<=40,Math.max(...aSeg.map(Math.abs)).toFixed(1));
/* compass settled wildly wrong while walking a small deviation */
st=walk({heading:t=>t<15?0:15,phone:t=>t<15?0:200,dist:500,secs:40});
bSeg=st.bearings.slice(200);aSeg=st.arrow.slice(200);
console.log('MEASURE compass200 bearing@35='+st.bearings[350].toFixed(1)+' arrow@35='+st.arrow[350].toFixed(1));
ok('compass 200 on dev15 walk: map stays near true deviation |b|<=40',Math.max(...bSeg.map(Math.abs))<=40,Math.max(...bSeg.map(Math.abs)).toFixed(1));
/* travel witnesses absent (slow/stalled trail) but walking detector on:
   simulated by huge fix noise freezing displayed trail progress is hard in
   harness; instead phone-only swing while speed is real but course stale is
   covered above. Normal deviation still rotates truly. */
for(const dev of [15,30,-20]){
 st=walk({heading:t=>t<15?0:dev,phone:t=>t<15?0:dev,secs:35});
 const b=st.bearings[300],a=st.arrow[300];
 console.log('MEASURE dev'+dev+' bearing@30='+b.toFixed(1)+' arrow@30='+a.toFixed(1));
 ok('dev '+dev+': map bearing = true deviation +-6',near(b,dev,6),b.toFixed(1));
 ok('dev '+dev+': arrow = -true deviation +-6, together',near(a,-dev,6)&&Math.abs(a+b)<=2,a.toFixed(1));
}
/* phone swing +-35 on small deviation */
st=walk({heading:t=>t<15?0:15,phone:t=>(t<15?0:15)+35*Math.sin(t*2.2),secs:45});
bSeg=st.bearings.slice(250);aSeg=st.arrow.slice(250);
ok('swing +-35 on dev15: map range <=8deg',Math.max(...bSeg)-Math.min(...bSeg)<=8,(Math.max(...bSeg)-Math.min(...bSeg)).toFixed(1));
ok('swing +-35 on dev15: arrow range <=8deg',Math.max(...aSeg)-Math.min(...aSeg)<=8,(Math.max(...aSeg)-Math.min(...aSeg)).toFixed(1));
/* straight green fixed, return green pin-up */
st=walk({heading:0,phone:t=>18+20*Math.sin(t*2.2),secs:60});
ok('straight swing+offset: green fixed >=0.98',frac(st.samples,10,60)>=0.98,frac(st.samples,10,60).toFixed(2));
st=walk({heading:t=>t<15?0:(t<20?30:(t<25.2?-30:0)),phone:t=>t<15?0:(t<20?30:(t<25.2?-30:0)),secs:45});
ok('return: green fixed again, map back pin-up',frac(st.samples,32,45)>=0.95&&Math.abs(st.bearings[440])<=6,frac(st.samples,32,45).toFixed(2)+'/b'+st.bearings[440].toFixed(1));
/* sitting turned: frozen */
st=walk({heading:0,phone:t=>t<10?0:30,secs:30,speed:0,noise:1});
ok('sitting turned: yellow, map frozen pin-up',frac(st.samples,15,30)===0&&Math.abs(st.bearings[290])<3,frac(st.samples,15,30).toFixed(2)+'/b'+st.bearings[290].toFixed(1));
/* walking away: travel-confirmed, pin behind (map ~180) preserved */
st=walk({heading:t=>t<15?0:180,phone:t=>t<15?0:180,secs:40});
console.log('MEASURE away bearing@35='+st.bearings[350].toFixed(1));
ok('walking away: yellow, map turned with him |b|>120',frac(st.samples,25,40)===0&&Math.abs(st.bearings[350])>120,frac(st.samples,25,40).toFixed(2)+'/b'+st.bearings[350].toFixed(1));
/* near deviation */
st=walk({heading:t=>t<15?0:30,phone:t=>t<15?0:30,dist:80,secs:35});
ok('near 80m dev30: map/arrow true deviation, together',near(st.bearings[220],30,10)&&Math.abs(st.arrow[220]+st.bearings[220])<=6,st.bearings[220].toFixed(1)+'/'+st.arrow[220].toFixed(1));

ok('APP_VERSION 1.304',src.includes("APP_VERSION='1.304'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.304 vc305',man.includes('versionName="1.304"')&&man.includes('versionCode="305"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.304.apk',bsh.includes('guardian-1.304.apk'));
ok('one signed deviation drives map (tb+ptrDevSigned)',src.includes('tb+(typeof ptrDevSigned')&&!src.includes('globalThis.ptrDevSigned='));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
