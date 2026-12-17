'use strict';
/* 1.305 — Hilal defined the solution: map rotates with the phone front, arrow points to the pin counter to the map rotation, literally and immediately. (1304 context:)  on deviation the map spins a full turn around the pin (pin travels right/left/up/down the screen, remaining ~500 m, compass swings 65 -> 300 -> 80) and the arrow exaggerates, then green returns on straightening. One final solution: no full spin, no counter-rotation, no exaggeration on a small deviation.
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
/* deviation: map = phone front within ~1 s, arrow = -deviation same frame */
for(const dev of [15,-15,30,-30]){
 st=walk({heading:t=>t<15?0:dev,phone:t=>t<15?0:dev,secs:35});
 console.log('TIMELINE dev'+dev+' '+[15,16,17,20,30].map(t=>t+'s:b'+st.bearings[t*10].toFixed(1)+'/a'+st.arrow[t*10].toFixed(1)).join(' '));
 ok('dev '+dev+': map at phone front +-3 by 1s after turn',near(st.bearings[160],dev,3),st.bearings[160].toFixed(1));
 ok('dev '+dev+': arrow points to pin counter to map (a=-b +-2)',near(st.arrow[160],-dev,3)&&Math.abs(st.arrow[160]+st.bearings[160])<=2,st.arrow[160].toFixed(1));
 ok('dev '+dev+': settled map=front arrow=pin at 30s',near(st.bearings[300],dev,3)&&near(st.arrow[300],-dev,3),st.bearings[300].toFixed(1)+'/'+st.arrow[300].toFixed(1));
}
/* straight: pin up, arrow up, green */
st=walk({heading:0,phone:0,secs:40});
ok('straight: map pin-up, arrow up, green fixed',Math.abs(st.bearings[300])<=2&&Math.abs(st.arrow[300])<=2&&frac(st.samples,10,40)>=0.98,
 st.bearings[300].toFixed(1)+'/'+st.arrow[300].toFixed(1)+'/'+frac(st.samples,10,40).toFixed(2));
/* return to straight: map back with phone front, arrow back up */
st=walk({heading:t=>t<15?0:(t<20?30:(t<25.2?-30:0)),phone:t=>t<15?0:(t<20?30:(t<25.2?-30:0)),secs:45});
ok('return: map back pin-up, arrow up, green',Math.abs(st.bearings[300])<=3&&Math.abs(st.arrow[300])<=3&&frac(st.samples,32,45)>=0.95,
 st.bearings[300].toFixed(1)+'/'+st.arrow[300].toFixed(1)+'/'+frac(st.samples,32,45).toFixed(2));
/* sitting turned: map turns with phone front, arrow counter-rotates to pin */
st=walk({heading:0,phone:t=>t<10?0:30,secs:30,speed:0,noise:1});
console.log('MEASURE sitting b@20='+st.bearings[200].toFixed(1)+' a@20='+st.arrow[200].toFixed(1));
ok('sitting turned 30: map=30 arrow=-30 (pin), yellow',near(st.bearings[200],30,3)&&near(st.arrow[200],-30,3)&&frac(st.samples,15,30)===0,
 st.bearings[200].toFixed(1)+'/'+st.arrow[200].toFixed(1));
/* walking away: map with phone front (180), pin/arrow behind */
st=walk({heading:t=>t<15?0:180,phone:t=>t<15?0:180,secs:40});
ok('walking away: map turned with him |b|>150, arrow to pin behind',Math.abs(st.bearings[250])>150&&Math.abs(Math.abs(st.arrow[250])-180)<=5,
 st.bearings[250].toFixed(1)+'/'+st.arrow[250].toFixed(1));
/* phone swing: map follows front, arrow always pin (a+b=pin bearing ~0) */
st=walk({heading:t=>t<15?0:15,phone:t=>(t<15?0:15)+35*Math.sin(t*2.2),secs:45});
let worst=0;for(let i=200;i<450;i++)worst=Math.max(worst,Math.abs(st.arrow[i]+st.bearings[i]));
console.log('MEASURE swing worst |a+b|='+worst.toFixed(1));
ok('phone swing: arrow always points to pin counter to map |a+b|<=3',worst<=3,worst.toFixed(1));
/* near deviation */
st=walk({heading:t=>t<15?0:30,phone:t=>t<15?0:30,dist:80,secs:35});
ok('near 80m dev30: map=front, arrow=pin',near(st.bearings[200],30,4)&&near(st.arrow[200],-30,4),st.bearings[200].toFixed(1)+'/'+st.arrow[200].toFixed(1));

ok('APP_VERSION 1.305',src.includes("APP_VERSION='1.305'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.305 vc306',man.includes('versionName="1.305"')&&man.includes('versionCode="306"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.305.apk',bsh.includes('guardian-1.305.apk'));
ok('literal phone front desired',src.includes('desired=smHeading;band=0.5;proof=0;rate=360'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
