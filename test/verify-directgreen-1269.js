'use strict';
/* 1.269 — Hilal's field report (screenshot, remaining 130 m): heading
   straight at the pin, arrow up toward the pin, yet yellow — not at
   every distance, only some. Earn witnesses were the phone front
   (<=10 deg) and the fresh 6 m GPS course chord (<=10 deg, fresh
   2.5 s): a front held angled / compass offset >10 deg plus a noisy
   short chord >10 deg in a poor-accuracy stretch meant green was
   never earned while walking straight at the pin. Fix: a travel
   witness — bearing of the last >=15 m actually travelled (dispLoc)
   vs pin bearing, <=12 deg earns; and the course chord may earn
   while <=8 s old if the front is not plainly deviated. The 2 m
   lateral hold (1.264) and anti-flicker rules (1.265) stand:
   continuing shallow deviation and sustained parallel offset stay
   yellow, no reset cycle. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c===String.fromCharCode(10))st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c===String.fromCharCode(92))k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
 throw new Error('unbalanced '+name)}
const line={className:'mePtrLine'};
const ptr={style:{},children:[line]};
let phone=null,bearing=0;
const T={lat:22.9333,lng:57.5333};
const sb={console,__now:1000000,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 mapObj:{getBearing:()=>bearing},
 gpsCourse:null,gpsCourseTs:0,
 phoneHeading:()=>phone,
 navTargetHidden:()=>false,
 requestAnimationFrame:()=>{},
 performance:{now:()=>sb.__now},
 L:a=>a};
sb.Date={now:()=>sb.__now};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrChordHoldSince=0,ptrChordBlock=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\',ptrFrozenGeo=null,ptrGreenLine=null,ptrCrossBlock=0;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'ptrCrossTrack'),extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
const green=()=>line.className==='mePtrLine on';
function off(eastM,northM,acc){const t=Math.PI/180;return{
 lat:T.lat+(northM/6371000)/t,
 lng:T.lng+(eastM/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function step(ms){sb.__now+=ms;run('updatePtr()')}
function reset(){run('ptrGreen=false;ptrChordHoldSince=0;ptrChordBlock=false;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';ptrFrozenGeo=null;ptrGreenLine=null;ptrCrossBlock=0;');
 sb.gpsCourse=null;sb.gpsCourseTs=0;sb.navTargetHidden=()=>false;sb.dispLoc=null;
 for(const k of Object.keys(ptr))if(k!=='style'&&k!=='children')delete ptr[k];
 ptr.style.opacity='1'}
// Walk due north (straight at pin) from distM south, 1.4 m/s, front
// offset offDeg, fresh course chord noisy at chordDeg. Returns the
// distance remaining when green first appeared (-1 never).
function walkDirect(distM,offDeg,chordDeg,stopM){
 reset();let y=-distM,greenAt=-1;
 for(let i=0;i<2000&&-y>(stopM||15);i++){
  sb.myLoc=off(0,y);phone=offDeg;
  sb.gpsCourse=chordDeg;sb.gpsCourseTs=sb.__now;
  step(1000);y+=1.4;
  if(green()&&greenAt<0)greenAt=-y;
 }
 return greenAt;
}
// Screenshot case: 130 m, front +18, chord +16 — never green before
let g=walkDirect(130,18,16);
ok('130 m straight at pin, front+18 chord+16: GREEN earned',g>0,'greenAt='+g);
ok('130 m: green earned within first 25 m walked',g>105,'greenAt='+g);
ok('130 m: still GREEN near pin',green(),line.className);
// Other distances, both sides
for(const [dist,offDeg,chord] of [[500,-18,-16],[500,18,16],[50,18,16],[50,-18,-16],[1000,20,15]]){
 g=walkDirect(dist,offDeg,chord,Math.max(15,dist-60));
 ok(dist+' m straight, front'+offDeg+' chord'+chord+': GREEN',g>0&&green(),'greenAt='+g+' '+line.className);
}
// Real deviation walk 25 deg: travel witness must NOT earn
reset();phone=25;
for(let i=0;i<40;i++){const d=i*1.4;sb.myLoc=off(d*Math.sin(25*Math.PI/180),-300+d*Math.cos(25*Math.PI/180));
 sb.gpsCourse=25;sb.gpsCourseTs=sb.__now;step(1000)}
ok('deviation walk 25 deg: stays YELLOW',!green(),line.className);
// Deviation walk 18 deg: travel dev 18 > 12, front 18 > 10: yellow
reset();phone=18;
for(let i=0;i<40;i++){const d=i*1.4;sb.myLoc=off(d*Math.sin(18*Math.PI/180),-300+d*Math.cos(18*Math.PI/180));
 sb.gpsCourse=18;sb.gpsCourseTs=sb.__now;step(1000)}
ok('deviation walk 18 deg: stays YELLOW',!green(),line.className);
// 2 m hold stands: earn green, sustained parallel offset 2.4 m
// yellows and travel-parallel must not flash it back (no cycle)
reset();sb.myLoc=off(0,-500);phone=0;for(let i=0;i<5;i++)step(200);
ok('parallel earns GREEN (setup)',green(),line.className);
let flashes=0,wasGreen=true;
for(let i=0;i<60;i++){sb.myLoc=off(2.4,-480+i*1.4);phone=0;
 sb.gpsCourse=0;sb.gpsCourseTs=sb.__now;step(1000);
 if(green()&&!wasGreen)flashes++;wasGreen=green()}
ok('sustained parallel offset 2.4 m: YELLOW, no green flash cycle',!green()&&flashes===0,'flashes='+flashes+' '+line.className);
// Continuing shallow deviation after perp yellow: perp growing,
// travel dev 8 same side — must stay yellow (no line reset cycle)
reset();sb.myLoc=off(0,-500);phone=0;for(let i=0;i<5;i++)step(200);
phone=25;sb.myLoc=off(2.1,-480);step(200);step(200);
ok('perp 2.1 m heading 25: YELLOW (setup)',!green(),line.className);
let reEarned=false;
for(let i=0;i<40;i++){const d=i*1.4;
 sb.myLoc=off(2.1+d*Math.sin(8*Math.PI/180),-480+d*Math.cos(8*Math.PI/180));
 phone=8;sb.gpsCourse=8;sb.gpsCourseTs=sb.__now;step(1000);
 if(green())reEarned=true}
ok('continuing shallow deviation 8 deg, perp growing: stays YELLOW',!reEarned&&!green(),line.className);
// Direct at pin after perp yellow: perp shrinking re-earns before <1 m
reset();sb.myLoc=off(0,-500);phone=0;for(let i=0;i<5;i++)step(200);
phone=25;sb.myLoc=off(4,-480);step(200);step(200);
ok('perp 4 m: YELLOW (setup)',!green(),line.className);
// walk straight at pin from (4,-480): front offset +18, chord +16
g=-1;
for(let i=0;i<200;i++){const f=Math.max(0,1-i*1.4/480);
 sb.myLoc=off(4*f,-480*f);phone=18;sb.gpsCourse=16;sb.gpsCourseTs=sb.__now;step(1000);
 if(green()){g=480*f;break}}
ok('direct at pin after offset: GREEN re-earned (perp shrinking)',g>0,'greenAtRemaining='+g);
// Stale aligned course earns while front offset, front not deviated
reset();sb.myLoc=off(0,-130);phone=18;
sb.gpsCourse=5;sb.gpsCourseTs=sb.__now-5000;step(100);
ok('course 5 deg, 5 s old, front+18: GREEN',green(),line.className);
// Course too old + front offset + no travel yet: yellow (no witness)
reset();sb.myLoc=off(0,-130);phone=18;
sb.gpsCourse=5;sb.gpsCourseTs=sb.__now-9000;step(100);
ok('course 9 s old, front+18, standing: YELLOW',!green(),line.className);
// Stale course must not earn while front plainly deviated (turned away)
reset();sb.myLoc=off(0,-130);phone=60;
sb.gpsCourse=5;sb.gpsCourseTs=sb.__now-5000;step(100);
ok('stale course + front 60 deg off: YELLOW',!green(),line.className);
// Near pin direct: segment completing at ~19 m earns inside R
g=walkDirect(45,18,16,12);
ok('45 m -> near straight, front+18 chord+16: GREEN near pin',g>0&&green(),'greenAt='+g+' '+line.className);
// Hidden pin: no green even travelling direct
reset();sb.navTargetHidden=()=>true;phone=18;
for(let i=0;i<30;i++){sb.myLoc=off(0,-130+i*1.4);sb.gpsCourse=16;sb.gpsCourseTs=sb.__now;step(1000)}
ok('hidden pin travelling direct: no green',!green(),line.className);
ok('version 1.269',src.includes("APP_VERSION='1.269'"));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
