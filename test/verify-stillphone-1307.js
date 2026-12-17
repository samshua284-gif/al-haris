'use strict';
/* 1.306 — Hilal field: sitting arrow does not point correct direction (yellow line slanted, arrow not to pin); walking video map unstable swinging with compass 54-96. His solution stays (map rotates with phone front, arrow to pin counter), but stable. Hilal suspected sitting-mode restriction: checked — stationary branch froze desired pin-up sitting and bearing frames rotated map without re-aiming arrow; restriction deleted whole, one identical sitting/walking rule, arrow re-aims same frame after every bearing write, actual map bearing judged not stale applied value. Walking stability: tau0.9 + band3 + 600ms proof small errors, large turns bypass. (1304 context:)  on deviation the map spins a full turn around the pin (pin travels right/left/up/down the screen, remaining ~500 m, compass swings 65 -> 300 -> 80) and the arrow exaggerates, then green returns on straightening. One final solution: no full spin, no counter-rotation, no exaggeration on a small deviation.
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
const sb={console,azNative:null,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>sb.azNative,navTargetHidden:()=>false,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 requestAnimationFrame:cb=>{sb.__raf.push(cb)},
 performance:{now:()=>sb.__now},L:a=>a};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
 getBearing(){return this.bearing},isZooming:()=>false,getZoom:()=>11};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,dispWalking=false,ptrLockBrg=null,ptrDevSigned=null;',
 'let azNative=null,azNativeTs=0;let window={};let scheduleAzRender=()=>{};let navKind="place",journeyPin=null;let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'effHeading'),
 (src.includes('/*1307 gate start*/')?src.slice(src.indexOf('/*1307 gate start*/'),src.indexOf('/*1307 gate end*/')):'let gameAz=null,gameAzTs=0,headAnchor=null,gameAnchor=null,gatedHeading=null,headStableVal=null,headStableSince=0;window.__onGameAz=()=>{};window.__onAz=a=>{azNative=+a;azNativeTs=Date.now()}'),extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),
 extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<60){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
const green=()=>line.className==='mePtrLine on';
let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
function walk(o){
 seed=o.seed||42;
 run('headAnchor=null;gameAnchor=null;gatedHeading=null;gameAz=null;gameAzTs=0;headStableVal=null;azNative=null;ptrGreen=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;dispWalking=false;lastBearingApplied=0;smHeading=null;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;bearingAnimN=0;ptrLockBrg=null;');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;phone=0;run('navKind="'+(o.navKind||'place')+'"');if(o.noTarget){sb.navTarget=null;run('navTarget=null')}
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
  const compass=phone; const game=o.game?(typeof o.game==='function'?o.game(t,e,n):o.game):200+compass;
  if(!o.noGame)run('window.__onGameAz('+game+')');
  run('window.__onAz('+compass+')'); sb.azNative=run('azNative');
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
const range=(a,x,y)=>{const v=a.slice(x*10,y*10);return Math.max(...v)-Math.min(...v)};
/* Hilal video sequence per second: 80,135,210,213,216,216,216,162,109,86,86,215,215,216,216
   phone still: game azimuth constant. Start after 5s stable at 80. */
const seq=[80,135,210,213,216,216,216,162,109,86,86,215,215,216,216];
const vid=t=>{if(t<5)return 80;const x=t-5,i=Math.min(seq.length-2,Math.floor(x)),f=x-i;return seq[i]+(seq[i+1]-seq[i])*f};
st=walk({heading:0,phone:vid,game:280,secs:25,speed:0,noise:1});
console.log('MEASURE video map range 5-20s='+range(st.bearings,5,20).toFixed(1)+' b@6='+st.bearings[60].toFixed(1)+' b@12='+st.bearings[120].toFixed(1)+' a@12='+st.arrow[120].toFixed(1));
ok('video sitting still: map does not rotate alone range<=14deg (was ~130)',range(st.bearings,5,20)<=14,range(st.bearings,5,20).toFixed(1));
let worstV=0;for(let i=50;i<200;i++)worstV=Math.max(worstV,Math.abs(((st.arrow[i]+st.bearings[i]+540)%360)-180));
ok('video: arrow to pin counter to map |a+b|<=3',worstV<=3,worstV.toFixed(1));
/* sitting real turn 30: game tracks compass */
st=walk({heading:0,phone:t=>t<10?0:(t<11?30*(t-10):30),secs:30,speed:0,noise:1});
console.log('MEASURE real turn b@15='+st.bearings[150].toFixed(1)+' a@15='+st.arrow[150].toFixed(1));
ok('sitting real turn: map with phone front ~30',near(st.bearings[150],30,4),st.bearings[150].toFixed(1));
ok('sitting real turn: arrow to pin ~-30',near(st.arrow[150],-30,4),st.arrow[150].toFixed(1));
/* sitting real turn -30 */
st=walk({heading:0,phone:t=>t<10?0:(t<11?-30*(t-10):-30),secs:30,speed:0,noise:1});
ok('sitting real turn -30: map-30 arrow+30',near(st.bearings[150],-30,4)&&near(st.arrow[150],30,4),st.bearings[150].toFixed(1)+'/'+st.arrow[150].toFixed(1));
/* walking swing, game tracks */
st=walk({heading:0,phone:t=>21*Math.sin(t*Math.PI),secs:45});
console.log('MEASURE swing map range 20-45s='+range(st.bearings,20,45).toFixed(1));
ok('walking swing +-21: map stable range<=10',range(st.bearings,20,45)<=10,range(st.bearings,20,45).toFixed(1));
/* walking deviation 30 real */
st=walk({heading:t=>t<15?0:30,phone:t=>t<15?0:(t<16?30*(t-15):30),secs:40});
ok('walking dev30: settled map30 arrow-30',near(st.bearings[250],30,4)&&near(st.arrow[250],-30,4),st.bearings[250].toFixed(1)+'/'+st.arrow[250].toFixed(1));
/* walking straight, magnetic slew only: game = swing only */
st=walk({heading:0,phone:t=>21*Math.sin(t*Math.PI)+(t<20?0:(t<22?65*(t-20):130)),game:t=>200+21*Math.sin(t*Math.PI),secs:45});
console.log('MEASURE walking magnetic slew map range 20-45s='+range(st.bearings,20,45).toFixed(1));
ok('walking magnetic slew: map stable range<=16',range(st.bearings,20,45)<=16,range(st.bearings,20,45).toFixed(1));
/* straight green */
st=walk({heading:0,phone:0,secs:40});
ok('straight: map pin-up arrow up green',Math.abs(st.bearings[300])<=3&&Math.abs(st.arrow[300])<=3&&frac(st.samples,10,40)>=0.98,
 st.bearings[300].toFixed(1)+'/'+st.arrow[300].toFixed(1)+'/'+frac(st.samples,10,40).toFixed(2));
/* no game sensor fallback: real turn still works raw */
st=walk({heading:0,phone:t=>t<10?0:30,noGame:true,secs:30,speed:0,noise:1});
ok('no game sensor: fallback map rotates ~30',near(st.bearings[180],30,5),st.bearings[180].toFixed(1));
ok('APP_VERSION 1.307',src.includes("APP_VERSION='1.307'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.307 vc308',man.includes('versionName="1.307"')&&man.includes('versionCode="308"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.307.apk',bsh.includes('guardian-1.307.apk'));
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
ok('native game rotation vector pushed',java.includes('TYPE_GAME_ROTATION_VECTOR')&&java.includes('__onGameAz'));
/* Hilal order: fix in ALL modes, including signal map. Gate sits
   at the heading source (phoneHeading), so pin, signal (kind w),
   journey, no-target heading-up, compass dial and home arrows
   all read the same gated heading. */
st=walk({heading:0,phone:vid,game:280,secs:25,speed:0,noise:1,navKind:'w'});
console.log('MEASURE signal video map range 5-20s='+range(st.bearings,5,20).toFixed(1));
ok('signal map sitting still: map does not rotate alone range<=14',range(st.bearings,5,20)<=14,range(st.bearings,5,20).toFixed(1));
st=walk({heading:0,phone:vid,game:280,secs:25,speed:0,noise:1,noTarget:true});
console.log('MEASURE no-target video map range 5-20s='+range(st.bearings,5,20).toFixed(1));
ok('no-target heading-up sitting still: map stable range<=14',range(st.bearings,5,20)<=14,range(st.bearings,5,20).toFixed(1));
run('headAnchor=null;gameAnchor=null;gatedHeading=null;gameAz=null;gameAzTs=0;azNative=null');
run('window.__onGameAz(280);window.__onAz(80)');
sb.__now+=2000;run('window.__onGameAz(280);window.__onAz(80)');
run('window.__onGameAz(280);window.__onAz(216)');
ok('compass/home heading gated: azNative capped 86 (80+6)',Math.abs(run('azNative')-86)<=0.1,run('azNative'));
run('window.__onGameAz(310);window.__onAz(110)');
ok('real rotation: gated heading follows to 110',Math.abs(run('azNative')-110)<=0.1,run('azNative'));
/* Hilal asks: is the cause going to the pin from saved places or
   returning to a fixed place? Evidence: both funnel through
   openMapAt/focusPlaceAt, which set navTarget, hide/show pins and
   flyTo centre/zoom only — no bearing, heading, smHeading or
   lastBearingApplied write anywhere in those paths. Arming a
   target only makes the compass disturbance VISIBLE (phone-front
   mode); the slew itself is the sensor, any target alike. */
const oma=extractFn(src,'openMapAt'),fpa=extractFn(src,'focusPlaceAt');
ok('saved/return paths write no bearing/heading',!/(setBearing|smHeading|lastBearingApplied|azNative|heading=)/.test(oma+fpa));
ok('openMapAt flyTo carries no bearing',!/flyTo\(\{[^}]*bearing/.test(oma));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
