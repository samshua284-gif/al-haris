'use strict';
/* 1.300 — Hilal's correction (screenshot, remaining 1.25 km): he
   does NOT want the yellow arrow connected to the yellow line
   when deviating; only that it rotates with the map to the correct
   direction. So the 1.276 sitting freeze holds only while straight
   (green, pin-up); deviated (yellow) the map rotates to his
   smoothed heading sitting/standing exactly as walking — yellow
   arrow up in his facing direction, apart from the dashed line,
   which stays straight dot->pin (no bend, no connection). */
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
const T={lat:22.9333,lng:57.5333};
let phone=0,hiddenFlag=false;
const ptrEl={style:{},children:[{className:'mePtrLine'}]};
const sb={console,__now:1000000,__raf:[],navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>phone,navTargetHidden:()=>hiddenFlag,
 document:{getElementById:id=>id==='mePtr'?ptrEl:null},
 performance:{now:()=>sb.__now},
 requestAnimationFrame:cb=>{sb.__raf.push(cb);return 1}};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,zoom:15,sources:{},layers:[],paints:{},getBearing(){return this.bearing},
 getZoom(){return this.zoom},
 setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},isZooming:()=>false,
 getSource(id){return this.sources[id]||null},
 addSource(id,o){this.sources[id]={data:o.data,setData(d){this.data=d}}},
 addLayer(l){this.layers.push(l.id)},
 setPaintProperty(id,k,v){this.paints[id+'/'+k]=v}};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0,dispWalking=false,ptrSmooth=null,ptrKey="",ptrFrozenKey="",ptrFrozen=false,ptrFrozenGeo=null,journeyPin=null;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),extractFn(src,'effHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),extractFn(src,'updatePtr'),
 extractFn(src,'ensureNavLine'),extractFn(src,'navLinePaint'),extractFn(src,'renderNavLine')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<400){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function arrowDeg(){const m=/rotate\((-?[\d.]+)deg\)/.exec(ptrEl.style.transform||'');
 return m?(((+m[1]+540)%360)-180):null}
function reset(){run('ptrGreen=false;lastBearingApplied=0;smHeading=null;dispWalking=false;ptrSmooth=null;ptrKey="";ptrFrozenKey="";ptrFrozenGeo=null;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;calmBeyondSince=0;calmBeyondDir=0;bearingStepTs=0;renderNavLine._sig=undefined;renderNavLine._col=undefined;renderNavLine._from=null;renderNavLine._tgt="";');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;sb.mapObj.bearing=0;sb.mapObj.sources={};sb.mapObj.layers=[];sb.mapObj.paints={};phone=0;hiddenFlag=false;
 delete ptrEl._smPh;delete ptrEl._smPhHist;delete ptrEl._trail;delete ptrEl._devVec;delete ptrEl._ts;delete ptrEl._anim;
 delete ptrEl._fyHold;delete ptrEl._fySince;delete ptrEl._fySide;delete ptrEl._phDevMax;delete ptrEl._fastGreenUntil;
 ptrEl.style={};ptrEl.children[0].className='mePtrLine'}
function sim(o){const rec=[];
 const loc=off(o.e||0,o.n,o.acc||5);sb.myLoc=loc;sb.dispLoc=loc;
 const steps=Math.round(o.secs*10);
 for(let i=0;i<steps;i++){sb.__now+=100;const t=i/10;
  phone=typeof o.phone==='function'?o.phone(t):o.phone;
  run('dispWalking='+(typeof o.walking==='function'?!!o.walking(t):!!o.walking));
  run('applyHeadingUp();updatePtr();renderNavLine()');pump();
  rec.push({a:arrowDeg(),b:sb.mapObj.bearing,g:run('ptrGreen')})}
 return rec}
const travel=(r,k)=>r.reduce((s,v,i)=>s+(i?Math.abs(((v[k]-r[i-1][k]+540)%360)-180):0),0);
const last=r=>r[r.length-1];
const coords=()=>sb.mapObj.sources.navlinesrc.data.geometry.coordinates;

/* 1 sitting deviated from the start (his screenshot: 1.25 km,
   facing 90 deg off the pin): map rotates to his direction,
   arrow yellow up (facing), line straight dot->pin, unconnected */
reset();let r=sim({n:-1250,phone:90,walking:false,secs:12});
ok('sitting deviated 90: map rotates to correct direction (>70)',last(r).b>70,last(r).b.toFixed(1));
ok('sitting deviated 90: yellow',last(r).g===false);
ok('sitting deviated 90: arrow up in facing direction (<20)',Math.abs(last(r).a)<20,last(r).a&&last(r).a.toFixed(1));
ok('sitting deviated 90: line straight 2 points dot->pin (no bend)',
 coords().length===2&&Math.abs(coords()[1][1]-T.lat)<1e-9,JSON.stringify(coords()));

/* 2 sitting straight: green, map pin-up fixed, arrow up */
reset();r=sim({n:-1250,phone:0,walking:false,secs:8});
ok('sitting straight: green, map pin-up (travel <2)',last(r).g===true&&travel(r,'b')<2,
 'green='+last(r).g+' travel='+travel(r,'b').toFixed(2));
ok('sitting straight: arrow up (<10)',Math.abs(last(r).a)<10,last(r).a&&last(r).a.toFixed(1));

/* 3 sitting turn away then back: map rotates out, returns pin-up */
reset();r=sim({n:-500,phone:t=>t<3?0:(t<11?90:0),walking:false,secs:20});
ok('sitting turn away: map rotated (>70) mid-way',r[100].b>70,r[100].b.toFixed(1));
ok('sitting turn back: green, map back pin-up (<15)',last(r).g===true&&Math.abs(((last(r).b+540)%360)-180)<15,
 'green='+last(r).g+' b='+last(r).b.toFixed(1));

/* 4 sitting near 50 m deviated: map rotates too */
reset();r=sim({n:-50,phone:90,walking:false,secs:12});
ok('sitting near deviated: map rotates (>60)',last(r).b>60,last(r).b.toFixed(1));

/* 5 walking deviated / straight unchanged */
reset();r=sim({n:-500,phone:40,walking:true,secs:20});
ok('walking deviated 40: map rotates (>30), yellow',last(r).b>30&&last(r).g===false,last(r).b.toFixed(1));
reset();r=sim({n:-500,phone:t=>20*Math.sin(t*2.2),walking:true,secs:15});
ok('walking straight: map travel <2',travel(r,'b')<2,travel(r,'b').toFixed(2));

/* version pins */
ok('APP_VERSION 1.300',src.includes("APP_VERSION='1.300'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.300 vc301',man.includes('versionName="1.300"')&&man.includes('versionCode="301"'));
ok('build.sh guardian-1.300.apk',fs.readFileSync(dir+'/build.sh','utf8').includes('guardian-1.300.apk'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
