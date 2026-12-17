'use strict';
/* 1.286 — Hilal: when the arrow deviates from the green line it does
   not turn yellow quickly; make it change after ONE SECOND of
   deviation, right and left, in SITTING and WALKING alike (walking,
   the map rotates with the deviation). Measured on the real
   updatePtr/applyHeadingUp with the 1.275 walk simulator. */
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
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,dispWalking=false;',
 'let navKind="place",journeyPin=null;let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'effHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),
 extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<60){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
const green=()=>line.className==='mePtrLine on';
let seed=+(process.argv[3]||42);const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
let nx=0,ny=0,courseFix=null,goal=null,disp=null,goalHist=[],walkingFlag=false;
function reset(){run('ptrGreen=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;dispWalking=false;lastBearingApplied=0;smHeading=null;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;hidden=false;phone=0;nx=0;ny=0;courseFix=null;goal=null;disp=null;goalHist=[];walkingFlag=false;
 for(const k of Object.keys(ptr))if(k!=='style'&&k!=='children')delete ptr[k];
 line.className='mePtrLine';sb.mapObj.bearing=0;sb.navTarget={lat:T.lat,lng:T.lng}}
function walk(o){
 const st={e:o.e||0,n:o.n,samples:[],bearings:[]};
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
  run('dispWalking='+(walkingFlag?'true':'false'));
  run('applyHeadingUp()');run('updatePtr()');pump();
  st.samples.push(green());st.bearings.push(sb.mapObj.bearing);
 }
 return st;
}
const frac=(s,a,b)=>{const x=s.slice(Math.floor(a*10),Math.floor(b*10));return x.filter(Boolean).length/Math.max(1,x.length)};
const transitions=s=>s.reduce((a,v,i)=>a+(i&&v!==s[i-1]?1:0),0);
/* seconds from `from` until yellow that then stays yellow >=2 s */
function timeToYellow(s,from){for(let i=Math.floor(from*10);i<s.length;i++){
  if(!s[i]&&s.slice(i,i+20).every(v=>!v))return i/10-from}return 999}
function timeToGreen(s,from){for(let i=Math.floor(from*10);i<s.length;i++){
  if(s[i]&&s.slice(i,i+20).every(Boolean))return i/10-from}return 999}
let st,ty;

/* --- SITTING right: face pin (green), turn phone +25 at t=10 --- */
reset();st=walk({n:-500,heading:0,phone:t=>t<10?0:25,secs:25,speed:0,noise:2,acc:5});
ty=timeToYellow(st.samples,10);
ok('sitting right +25: green before turn',frac(st.samples,5,10)>=0.95,frac(st.samples,5,10).toFixed(2));
ok('sitting right +25: yellow ~1s after deviation (<=1.8s from turn, not instant)',
   ty<=1.8&&st.samples[104]===true,ty.toFixed(1)+'s');
ok('sitting right +25: stays yellow, map pin-up fixed',
   frac(st.samples,15,25)===0&&Math.abs(st.bearings[240])<3,frac(st.samples,15,25).toFixed(2)+'/b'+st.bearings[240].toFixed(1));
/* --- SITTING left -25 --- */
reset();st=walk({n:-500,heading:0,phone:t=>t<10?0:-25,secs:25,speed:0,noise:2,acc:5});
ty=timeToYellow(st.samples,10);
ok('sitting left -25: yellow ~1s after deviation (<=1.8s)',ty<=1.8,ty.toFixed(1)+'s');
ok('sitting left -25: stays yellow',frac(st.samples,15,25)===0,frac(st.samples,15,25).toFixed(2));
/* --- SITTING shallow +20 (EMA alone took ~2.5s+) --- */
reset();st=walk({n:-500,heading:0,phone:t=>t<10?0:20,secs:25,speed:0,noise:2,acc:5});
ty=timeToYellow(st.samples,10);
ok('sitting shallow +20: yellow <=2.0s from turn',ty<=2.0,ty.toFixed(1)+'s');
/* --- SITTING brief deviation <1s: no yellow flicker --- */
reset();st=walk({n:-500,heading:0,phone:t=>t<10?0:(t<10.6?40:0),secs:25,speed:0,noise:2,acc:5});
ok('sitting brief 0.6s deviation: green again after return, no flicker cycle',
   frac(st.samples,13,25)>=0.95&&transitions(st.samples.slice(50))<=2,
   frac(st.samples,13,25).toFixed(2)+'/tr'+transitions(st.samples.slice(50)));
/* --- SITTING return: deviate +30, back to pin at t=20 --- */
reset();st=walk({n:-500,heading:0,phone:t=>t<10?0:(t<20?30:0),secs:35,speed:0,noise:2,acc:5});
ok('sitting return to pin: green back <=3s, no flicker',
   timeToGreen(st.samples,20)<=3&&transitions(st.samples.slice(200))<=2,
   timeToGreen(st.samples,20).toFixed(1)+'s/tr'+transitions(st.samples.slice(200)));

/* --- WALKING right: straight, turn body+phone +30 at t=15 --- */
reset();st=walk({n:-1200,heading:t=>t<15?0:30,phone:t=>t<15?0:30,secs:40,noise:4,acc:5});
ty=timeToYellow(st.samples,15);
ok('walking right +30: green straight before',frac(st.samples,8,15)>=0.9,frac(st.samples,8,15).toFixed(2));
ok('walking right +30: yellow ~1s after deviation (<=1.9s from turn)',ty<=1.9,ty.toFixed(1)+'s');
ok('walking right +30: stays yellow + map rotates with him (bearing>10 by t=25)',
   frac(st.samples,20,40)<=0.05&&st.bearings[250]>10,
   frac(st.samples,20,40).toFixed(2)+'/b'+st.bearings[250].toFixed(1));
/* --- WALKING left -30 --- */
reset();st=walk({n:-1200,heading:t=>t<15?0:-30,phone:t=>t<15?0:-30,secs:40,noise:4,acc:5});
ty=timeToYellow(st.samples,15);
ok('walking left -30: yellow ~1s after deviation (<=1.9s)',ty<=1.9,ty.toFixed(1)+'s');
ok('walking left -30: stays yellow + map rotates left (bearing<-15 by t=25)',
   frac(st.samples,20,40)<=0.05&&(((st.bearings[250]+540)%360)-180)<-15,
   frac(st.samples,20,40).toFixed(2)+'/b'+st.bearings[250].toFixed(1));
/* --- WALKING shallow +20 --- */
reset();st=walk({n:-1200,heading:t=>t<15?0:20,phone:t=>t<15?0:20,secs:40,noise:4,acc:5});
ty=timeToYellow(st.samples,15);
ok('walking shallow +20: yellow <=2.2s from turn',ty<=2.2,ty.toFixed(1)+'s');
/* --- WALKING deviated, phone held at pin (travel witness only) --- */
reset();st=walk({n:-1200,heading:t=>t<15?0:-40,phone:0,secs:40,noise:4,acc:5});
ty=timeToYellow(st.samples,15);
ok('walking -40 phone at pin: yellow by base judge <=7s, stays yellow (no borrowed green)',
   ty<=7&&frac(st.samples,25,40)<=0.1,ty.toFixed(1)+'s/'+frac(st.samples,25,40).toFixed(2));
/* --- guards: straight walk must NOT yellow --- */
reset();st=walk({n:-1200,heading:0,phone:18,secs:60,noise:4,acc:5});
ok('straight compass +18: green >=95%, no flicker',
   frac(st.samples,20,60)>=0.95&&transitions(st.samples.slice(200))<=2,
   frac(st.samples,20,60).toFixed(2)+'/tr'+transitions(st.samples.slice(200)));
reset();st=walk({n:-1200,heading:0,phone:-18,secs:60,noise:4,acc:5});
ok('straight compass -18: green >=95%',frac(st.samples,20,60)>=0.95,frac(st.samples,20,60).toFixed(2));
reset();st=walk({n:-1200,heading:0,phone:t=>35*Math.sin(t*2.2),secs:60,noise:4,acc:5});
ok('straight phone swing: green >=95%, transitions <=2',
   frac(st.samples,20,60)>=0.95&&transitions(st.samples.slice(200))<=2,
   frac(st.samples,20,60).toFixed(2)+'/tr'+transitions(st.samples.slice(200)));
/* --- correction still fast (1.275 preserved) --- */
reset();st=walk({n:-1200,heading:t=>t<15?0:(t<30?30:0),phone:t=>t<15?0:(t<30?30:0),secs:55,noise:4,acc:5});
ok('correct course: green back <=6.5s sustained, no flicker',
   timeToGreen(st.samples,30)<=6.5&&transitions(st.samples.slice(300))<=2,
   timeToGreen(st.samples,30).toFixed(1)+'s/tr'+transitions(st.samples.slice(300)));
/* --- re-deviate during fast-green hold: yellow again ~1s --- */
reset();st=walk({n:-1200,heading:t=>t<15?0:(t<25?30:(t<32?0:30)),phone:t=>t<15?0:(t<25?30:(t<32?0:30)),secs:50,noise:4,acc:5});
ty=timeToYellow(st.samples,32);
ok('re-deviate after correction: yellow again <=2.2s',ty<=2.2,ty.toFixed(1)+'s');

/* --- map rotation accuracy (Hilal: improve only if proven) --- */
reset();st=walk({n:-1200,heading:t=>t<15?0:30,phone:t=>t<15?0:30,secs:40,noise:2,acc:4});
console.log('MEASURE deviated30 bearing@t25='+st.bearings[250].toFixed(1)+' @t35='+st.bearings[350].toFixed(1)+' (1.285 control @t25=12.0)');
ok('map rotation: starts rotating ~2s sooner with fast yellow (bearing>15 by t=25, control 12.0)',
   st.bearings[250]>15,st.bearings[250].toFixed(1));
reset();st=walk({n:-1200,heading:30,phone:t=>30+35*Math.sin(t*2.2),secs:60,noise:2,acc:4});
let travel=0;for(let i=251;i<600;i++)travel+=Math.abs(((st.bearings[i]-st.bearings[i-1]+540)%360)-180);
const meanB=st.bearings.slice(250).reduce((a,b)=>a+b,0)/350;
console.log('MEASURE deviated swing: bearing travel 25-60s='+travel.toFixed(0)+'deg mean='+meanB.toFixed(1));
ok('map accuracy: deviated swing travel bounded (no oscillation blow-up)',
   travel<600,travel.toFixed(0)+'/mean'+meanB.toFixed(1));

/* --- compass-offset correction: hold must release, green returns --- */
reset();st=walk({n:-1200,heading:t=>t<15?0:(t<30?30:0),phone:t=>(t<15?0:(t<30?30:0))+18,secs:55,noise:4,acc:5});
ok('correct course compass+18: green back <=7s (hold releases)',
   timeToGreen(st.samples,30)<=7,timeToGreen(st.samples,30).toFixed(1)+'s');

/* version pins */
ok('APP_VERSION 1.286',src.includes("APP_VERSION='1.286'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.286 vc287',man.includes('versionName="1.286"')&&man.includes('versionCode="287"'));
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('build.sh guardian-1.286.apk',bsh.includes('guardian-1.286.apk'));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
