'use strict';
/* 1.308 — Hilal: walking very good but green of arrow+line does
   not stay green; then: sitting/walking lost, map does not head
   with the pin (yellow slanted line, 505 m). Fix together: map
   heads with the pin when straight (green), sitting and walking;
   deviated, map with phone front and arrow to pin counter (his
   1.305 rule); walking fast-yellow needs travel corroboration
   (phone swing alone yellowed a straight walk, green 0.69);
   walking base yellow 21 (GPS chord noise spikes ~19-20);
   corridor exit at his literal 1.5 m; gyro gate re-anchors when
   compass+game both stable 4.5 s (anchor taken during magnetic
   disturbance held the map slanted forever). Still-phone map
   stability (1.307) must not break. */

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
 run('headAnchor=null;gameAnchor=null;gatedHeading=null;gameAz=null;gameAzTs=0;headStableVal=null;headStableSince=0;gameStableVal=null;gameStableSince=0;azNative=null;ptrGreen=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;dispWalking=false;lastBearingApplied=0;smHeading=null;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;bearingAnimN=0;ptrLockBrg=null;');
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
const trans=(s,a,b)=>{let n=0;for(let i=Math.floor(a*10)+1;i<Math.floor(b*10);i++)if(s[i]!==s[i-1])n++;return n};
/* sitting straight: map heads with pin, arrow+line green up */
st=walk({heading:0,phone:0,secs:30,speed:0,noise:1});
console.log('MEASURE sit straight b@20='+st.bearings[200].toFixed(1)+' a='+st.arrow[200].toFixed(1)+' green='+frac(st.samples,10,30).toFixed(2));
ok('sitting straight: map pin-up, arrow up, green',Math.abs(st.bearings[200])<=2&&Math.abs(st.arrow[200])<=2&&frac(st.samples,10,30)>=0.98);
/* sitting turn away and return */
st=walk({heading:0,phone:t=>t<10?0:(t<11?30*(t-10):(t<20?30:(t<21?30-30*(t-20):0))),secs:35,speed:0,noise:1});
console.log('MEASURE sit turn b@15='+st.bearings[150].toFixed(1)+' a='+st.arrow[150].toFixed(1)+' return b@30='+st.bearings[300].toFixed(1)+' green25-35='+frac(st.samples,25,35).toFixed(2));
ok('sitting turned: yellow, map with phone front, arrow to pin counter',
  frac(st.samples,15,20)===0&&near(st.bearings[150],30,4)&&near(st.arrow[150],-30,4));
ok('sitting return straight: map heads with pin again, green',
  Math.abs(st.bearings[300])<=2.5&&frac(st.samples,25,35)>=0.98,st.bearings[300].toFixed(1));
/* walking straight, phone swing: green stable, map pin-up stable */
st=walk({heading:0,phone:t=>21*Math.sin(t*Math.PI),secs:45});
console.log('MEASURE walk swing mapRange20-45='+range(st.bearings,20,45).toFixed(1)+' green='+frac(st.samples,10,45).toFixed(2));
ok('walking straight swing: green stable >=0.98',frac(st.samples,10,45)>=0.98,frac(st.samples,10,45).toFixed(2));
ok('walking straight: map heads with pin, range<=3deg',range(st.bearings,20,45)<=3,range(st.bearings,20,45).toFixed(1));
/* slow arm swing +-35: the measured green killer */
st=walk({heading:0,phone:t=>35*Math.sin(t*1.4),secs:60});
console.log('MEASURE slow swing35 green='+frac(st.samples,10,60).toFixed(2)+' trans='+trans(st.samples,10,60));
ok('walking straight slow swing35: green >=0.90 (was 0.69)',frac(st.samples,10,60)>=0.90,frac(st.samples,10,60).toFixed(2));
/* GPS noise stress straight */
st=walk({heading:0,phone:t=>21*Math.sin(t*Math.PI),noise:5,seed:42,secs:60});
console.log('MEASURE nz5 green='+frac(st.samples,10,60).toFixed(2));
ok('walking straight nz5: green >=0.95',frac(st.samples,10,60)>=0.95,frac(st.samples,10,60).toFixed(2));
/* real deviation: yellow without delay, both sides */
for(const d of [30,-30,20,-20]){
 st=walk({heading:t=>t<15?0:d,phone:t=>t<15?0:d,secs:40});
 const y=yellowSustained(st.samples,15);
 console.log('MEASURE dev'+d+' yellow@'+y.toFixed(1));
 ok('deviation '+d+': yellow within 2.6s, stays yellow',y<=17.6&&frac(st.samples,30,40)===0,y.toFixed(1));
}
/* walking deviation then return: map pin-up again */
st=walk({heading:t=>t<15?0:(t<25?30:0),phone:t=>t<15?0:(t<16?30*(t-15):(t<25?30:(t<26?30-30*(t-25):0))),secs:45});
console.log('MEASURE walk dev b@22='+st.bearings[220].toFixed(1)+' return b@40='+st.bearings[400].toFixed(1)+' green35-45='+frac(st.samples,35,45).toFixed(2));
ok('walking deviated: map with phone front ~30, arrow to pin',
  near(st.bearings[220],30,5)&&near(st.arrow[220],-30,5));
ok('walking return straight: map heads with pin, green stable',
  Math.abs(st.bearings[400])<=2.5&&frac(st.samples,35,45)>=0.95,st.bearings[400].toFixed(1));
/* shallow drift + phone-at-pin deviation still yellow */
st=walk({heading:t=>t<15?0:10,phone:t=>t<15?0:10,secs:45});
ok('shallow +10: yellow by corridor exit, stays yellow',
  yellowSustained(st.samples,15)<=23.5&&frac(st.samples,35,45)<=0.1,yellowSustained(st.samples,15).toFixed(1));
st=walk({heading:t=>t<15?0:30,phone:0,secs:40});
ok('dev30 phone at pin: yellow, stays yellow',
  yellowSustained(st.samples,15)<=20.5&&frac(st.samples,30,40)===0,yellowSustained(st.samples,15).toFixed(1));
/* still phone: 1.307 video must not break */
const seq=[80,135,210,213,216,216,216,162,109,86,86,215,215,216,216];
const vid=t=>{if(t<5)return 80;const x=t-5,i=Math.min(seq.length-2,Math.floor(x)),f=x-i;return seq[i]+(seq[i+1]-seq[i])*f};
st=walk({heading:0,phone:vid,game:280,secs:25,speed:0,noise:1});
console.log('MEASURE still video mapRange5-20='+range(st.bearings,5,20).toFixed(1));
ok('still phone video: map does not rotate alone range<=14',range(st.bearings,5,20)<=14,range(st.bearings,5,20).toFixed(1));
st=walk({heading:0,phone:vid,game:280,secs:25,speed:0,noise:1,navKind:'w'});
ok('signal map still phone: map stable range<=14',range(st.bearings,5,20)<=14,range(st.bearings,5,20).toFixed(1));
/* anchor taken during disturbance, compass settles true facing pin */
st=walk({heading:0,phone:t=>t<3?216:0,game:280,secs:30,speed:0,noise:1});
console.log('MEASURE disturbed anchor b@15='+st.bearings[150].toFixed(1)+' a@15='+st.arrow[150].toFixed(1)+' green20-30='+frac(st.samples,20,30).toFixed(2));
ok('disturbed anchor settles: map heads with pin, green (was slanted forever)',
  Math.abs(st.bearings[150])<=3&&frac(st.samples,20,30)>=0.98,st.bearings[150].toFixed(1));
ok('APP_VERSION 1.308',src.includes("APP_VERSION='1.308'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.308 vc309',man.includes('versionName="1.308"')&&man.includes('versionCode="309"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.308.apk',bsh.includes('guardian-1.308.apk'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
