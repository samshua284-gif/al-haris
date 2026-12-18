'use strict';
/* 1.322 — Hilal sitting on 1.321 (1.312 behaviour): direction good,
   but deviating the phone to the right the map response/rotation
   is a little slow. Cause: three lags stacked sitting — front
   smoothing tau 0.9 (built to damp WALKING swing), 600 ms proof,
   and a 3 deg stop band that left the glide a full 3 deg short
   (measured: 30 deg sitting turn stopped at 26.9, never 90%).
   Fix, sitting only (no swing to damp): tau 0.35, proof 250 ms,
   band 1.5 deg, symmetric right/left. Walking keeps tau 0.9,
   proof 600, band 3 exactly as the good 1.312 — proven identical
   swing travel against the pre-1.322 backup below. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.322',src.includes("const APP_VERSION='1.322';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.322 vc323',man.includes('versionName="1.322"')&&man.includes('versionCode="323"'));}catch(e){ok('manifest 1.322 vc323',false)}
ok('1.311 phoneHeading rule intact',src.includes('function phoneHeading(){return azNative!=null?azNative:heading}'));
ok('no 1.320 freshGuidanceState',!src.includes('freshGuidanceState'));
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}throw new Error(name)}
function make(code){
  const ptr={_fyHold:0};let phone=0;
  const sb={console,__now:1000000,__raf:[],navTarget:{lat:22.9433,lng:57.5333},
    myLoc:{lat:22.9333,lng:57.5333,acc:5},dispLoc:{lat:22.9333,lng:57.5333,acc:5},
    gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>false,
    document:{getElementById:id=>id==='mePtr'?ptr:null},
    requestAnimationFrame:cb=>{sb.__raf.push(cb)},L:a=>a};
  sb.Date={now:()=>sb.__now};
  sb.mapObj={bearing:0,setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},
    getBearing(){return this.bearing},isZooming:()=>false};
  vm.createContext(sb);
  vm.runInContext(['let ptrGreen=true,ptrLockBrg=null,ptrDevSigned=null,dispWalking=false;',
   'let headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0;',
   extractFn(code,'hav'),extractFn(code,'brg'),extractFn(code,'effHeading'),
   extractFn(code,'bearingRetry'),extractFn(code,'applyHeadingUp')].join('\n'),sb);
  const run=e=>vm.runInContext(e,sb);
  function pump(){let g=0;while(sb.__raf.length&&g++<80){const q=sb.__raf.splice(0);q.forEach(cb=>cb())}}
  function reset(green,fy,walking){
    run('ptrGreen='+(green?'true':'false')+';dispWalking='+(walking?'true':'false')+
      ';lastBearingApplied=0;smHeading=null;smHeadingTs=0;calmBeyondSince=0;calmBeyondDir=0;bearingAnimN=0;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;');
    sb.__raf.length=0;sb.mapObj.bearing=0;phone=0;ptr._fyHold=fy||0;
    for(let i=0;i<20;i++){sb.__now+=100;run('applyHeadingUp()');pump()}
    sb.mapObj.bearing=0;run('lastBearingApplied=0;smHeading=0;');}
  function stepTurn(target,fy){
    reset(false,fy,false);
    let t90=null,t50=null,first=null,prev=0;
    for(let i=0;i<240;i++){sb.__now+=16.7;const t=(i+1)*0.0167;
      phone=target*Math.min(1,t/0.4);
      run('applyHeadingUp()');pump();
      const b=((sb.mapObj.bearing+540)%360)-180;prev=b;
      if(first==null&&Math.abs(b)>1)first=t;
      if(t50==null&&Math.abs(b)>=Math.abs(target)*0.5)t50=t;
      if(t90==null&&Math.abs(b)>=Math.abs(target)*0.9)t90=t;}
    return{t90,t50,first,final:prev};}
  function swing(){
    reset(false,1,true);let travel=0,prev=0,mn=1e9,mx=-1e9;
    for(let i=0;i<350;i++){sb.__now+=100;const t=i/10;
      phone=30+28*Math.sin(2*Math.PI*0.7*t);
      run('applyHeadingUp()');pump();
      const b=((sb.mapObj.bearing+540)%360)-180;
      if(t>5){travel+=Math.abs(b-prev);mn=Math.min(mn,b);mx=Math.max(mx,b)}prev=b;}
    return{travel,range:mx-mn};}
  function still(){
    reset(true,0,false);let travel=0,prev=0,mx=0;
    for(let i=0;i<300;i++){sb.__now+=100;const t=i/10;
      phone=3*Math.sin(2*Math.PI*0.13*t)+2*Math.sin(2*Math.PI*0.31*t+1);
      run('applyHeadingUp()');pump();
      const b=((sb.mapObj.bearing+540)%360)-180;
      travel+=Math.abs(b-prev);prev=b;mx=Math.max(mx,Math.abs(b));}
    return{travel,mx};}
  return{stepTurn,swing,still};
}
const m=make(src);
const R=m.stepTurn(30,1),L=m.stepTurn(-30,1),Rn=m.stepTurn(30,0),R20=m.stepTurn(20,1);
console.log('sitting R30',JSON.stringify(R),'L30',JSON.stringify(L),'R30 nofy',JSON.stringify(Rn),'R20',JSON.stringify(R20));
ok('sitting right 30 reaches 90% <=0.7s',R.t90!=null&&R.t90<=0.7,R.t90);
ok('sitting left 30 reaches 90% <=0.7s (symmetric)',L.t90!=null&&L.t90<=0.7,L.t90);
ok('sitting right first move <=0.25s',R.first!=null&&R.first<=0.25,R.first);
ok('sitting right no fast-yellow proof still <=0.9s',Rn.t90!=null&&Rn.t90<=0.9,Rn.t90);
ok('sitting right 20 reaches 90% <=1.0s',R20.t90!=null&&R20.t90<=1.0,R20.t90);
ok('sitting final within 1.6 deg of front',Math.abs(R.final-30)<=1.6&&Math.abs(L.final+30)<=1.6,R.final+'/'+L.final);
const sw=m.swing(),st=m.still();
console.log('walking swing',JSON.stringify(sw),'still green',JSON.stringify(st));
ok('still green map does not move',st.travel===0&&st.mx===0,JSON.stringify(st));
try{
  const old=fs.readFileSync(dir+'/app.js.pre1322.bak','utf8');
  ok('backup is 1.321',old.includes("const APP_VERSION='1.321';"));
  const mo=make(old);
  const Ro=mo.stepTurn(30,1),swo=mo.swing();
  console.log('control 1.321 R30',JSON.stringify(Ro),'swing',JSON.stringify(swo));
  ok('control was slow (never 90% in 4s)',Ro.t90==null,Ro.t90);
  ok('walking swing identical to 1.321/1.312',Math.abs(sw.travel-swo.travel)<0.01&&Math.abs(sw.range-swo.range)<0.01,
     sw.travel+' vs '+swo.travel);
}catch(e){ok('backup comparison',false,String(e))}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
