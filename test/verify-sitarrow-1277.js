'use strict';
/* 1.277 — Hilal: now the arrow does not move after the map freeze
   in sitting mode. Cause: arrow aim was the pin bearing and 1.276
   froze the map pin-up sitting, pinning the screen angle at up.
   Fix: stationary (1.275 dispWalking detector) the arrow aims at
   the smoothed phone front — map stays frozen pin-up, arrow
   swings with the phone. Walking aim = pin bearing, untouched. */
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
 renderCompass:()=>{},renderArrow:()=>{},renderHomeArrow:()=>{},
 document:{getElementById:id=>id==='mePtr'?ptrEl:null},
 performance:{now:()=>sb.__now},
 requestAnimationFrame:cb=>{sb.__raf.push(cb);return 1}};
sb.Date={now:()=>sb.__now};
sb.mapObj={bearing:0,sources:{},layers:[],paints:{},getBearing(){return this.bearing},
 setBearing(b){this.bearing=b},easeTo(o){this.bearing=o.bearing},isZooming:()=>false,
 getSource(id){return this.sources[id]||null},
 addSource(id,o){this.sources[id]={data:o.data,setData(d){this.data=d}}},
 addLayer(l){this.layers.push(l.id)},
 setPaintProperty(id,k,v){this.paints[id+'/'+k]=v}};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,headingUp=true,lastBearingApplied=0,calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0,mapGesturing=false,smHeading=null,smHeadingTs=0,dispWalking=false,ptrSmooth=null,ptrKey="",ptrFrozenKey="",ptrFrozen=false,ptrFrozenGeo=null,curPage="map",journeyPin=null,azRenderPending=false,azDeferred=false;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),extractFn(src,'effHeading'),
 extractFn(src,'bearingRetry'),extractFn(src,'applyHeadingUp'),extractFn(src,'updatePtr'),
 extractFn(src,'ensureNavLine'),extractFn(src,'navLinePaint'),extractFn(src,'renderNavLine'),
 extractFn(src,'scheduleAzRender')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
function pump(){let g=0;while(sb.__raf.length&&g++<200){const q=sb.__raf.splice(0);q.forEach(cb=>cb(sb.__now))}}
function off(e,n,acc){const t=Math.PI/180;return{lat:T.lat+(n/6371000)/t,lng:T.lng+(e/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function arrowDeg(){const m=/rotate\((-?[\d.]+)deg\)/.exec(ptrEl.style.transform||'');
 return m?(((+m[1]+540)%360)-180):null}
function reset(){run('ptrGreen=false;lastBearingApplied=0;smHeading=null;dispWalking=false;ptrSmooth=null;ptrKey="";ptrFrozenKey="";ptrFrozenGeo=null;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey="";applyHeadingUp._ts=0;calmBeyondSince=0;calmBeyondDir=0;bearingStepTs=0;');
 sb.__raf.length=0;sb.gpsCourse=null;sb.gpsCourseTs=0;sb.mapObj.bearing=0;phone=0;
 delete ptrEl._smPh;delete ptrEl._trail;delete ptrEl._devVec;delete ptrEl._ts;delete ptrEl._anim;
 ptrEl.style={};ptrEl.children[0].className='mePtrLine'}
/* tick 100ms like azimuth pushes; phone/walking may be fn(t).
   Position fixed; pin due north of him (tb=0) unless e/n say else. */
function sim(o){const rec=[];
 const loc=off(o.e||0,o.n,o.acc||5);sb.myLoc=loc;sb.dispLoc=loc;
 const steps=Math.round(o.secs*10);
 for(let i=0;i<steps;i++){sb.__now+=100;const t=i/10;
  phone=typeof o.phone==='function'?o.phone(t):o.phone;
  run('dispWalking='+(typeof o.walking==='function'?!!o.walking(t):!!o.walking));
  run('applyHeadingUp();updatePtr()');pump();
  rec.push({a:arrowDeg(),b:sb.mapObj.bearing,g:run('ptrGreen')})}
 return rec}
const travel=(r,k)=>r.reduce((s,v,i)=>s+(i?Math.abs(((v[k]-r[i-1][k]+540)%360)-180):0),0);
const last=r=>r[r.length-1];

/* 1 sitting far, turn phone 0->90: arrow follows to ~90, map frozen */
reset();let r=sim({n:-500,phone:t=>t<2?0:90,walking:false,secs:8});
ok('sitting far turn 90: arrow follows phone (>80)',last(r).a>80,last(r).a&&last(r).a.toFixed(1));
ok('sitting far turn 90: map stays frozen pin-up (travel <1)',travel(r,'b')<1,travel(r,'b').toFixed(2));
ok('sitting far turn 90: yellow (deviated)',last(r).g===false);
/* 2 sitting facing away: arrow points back ~180, map pin-up */
reset();r=sim({n:-500,phone:180,walking:false,secs:8});
ok('sitting facing away: arrow ~180',Math.abs(Math.abs(last(r).a)-180)<15,last(r).a&&last(r).a.toFixed(1));
ok('sitting facing away: map frozen',travel(r,'b')<1,travel(r,'b').toFixed(2));
/* 3 sitting turn back to pin: arrow up, green */
reset();r=sim({n:-500,phone:t=>t<3?90:0,walking:false,secs:9});
ok('sitting turn back: arrow up (<10) green',Math.abs(last(r).a)<10&&last(r).g===true,
 (last(r).a&&last(r).a.toFixed(1))+' green='+last(r).g);
/* 4 sitting near 15m (inside arrival R): freeze must not pin arrow */
reset();r=sim({n:-15,phone:t=>t<2?0:90,walking:false,secs:8});
ok('sitting near 15m turn 90: arrow follows (>70)',last(r).a>70,last(r).a&&last(r).a.toFixed(1));
ok('sitting near 15m: map frozen',travel(r,'b')<1,travel(r,'b').toFixed(2));
/* 5 sitting on pin <=12m: arrow follows, faded */
reset();r=sim({n:-8,phone:t=>t<2?0:-90,walking:false,secs:8});
ok('sitting on pin turn -90: arrow follows (<-70), opacity .25',
 last(r).a<-70&&ptrEl.style.opacity==='.25',(last(r).a&&last(r).a.toFixed(1))+' op='+ptrEl.style.opacity);
/* 6 sitting compass wander +-35: arrow moves with it, map frozen */
reset();r=sim({n:-500,phone:t=>35*Math.sin(t*0.7),walking:false,secs:20});
ok('sitting wander: arrow moves (travel >60) map frozen (<1)',
 travel(r,'a')>60&&travel(r,'b')<1,'arrow '+travel(r,'a').toFixed(0)+' map '+travel(r,'b').toFixed(2));
/* 7 walking deviated 40 far: aim returns to pin — map rotates to
   heading, arrow screen angle settles ~-40 (pin relative), not up */
reset();r=sim({n:-500,phone:40,walking:true,secs:20});
ok('walking deviated 40: map rotates (>30)',last(r).b>30,last(r).b.toFixed(1));
ok('walking deviated 40: arrow aims pin-relative (~-40)',
 Math.abs(last(r).a+40)<12,last(r).a&&last(r).a.toFixed(1));
/* 8 transition sit (phone 90, arrow 90) -> walk deviated 40:
   arrow re-aims to pin-relative, map starts rotating */
reset();r=sim({n:-500,phone:t=>t<5?90:40,walking:t=>t>=5,secs:25});
ok('sit->walk: arrow was ~90 sitting',r[49].a>75,r[49].a&&r[49].a.toFixed(1));
ok('sit->walk: map frozen sitting then rotates walking',
 travel(r.slice(0,50),'b')<1&&last(r).b>30,travel(r.slice(0,50),'b').toFixed(2)+'/'+last(r).b.toFixed(1));
ok('sit->walk: arrow re-aims pin-relative (~-40)',Math.abs(last(r).a+40)<12,last(r).a&&last(r).a.toFixed(1));
/* 9 walking straight green: arrow up, map pin-up (unchanged) */
reset();r=sim({n:-500,phone:t=>20*Math.sin(t*2.2),walking:true,secs:15});
ok('walking straight: map travel <2',travel(r,'b')<2,travel(r,'b').toFixed(2));
/* 10 dashed line sitting: NO location fixes at all, only azimuth
   paints — geometry must upload (armed sitting) and re-upload
   after a style wipe, and clear when the pin is hidden */
reset();hiddenFlag=false;
{const loc=off(0,-500);sb.myLoc=loc;sb.dispLoc=loc;
 sb.mapObj.sources={};sb.mapObj.layers=[];sb.mapObj.paints={};
 run('renderNavLine._sig=undefined;renderNavLine._col=undefined;renderNavLine._from=null;renderNavLine._tgt="";dispWalking=false');
 for(let i=0;i<10;i++){sb.__now+=100;phone=30;run('scheduleAzRender()');pump()}
 const srcObj=sb.mapObj.sources['navlinesrc'];
 const coords=srcObj&&srcObj.data.geometry.coordinates;
 ok('sitting line: geometry uploaded by azimuth paint alone',
  !!coords&&coords.length===2&&Math.abs(coords[1][0]-T.lng)<1e-9&&Math.abs(coords[1][1]-T.lat)<1e-9,
  JSON.stringify(coords));
 ok('sitting line: layers created',sb.mapObj.layers.includes('navline')&&sb.mapObj.layers.includes('navlinecase'),
  sb.mapObj.layers.join(','));
 /* style switch wipes source+layers sitting: next azimuth paint restores */
 sb.mapObj.sources={};sb.mapObj.layers=[];
 for(let i=0;i<5;i++){sb.__now+=100;run('scheduleAzRender()');pump()}
 const c2=sb.mapObj.sources['navlinesrc']&&sb.mapObj.sources['navlinesrc'].data.geometry.coordinates;
 ok('sitting line: re-uploaded after style wipe',!!c2&&c2.length===2,JSON.stringify(c2));
 /* hidden pin sitting: line clears */
 hiddenFlag=true;
 for(let i=0;i<5;i++){sb.__now+=100;run('scheduleAzRender()');pump()}
 const c3=(sb.mapObj.sources['navlinesrc']||{data:{geometry:{coordinates:[1]}}}).data.geometry.coordinates;
 ok('sitting line: clears when pin hidden',c3.length===0,JSON.stringify(c3));
 hiddenFlag=false;}
/* version pins */
ok('APP_VERSION 1.277',src.includes("APP_VERSION='1.277'"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.277 vc278',man.includes('versionName="1.277"')&&man.includes('versionCode="278"'));
ok('build.sh guardian-1.277.apk',fs.readFileSync(dir+'/build.sh','utf8').includes('guardian-1.277.apk'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
