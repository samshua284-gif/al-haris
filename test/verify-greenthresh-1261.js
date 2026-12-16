'use strict';
/* 1.261 — Hilal's field report: the arrow turned green BEFORE it
   paralleled/equalled the pin direction. The 21/25 deg band (1.254)
   earned green up to 21 deg off. Green now means parallel: earned
   only within 8 deg of the pin bearing, lost at 13 deg (5 deg
   hysteresis, no boundary flicker). 1.258 lagging-chord guard and
   1.260 near-pin thresholds follow the same band. */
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
let phone=null;
const T={lat:22.9333,lng:57.5333};
const sb={console,__now:1000000,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 navTarget:{lat:T.lat,lng:T.lng},myLoc:null,dispLoc:null,
 mapObj:{getBearing:()=>0},
 gpsCourse:null,gpsCourseTs:0,
 phoneHeading:()=>phone,
 navTargetHidden:()=>false,
 requestAnimationFrame:()=>{},
 performance:{now:()=>sb.__now},
 L:a=>a};
sb.Date={now:()=>sb.__now};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrChordHoldSince=0,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false,ptrFrozenKey=\'\';',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
const green=()=>line.className==='mePtrLine on';
function off(eastM,northM,acc){const t=Math.PI/180;return{
 lat:T.lat+(northM/6371000)/t,
 lng:T.lng+(eastM/(6371000*Math.cos(T.lat*t)))/t,acc:acc||5}}
function step(ms){sb.__now+=ms;run('updatePtr()')}
function reset(){run('ptrGreen=false;ptrChordHoldSince=0;ptrSmooth=null;ptrKey=\'\';ptrFrozen=false;ptrFrozenKey=\'\';');
 sb.gpsCourse=null;sb.gpsCourseTs=0;sb.navTargetHidden=()=>false;sb.dispLoc=null;delete ptr._ts;delete ptr._anim}

// pin due north (tb=0), far (100 m). Graduated approach, both sides:
// yellow at 25/21/15/13/12/10/9, green only at <=8.
for(const side of [1,-1]){
 reset();sb.myLoc=off(0,-100);
 for(const a of [25,21,15,13,12,10,9]){
  phone=side*a;step(50);
  ok((side>0?'right':'left')+' '+a+' deg off: still YELLOW (not parallel yet)',!green(),line.className);
 }
 phone=side*8;step(50);
 ok((side>0?'right':'left')+' 8 deg off: GREEN (parallel)',green(),line.className);
 // hysteresis: drifting back out holds green until 13
 for(const a of [10,12]){
  phone=side*a;step(50);
  ok((side>0?'right':'left')+' green holds at '+a+' deg (hysteresis, no flicker)',green(),line.className);
 }
 phone=side*13;step(50);
 ok((side>0?'right':'left')+' 13 deg off: YELLOW again',!green(),line.className);
 phone=0;step(50);
 ok((side>0?'right':'left')+' 0 deg: GREEN',green(),line.className);
 // boundary jitter 7<->12 never flickers once green
 let flick=0,prev=green();
 for(let i=0;i<40;i++){phone=side*(i%2?12:7);step(50);if(green()!==prev)flick++;prev=green()}
 ok((side>0?'right':'left')+' jitter 7-12 deg: zero colour flicker',flick===0&&green(),'flick='+flick);
}

// 1.258 kept: lagging chord (fresh course 32 off) with front parallel
// holds green; front truly deviated (20) with same chord -> yellow.
reset();sb.myLoc=off(0,-100);phone=0;step(50);
ok('aligned: green',green(),line.className);
sb.gpsCourse=32;sb.gpsCourseTs=sb.__now;step(50);
ok('lagging chord 32, front parallel: green holds (1.258)',green(),line.className);
phone=20;step(50);
ok('chord 32 + front deviated 20: YELLOW (real deviation)',!green(),line.className);

// 1.260 kept, stricter: near pin 19 m aligned within 8 frozen green;
// deviation 20 deg near -> yellow live; <=12 m freeze absolute.
reset();sb.myLoc=off(0,-19);phone=5;step(50);step(50); // first inside-R fix seeds (1.238), then freeze latches
ok('19 m, 5 deg off: frozen green',green()&&run('ptrFrozen')===true,line.className);
phone=20;step(50);
ok('19 m deviated 20 deg: YELLOW (1.260 live, stricter band)',!green(),line.className);
phone=0;step(50);
ok('19 m realigned 0 deg: green again',green(),line.className);
reset();sb.myLoc=off(0,-10);phone=0;step(50);
const t1=ptr.style.transform;
phone=60;step(50);
ok('10 m deviated 60: arrival freeze absolute (unchanged)',
 green()&&ptr.style.transform===t1,line.className+' '+ptr.style.transform);

// hidden pin: no green even parallel (1.252 kept)
reset();sb.myLoc=off(0,-100);phone=0;step(50);sb.navTargetHidden=()=>true;step(50);
ok('hidden pin parallel: no green',!green(),line.className);

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
