'use strict';
/* 1.349 — Hilal: final improvement to coordination of map rotation
   with arrow and line in all directions. All-direction trace matrix
   through real applyHeadingUp+updatePtr: 8 pin bearings x deviations
   sitting/walking/near/correction/swing. Arrow screen angle must
   equal line screen angle (both pin bearing - map bearing, same
   frame), map settles at pin+deviation, arrow/line at -deviation. */
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
const fs=require('fs'),vm=require('vm');
const dir='/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
function extractFn(s,name){const i=s.indexOf('function '+name+'(');let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}throw new Error(name)}
const sd=(a,b)=>((a-b+540)%360)-180;
function make(seed0){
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
  extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),extractFn(src,'effHeading'),
  extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),extractFn(src,'updatePtr')].join('\n'),sb);
 const run=e=>vm.runInContext(e,sb);
 const pump=()=>{let g=0;while(sb.__raf.length&&g++<80){sb.__raf.splice(0).forEach(cb=>cb())}};
 const off=(e,n,acc)=>{const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}};
 const green=()=>line.className==='mePtrLine on';
 let seed=seed0;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
 function walk(o){
  const pb=o.pb||0,pbr=pb*Math.PI/180,dist=o.dist||800;
  let e=-Math.sin(pbr)*dist,n=-Math.cos(pbr)*dist,nx=0,ny=0,disp=null,goal=null,courseFix=null,goalHist=[],walkingFlag=false;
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
   run('updatePtr()');run('applyHeadingUp()');run('updatePtr()');pump();
   const m=/rotate\((-?[\d.]+)deg\)/.exec(ptr.style.transform||'');
   let arrow=m?parseFloat(m[1]):0;arrow=sd(arrow,0);
   const tb=Math.atan2(-disp.e,-disp.n)*180/Math.PI;
   samples.push({g:green(),bearing:sd(sb.mapObj.bearing,pb),arrow,line:sd(tb,sb.mapObj.bearing),tbRel:sd(tb,pb)});
  }
  return samples;
 }
 return{walk};
}
const frac=(s,a,b)=>{const x=s.slice(a*10,b*10);return x.filter(v=>v.g).length/Math.max(1,x.length)};
const mean=(s,a,b,k)=>s.slice(a*10,b*10).reduce((x,v)=>x+v[k],0)/((b-a)*10);
const range=(s,a,b,k)=>{const x=s.slice(a*10,b*10).map(v=>v[k]);return Math.max(...x)-Math.min(...x)};
const travel=(s,a,b,k)=>{let t=0;for(let i=a*10+1;i<b*10;i++)t+=Math.abs(sd(s[i][k],s[i-1][k]));return t};
function tState(s,from,want){for(let i=from*10;i<s.length;i++)if(s[i].g===want&&s.slice(i,i+20).every(v=>v.g===want))return i/10-from;return 999}
function t90(s,from,dev){for(let i=from*10;i<s.length-20;i++){if(s.slice(i,i+20).every(v=>Math.abs(sd(v.bearing,dev))<=Math.max(2,Math.abs(dev)*0.1)))return i/10-from}return 999}
let worst=[];
function cell(name,err,detail){worst.push({name,err,detail})}
for(const pb of[0,45,90,135,180,225,270,315])for(const dev of[-90,-60,-30,-20,-10,10,20,30,60,90,180]){
 const s=make(42).walk({pb,dist:800,speed:0,heading:pb,phone:t=>t<5?pb:pb+dev,secs:16,noise:0});
 const b=mean(s,13,16,'bearing'),a=mean(s,13,16,'arrow'),l=mean(s,13,16,'line');
 cell('sit pb'+pb+' dev'+dev,Math.max(Math.abs(sd(b,dev)),Math.abs(sd(a,-dev)),Math.abs(sd(a,l))),`b=${b.toFixed(1)} a=${a.toFixed(1)} l=${l.toFixed(1)} g=${frac(s,13,16).toFixed(2)} tY=${tState(s,5,false)} t90=${t90(s,5,dev)}`);
}
for(const pb of[0,45,90,135,180,225,270,315])for(const dev of[-60,-30,-20,20,30,60]){
 const s=make(42).walk({pb,dist:2000,heading:t=>t<15?pb:pb+dev,phone:t=>t<15?pb:pb+dev,secs:45,noise:2});
 const b=mean(s,40,45,'bearing'),a=mean(s,40,45,'arrow'),l=mean(s,40,45,'line');
 cell('walk pb'+pb+' dev'+dev,Math.max(Math.abs(sd(b,dev)),Math.abs(sd(a,-dev)),Math.abs(sd(a,l))),`b=${b.toFixed(1)} a=${a.toFixed(1)} l=${l.toFixed(1)} g=${frac(s,40,45).toFixed(2)} tY=${tState(s,15,false)} t90=${t90(s,15,dev)} lateRange=${range(s,40,45,'bearing').toFixed(1)}`);
}
for(const pb of[0,90,180,270])for(const dev of[-30,30]){
 const s=make(42).walk({pb,dist:2000,heading:t=>t<15?pb:(t<30?pb+dev:pb),phone:t=>t<15?pb:(t<30?pb+dev:pb),secs:55,noise:2});
 cell('correct pb'+pb+' dev'+dev,Math.abs(mean(s,50,55,'bearing')),`tG=${tState(s,30,true)} bEnd=${mean(s,50,55,'bearing').toFixed(1)} aEnd=${mean(s,50,55,'arrow').toFixed(1)}`);
}
for(const dist of[30,60])for(const pb of[0,90,180,270])for(const dev of[-30,30]){
 let s=make(42).walk({pb,dist,speed:0,heading:pb,phone:t=>t<5?pb:pb+dev,secs:16,noise:0});
 cell('nearSit d'+dist+' pb'+pb+' dev'+dev,Math.max(Math.abs(sd(mean(s,13,16,'bearing'),dev)),Math.abs(sd(mean(s,13,16,'arrow'),-dev))),`b=${mean(s,13,16,'bearing').toFixed(1)} a=${mean(s,13,16,'arrow').toFixed(1)} g=${frac(s,13,16).toFixed(2)}`);
 s=make(42).walk({pb,dist:dist+400,heading:t=>t<10?pb:pb+dev,phone:t=>t<10?pb:pb+dev,secs:35,noise:1});
 cell('nearWalk d'+(dist+400)+' pb'+pb+' dev'+dev,Math.max(Math.abs(sd(mean(s,30,35,'bearing'),dev)),Math.abs(sd(mean(s,30,35,'arrow'),-dev))),`b=${mean(s,30,35,'bearing').toFixed(1)} a=${mean(s,30,35,'arrow').toFixed(1)} g=${frac(s,30,35).toFixed(2)} tY=${tState(s,10,false)}`);
}
for(const pb of[0,90,180,270])for(const w of[2.2,1.4]){
 const s=make(42).walk({pb,dist:2000,heading:pb,phone:t=>pb+35*Math.sin(t*w),secs:60,noise:3});
 cell('swing pb'+pb+' w'+w,travel(s,20,60,'bearing'),`green=${frac(s,20,60).toFixed(2)} mapTravel=${travel(s,20,60,'bearing').toFixed(0)} arrowRange=${range(s,20,60,'arrow').toFixed(1)}`);
}
const num=(d,k)=>{const m=new RegExp(k+'=(-?[\\d.]+)').exec(d);return m?+m[1]:null};
ok('APP_VERSION 1.349',src.includes("const APP_VERSION='1.349';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.349 vc350',man.includes('versionName="1.349"')&&man.includes('versionCode="350"'));}catch(e){ok('manifest 1.349 vc350',false)}
const idx=fs.readFileSync(dir+'/index.html','utf8');
ok('fast open preserved: meter before app.js, elements before boot, veil no word',
  idx.indexOf('paintMeter();')>0&&idx.indexOf('paintMeter();')<idx.indexOf("sc.src='app.js'")&&
  idx.indexOf('id="tabbar"')<idx.indexOf('paintMeter();')&&idx.includes('<div id="bootVeil" aria-hidden="true"><i></i></div>'));
ok('judge->map->arrow same frame order',src.includes('renderCompass();updatePtr();applyHeadingUp();updatePtr();renderNavLine()'));
ok('line paint follows ptrGreen (arrow+line same judge)',src.includes("const green=(typeof ptrGreen!=='undefined'&&ptrGreen);"));
console.log('cells',worst.length);
const sit=worst.filter(w=>w.name.startsWith('sit ')&&Math.abs(+/dev(-?\d+)/.exec(w.name)[1])>=20);
ok('sitting all directions |dev|>=20: map/arrow/line settle err<=1.5, yellow',sit.every(w=>w.err<=1.5&&num(w.detail,'g')===0),Math.max(...sit.map(w=>w.err)).toFixed(2));
ok('sitting t90<=0.8s all directions (1.348: <=1.5)',sit.every(w=>num(w.detail,'t90')<=0.8),Math.max(...sit.map(w=>num(w.detail,'t90'))));
const sit10=worst.filter(w=>w.name.startsWith('sit ')&&Math.abs(+/dev(-?\d+)/.exec(w.name)[1])===10);
ok('sitting dev10: green pin-up held (by design <=10)',sit10.every(w=>num(w.detail,'g')===1&&Math.abs(num(w.detail,'b'))<=1&&Math.abs(num(w.detail,'a'))<=1));
const walk=worst.filter(w=>w.name.startsWith('walk '));
ok('walking all directions: settle err<=5, yellow late',walk.every(w=>w.err<=5&&num(w.detail,'g')===0),Math.max(...walk.map(w=>w.err)).toFixed(2));
const t90s=walk.map(w=>num(w.detail,'t90')).sort((a,b)=>a-b);
ok('walking rotation t90 median<=5s (1.348: 10.6)',t90s[Math.floor(t90s.length/2)]<=5,t90s[Math.floor(t90s.length/2)]); console.log('walk t90s',t90s.join(',')); console.log('sit t90 max',Math.max(...sit.map(w=>num(w.detail,'t90'))));
const corr=worst.filter(w=>w.name.startsWith('correct'));
ok('correction all directions: green<=6s, map pin-up<=1',corr.every(w=>num(w.detail,'tG')<=6&&w.err<=1),Math.max(...corr.map(w=>num(w.detail,'tG'))));
const nearSit=worst.filter(w=>w.name.startsWith('nearSit'));
ok('near sitting err<=1',nearSit.every(w=>w.err<=1),Math.max(...nearSit.map(w=>w.err)).toFixed(2));
const nearWalk=worst.filter(w=>w.name.startsWith('nearWalk'));
ok('near walking err<=4.5',nearWalk.every(w=>w.err<=4.5),Math.max(...nearWalk.map(w=>w.err)).toFixed(2));
const swing=worst.filter(w=>w.name.startsWith('swing'));
ok('straight swing all directions: green>=85%, map travel<=5deg/40s',swing.every(w=>num(w.detail,'green')>=0.85&&w.err<=5),swing.map(w=>w.detail).join(' ; '));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
