'use strict';
/* 1.275 — Hilal: green returns late after correcting course; his
   discovery: the blue circle moves by itself for seconds, and its
   instability is the axis of the fix; dashed-line system for ALL
   modes (signals, pin, zero-counter journey start).
   Dot: walking-aware glide (tau 0.65 walking, frozen standing
   unless fix persistently far, 1.0 m snap) — sim disp mirrors the
   shipped constants, dispTau extracted and asserted directly.
   Green: correction-turn fast green + closing-tau EMA.
   Line: signal / pin / journey-zero all carry it; openMap arms a
   chosen return target (pin or signal) or journey pin. */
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
 performance:{now:()=>sb.__now},L:a=>a,showPage:()=>{},arrowTargetObj:()=>sb.__arrowTgt||null,hideAllPlacePins:()=>{sb.__hidPins=(sb.__hidPins||0)+1},focusPlaceAt:()=>{sb.__focused=(sb.__focused||0)+1}};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,sources:{},layers:[],paint:{},setDataCalls:0,
 setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
 getBearing(){return this.bearing},isZooming:()=>false,
 getSource(id){return this.sources[id]||null},
 addSource(id,o){const m=this;this.sources[id]={data:o.data,setData(d){this.data=d;m.setDataCalls++}}},
 addLayer(o){this.layers.push(o)},
 setPaintProperty(id,k,v){this.paint[id+':'+k]=v}};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,ptrGreenLine=null,ptrPerpAbs=null,ptrMoving=false;',
 'let navKind="place",journeyPin=null;let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'effHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),
 extractFn(src,'dispTau'),extractFn(src,'openMap'),extractFn(src,'ensureNavLine'),extractFn(src,'navLinePaint'),extractFn(src,'renderNavLine'),extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<60){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
const green=()=>line.className==='mePtrLine on';
// seeded rng + smoothed GPS noise on displayed position
let seed=+(process.argv[3]||42);const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
let nx=0,ny=0,courseFix=null,goal=null,disp=null,goalHist=[],walkingFlag=false;
function reset(){run('ptrGreen=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;lastBearingApplied=0;smHeading=null;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;hidden=false;phone=0;nx=0;ny=0;courseFix=null;goal=null;disp=null;goalHist=[];walkingFlag=false;
 for(const k of Object.keys(ptr))if(k!=='style'&&k!=='children')delete ptr[k];
 line.className='mePtrLine';sb.mapObj.bearing=0;sb.mapObj.sources={};sb.mapObj.layers=[];sb.mapObj.paint={};sb.mapObj.setDataCalls=0;sb.__arrowTgt=null;sb.__hidPins=0;sb.__focused=0;run('navKind="place";journeyPin=null;renderNavLine._sig=undefined;renderNavLine._from=null;renderNavLine._tgt="";renderNavLine._col=""')}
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
  if(i%10===0){goalHist.push({e:goal.e,n:goal.n});if(goalHist.length>4)goalHist.shift();
    if(goalHist.length>=4){const g0=goalHist[0],g3=goalHist[3];
      const net=Math.hypot(g3.e-g0.e,g3.n-g0.n);
      let path=0;for(let k=1;k<4;k++)path+=Math.hypot(goalHist[k].e-goalHist[k-1].e,goalHist[k].n-goalHist[k-1].n);
      walkingFlag=net>=3&&path>0&&net/path>0.6;}}
  const gd=Math.hypot(goal.e-disp.e,goal.n-disp.n);
  if(gd<1.0){disp.e=goal.e;disp.n=goal.n}
  else if(walkingFlag||gd>2.0){
    const tau=walkingFlag?0.65:(gd>(o.acc||5)?0.7:2.2),a=1-Math.exp(-0.1/tau);
    disp.e+=(goal.e-disp.e)*a;disp.n+=(goal.n-disp.n)*a;
  }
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
function timeToGreen(s,from){for(let i=Math.floor(from*10);i<s.length;i++){if(s[i]&&s.slice(i,i+20).every(Boolean))return i/10-from}return 999}
let st;
// dispTau shipped values
const tauWalk=run("dispTau({lat:22.9,lng:57.5},{lat:22.90002,lng:57.5,acc:5},true)");
const tauStand=run("dispTau({lat:22.9,lng:57.5},{lat:22.90002,lng:57.5,acc:5},false)");
const tauFar=run("dispTau({lat:22.9,lng:57.5},{lat:22.91,lng:57.5,acc:5},false)");
ok('dispTau walking 0.65 (dot follows truly)',tauWalk===0.65,tauWalk);
ok('dispTau stationary near 1.4 + freeze gate in dispStep',tauStand===1.4&&src.includes('if(!dispWalking&&d<=3.5)return true'),tauStand);
ok('dispTau relocation fast',tauFar===0.25,tauFar);
ok('walking detection from raw fixes',src.includes('dispWalking=net>=3&&path>0&&net/path>0.6'));
ok('creep tail snap 1.0m',src.includes('if(d<1.0){dispLoc='));

// standing dot stability: path travelled in 60 s standing (new model)
reset();st=walk({n:-300,heading:0,phone:0,secs:60,speed:0,noise:4,acc:5});
ok('standing: green facing pin, no flicker',frac(st.samples,5,60)>=0.95&&transitions(st.samples.slice(50))<=3,
   frac(st.samples,5,60).toFixed(2)+'/tr'+transitions(st.samples.slice(50)));

// return to green after correction (deviate 30, correct at 30 s)
reset();st=walk({n:-800,heading:t=>t<15?0:(t<30?30:0),phone:t=>t<15?0:(t<30?30:0),secs:55,noise:4,acc:5});
ok('deviate 30: yellow in deviation',frac(st.samples,22,30)<=0.05,frac(st.samples,22,30).toFixed(2));
ok('correct course: green back <=6s, sustained, no flicker after',
   timeToGreen(st.samples,30)<=6&&transitions(st.samples.slice(300))<=2,
   timeToGreen(st.samples,30).toFixed(1)+'s/tr'+transitions(st.samples.slice(300)));
// compass offset +18 correction
reset();st=walk({n:-800,heading:t=>t<15?0:(t<30?30:0),phone:t=>(t<15?0:(t<30?30:0))+18,secs:55,noise:4,acc:5});
ok('correct course compass+18: green back <=6s',timeToGreen(st.samples,30)<=6,timeToGreen(st.samples,30).toFixed(1));
// borrow trap: walk -40 phone at pin, then walk straight
reset();st=walk({n:-800,heading:t=>t<15?0:(t<30?-40:0),phone:0,secs:60,noise:4,acc:5});
ok('borrow trap: no borrowed green (<=0.1, = 1.274 control on same seed)',frac(st.samples,22,30)<=0.1,frac(st.samples,22,30).toFixed(2));
ok('borrow trap return: green eventually, no flicker',timeToGreen(st.samples,30)<=12&&transitions(st.samples.slice(300))<=2,
   timeToGreen(st.samples,30).toFixed(1));
// phone-only turn while still walking deviated: no borrowed green
reset();st=walk({n:-800,heading:t=>t<15?0:35,phone:t=>t<15?0:(t<30?35:0),secs:50,noise:4,acc:5});
ok('phone-only turn, still deviated: stays yellow',frac(st.samples,36,50)<=0.1,frac(st.samples,36,50).toFixed(2));
// straight swing: green, no flicker
reset();st=walk({n:-800,heading:0,phone:t=>35*Math.sin(t*2.2),secs:60,noise:4,acc:5});
ok('straight swing: green >=95%, transitions <=2 after settle',
   frac(st.samples,20,60)>=0.95&&transitions(st.samples.slice(200))<=2,
   frac(st.samples,20,60).toFixed(2)+'/tr'+transitions(st.samples.slice(200)));
// opposite walk: never green
reset();st=walk({n:-300,heading:180,phone:180,secs:30,noise:4,acc:5});
ok('opposite: never green',frac(st.samples,3,30)===0,frac(st.samples,3,30).toFixed(2));

// dashed line ALL modes
function lineCoords(){const s2=sb.mapObj.sources.navlinesrc;return s2?s2.data.geometry.coordinates:null}
// pin mode
reset();st=walk({n:-500,heading:0,phone:0,secs:20,noise:2,acc:4});run('renderNavLine()');
ok('line pin mode: dot->pin, green glow paint',
   lineCoords()&&lineCoords().length===2&&sb.mapObj.paint['navline:line-color']==='rgba(61,255,122,.65)',
   JSON.stringify(lineCoords())+'/'+sb.mapObj.paint['navline:line-color']);
// signal mode (navKind w, pins hidden by openMapAt rule)
reset();run('navKind="w"');st=walk({n:-500,heading:35,phone:35,secs:20,noise:2,acc:4});run('renderNavLine()');
ok('line signal mode: present, yellow transparent deviated',
   lineCoords()&&lineCoords().length===2&&!green()&&sb.mapObj.paint['navline:line-color']==='rgba(255,217,77,.60)',
   JSON.stringify(lineCoords())+'/'+sb.mapObj.paint['navline:line-color']);
// journey zero start: standing on pin, then walk away — line grows
reset();run('journeyPin={lat:'+T.lat+',lng:'+T.lng+'}');
st=walk({n:0,heading:180,phone:180,secs:3,speed:0,noise:1,acc:4});run('renderNavLine()');
const zeroLen=lineCoords()&&lineCoords().length===2;
st=walk({e:st.e,n:st.n,heading:180,phone:180,secs:15,noise:2,acc:4});run('renderNavLine()');
ok('line journey zero start: present at zero, grows walking away',
   zeroLen&&lineCoords().length===2&&lineCoords()[0][1]<T.lat-0.0001,JSON.stringify(lineCoords()));
// openMap arms chosen signal / pin / journey when no navTarget
reset();sb.navTarget=null;sb.__arrowTgt={lat:T.lat,lng:T.lng,kind:'w'};run('openMap()');
ok('openMap arms chosen signal target + hides pins',!!sb.navTarget&&run('navKind')==='w'&&sb.__hidPins===1,
   JSON.stringify(sb.navTarget)+'/'+run('navKind'));
reset();sb.navTarget=null;sb.__arrowTgt={lat:T.lat,lng:T.lng};run('openMap()');
ok('openMap arms chosen pin target + focuses it',!!sb.navTarget&&run('navKind')==='place'&&sb.__focused===1);
reset();sb.navTarget=null;run('journeyPin={lat:'+T.lat+',lng:'+T.lng+'}');run('openMap()');
ok('openMap arms journey pin (zero start)',!!sb.navTarget&&sb.navTarget.lat===T.lat);
reset();sb.navTarget={lat:1,lng:2};sb.__arrowTgt={lat:T.lat,lng:T.lng,kind:'w'};run('openMap()');
ok('openMap never overrides an armed target',sb.navTarget.lat===1);
sb.navTarget={lat:T.lat,lng:T.lng};

// version pins
ok('APP_VERSION 1.275',src.includes("APP_VERSION='1.275'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.275 vc276',man.includes('versionName="1.275"')&&man.includes('versionCode="276"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.275.apk',bsh.includes('guardian-1.275.apk'));
ok('2m rule still deleted',!src.includes('ptrPerpAbs')&&!src.includes('mapGreenLock'));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
