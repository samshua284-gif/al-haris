'use strict';
/* 1.347 — Hilal: direction to the pin unstable, deviates right/left
   then returns (maybe map rotation), sometimes not the true
   direction, green arrow+line slow to respond.
   Trace replay through real applyHeadingUp+updatePtr (1343 harness
   extended with map bearing + arrow screen angle samples). */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.347',src.includes("const APP_VERSION='1.347';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.347 vc348',man.includes('versionName="1.347"')&&man.includes('versionCode="348"'));}catch(e){ok('manifest 1.347 vc348',false)}
ok('line paint follows ptrGreen (arrow+line same judge)',src.includes("const green=(typeof ptrGreen!=='undefined'&&ptrGreen);"));
const idx=fs.readFileSync(dir+'/index.html','utf8');
ok('fast open: meter paints before app.js, elements before boot script',
  idx.indexOf('paintMeter();')>0&&idx.indexOf('paintMeter();')<idx.indexOf("sc.src='app.js'")&&
  idx.indexOf('id="tabbar"')<idx.indexOf('paintMeter();')&&idx.indexOf('id="bars4"')<idx.indexOf('paintMeter();'));
ok('fast open: boot veil has no word',idx.includes('<div id="bootVeil" aria-hidden="true"><i></i></div>'));
ok('judge->map->arrow same frame order',src.includes('renderCompass();updatePtr();applyHeadingUp();updatePtr();renderNavLine()'));
const main=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
ok('native azimuth pushes every 0.5 deg',main.includes('if (d < 0.5f) return; } // 1.347'));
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
   /* production order after 1.347: judge, map, arrow same frame */
   run('updatePtr()');run('applyHeadingUp()');run('updatePtr()');pump();
   const m=/rotate\((-?[\d.]+)deg\)/.exec(ptr.style.transform||'');
   let arrow=m?parseFloat(m[1]):0;arrow=((arrow+540)%360)-180;
   samples.push({g:green(),bearing:((sb.mapObj.bearing+540)%360)-180,arrow});
  }
  return samples;
 }
 return{walk};
}
const frac=(s,a,b)=>{const x=s.slice(a*10,b*10);return x.filter(v=>v.g).length/Math.max(1,x.length)};
const trans=s=>s.reduce((a,v,i)=>a+(i&&v.g!==s[i-1].g?1:0),0);
const travel=(s,a,b,key)=>{let t=0;for(let i=a*10+1;i<b*10;i++){let d=s[i][key]-s[i-1][key];d=((d+540)%360)-180;t+=Math.abs(d)}return t};
const range=(s,a,b,key)=>{const x=s.slice(a*10,b*10).map(v=>v[key]);return Math.max(...x)-Math.min(...x)};
function tGreen(s,from){for(let i=from*10;i<s.length;i++)if(s[i].g&&s.slice(i,i+20).every(v=>v.g))return i/10-from;return 999}
function tYellow(s,from){for(let i=from*10;i<s.length;i++)if(!s[i].g&&s.slice(i,i+20).every(v=>!v.g))return i/10-from;return 999}

/* 1. Straight walk, phone swing +-35 (his walking swing): map must
      not chase it right/left; arrow stays up; green stays. */
let s=make(src,42).walk({n:-800,heading:0,phone:t=>35*Math.sin(t*2.2),secs:60,noise:4});
console.log('swing green',frac(s,20,60).toFixed(2),'trans',trans(s.slice(200)),
 'mapTravel',travel(s,20,60,'bearing').toFixed(0),'mapRange',range(s,20,60,'bearing').toFixed(1),
 'arrowRange',range(s,20,60,'arrow').toFixed(1));
ok('straight swing: green>=95% trans<=2',frac(s,20,60)>=0.95&&trans(s.slice(200))<=2);
ok('straight swing: map travel<=60deg/40s, range<=12',travel(s,20,60,'bearing')<=60&&range(s,20,60,'bearing')<=12,travel(s,20,60,'bearing').toFixed(0)+'/'+range(s,20,60,'bearing').toFixed(1));
ok('straight swing: arrow range<=12 (no R/L wander)',range(s,20,60,'arrow')<=12,range(s,20,60,'arrow').toFixed(1));

/* 2. Slow swing +-35 (1.308 case) */
s=make(src,7).walk({n:-800,heading:0,phone:t=>35*Math.sin(t*1.4),secs:60,noise:3});
console.log('slow swing green',frac(s,20,60).toFixed(2),'trans',trans(s.slice(200)),'mapTravel',travel(s,20,60,'bearing').toFixed(0),'arrowRange',range(s,20,60,'arrow').toFixed(1));
ok('slow swing: green>=85% (1.346: 0.91 but map travel 198), map travel<=80',frac(s,20,60)>=0.85&&travel(s,20,60,'bearing')<=80,frac(s,20,60).toFixed(2)+'/'+travel(s,20,60,'bearing').toFixed(0));

/* 3. Deviate +-30 walking, phone with body: yellow fast, map settles
      near +30/-30 true deviation (not phone swing), arrow opposite. */
for(const deg of[30,-30,20,-20]){
 s=make(src,42).walk({n:-800,heading:t=>t<15?0:deg,phone:t=>t<15?0:deg,secs:45,noise:2});
 const bEnd=s.slice(400,450).reduce((a,v)=>a+v.bearing,0)/50;
 const aEnd=s.slice(400,450).reduce((a,v)=>a+v.arrow,0)/50;
 console.log('dev',deg,'tYellow',tYellow(s,15),'bearingEnd',bEnd.toFixed(1),'arrowEnd',aEnd.toFixed(1),'mapRangeLate',range(s,35,45,'bearing').toFixed(1));
 ok('deviate '+deg+': yellow<=2.5s',tYellow(s,15)<=2.5,tYellow(s,15));
 ok('deviate '+deg+': map settles true dev +-8, stable late',Math.abs(bEnd-deg)<=8&&range(s,35,45,'bearing')<=9,bEnd.toFixed(1)+'/'+range(s,35,45,'bearing').toFixed(1));
 ok('deviate '+deg+': arrow opposite true dev +-8',Math.abs(aEnd+deg)<=8,aEnd.toFixed(1));
}

/* 4. Correct back: green fast (1343 kept or better), map back pin-up */
for(const deg of[30,-30,20]){
 s=make(src,42).walk({n:-800,heading:t=>t<15?0:(t<30?deg:0),phone:t=>t<15?0:(t<30?deg:0),secs:55,noise:2});
 const bEnd=s.slice(500,550).reduce((a,v)=>a+v.bearing,0)/50;
 console.log('correct',deg,'tGreen',tGreen(s,30),'bearingEnd',bEnd.toFixed(1));
 ok('correct '+deg+': green<=1.8s, map pin-up +-6',tGreen(s,30)<=1.8&&Math.abs(bEnd)<=6,tGreen(s,30)+'/'+bEnd.toFixed(1));
}

/* 5. Borrow traps stay shut */
s=make(src,42).walk({n:-800,heading:t=>t<15?0:(t<30?-40:0),phone:0,secs:60,noise:0});
ok('borrow trap phone at pin: no green in deviation',frac(s,22,30)===0,frac(s,22,30));
s=make(src,42).walk({n:-800,heading:t=>t<15?0:35,phone:t=>t<15?0:(t<30?35:0),secs:50,noise:0});
ok('phone-only turn walking deviated: stays yellow',frac(s,36,50)===0,frac(s,36,50));

/* 6. Walking away: pin behind, arrow back, yellow */
s=make(src,42).walk({n:-300,heading:t=>t<10?0:180,phone:t=>t<10?0:180,secs:40,noise:0});
console.log('away greenLate',frac(s,30,40),'arrowEnd',s[399].arrow.toFixed(0));
ok('away: yellow late, arrow points back',frac(s,30,40)===0&&Math.abs(Math.abs(s[399].arrow)-180)<=25,s[399].arrow.toFixed(0));

/* 7. Near pin straight + swing: no wander */
s=make(src,42).walk({n:-120,heading:0,phone:t=>25*Math.sin(t*2.2),secs:40,noise:2});
console.log('near green',frac(s,15,35).toFixed(2),'mapRange',range(s,15,35,'bearing').toFixed(1));
ok('near straight swing: green>=90%, map range<=14',frac(s,15,35)>=0.90&&range(s,15,35,'bearing')<=14,frac(s,15,35).toFixed(2)+'/'+range(s,15,35,'bearing').toFixed(1));

/* 8. Compass offset +18 straight: green, map pin-up true */
s=make(src,42).walk({n:-800,heading:0,phone:18,secs:45,noise:2});
console.log('offset green',frac(s,20,45).toFixed(2),'bearingRange',range(s,20,45,'bearing').toFixed(1));
ok('compass offset straight: green>=95%, map stable',frac(s,20,45)>=0.95&&range(s,20,45,'bearing')<=10,frac(s,20,45).toFixed(2));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
