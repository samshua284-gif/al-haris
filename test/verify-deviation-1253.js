'use strict';
/* 1.253 — Hilal's field report: he deviated from the path and both
   «المتبقّي» (remaining) and «على الخط» (on the line) stopped counting
   metres for a minute, until he returned to the path.
   Root cause: lineRemaining() was pure projection onto the origin->target
   line, so sideways deviation changed it by exactly 0; and chipDist()
   rounded metres to the nearest 5, so the direct distance (which grows
   only quadratically when walking sideways) sat on one value.
   Fix: on-the-line remaining = along-line remainder + sideways deviation
   (the walk back to the line counts, metre by metre), and the chip
   counts single metres. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
 throw new Error('unbalanced '+name)}
const sb={console,L:a=>a,navLine:null,myLoc:null};
vm.createContext(sb);
vm.runInContext([extractFn(src,'hav'),extractFn(src,'fmtDist'),extractFn(src,'chipDist'),
 extractFn(src,'lineRemaining')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
// origin west, target 575 m due east (his screenshot's distance)
const oLat=22.0,oLng=57.0,R=6371000,rad=Math.PI/180;
const mLat=m=>m/R/rad, mLng=m=>m/(R*Math.cos(oLat*rad))/rad;
const tLat=oLat,tLng=oLng+mLng(575);
sb.navLine={oLat,oLng,tLat,tLng};
const at=(east,north)=>{sb.myLoc={lat:oLat+mLat(north),lng:oLng+mLng(east)}};
const dd=()=>run('hav(myLoc.lat,myLoc.lng,'+tLat+','+tLng+')');
const lr=()=>run('lineRemaining()');
const chip=m=>run('chipDist('+m+')');
// on the path at the origin: both read 575
at(0,0);
ok('start on path: remaining 575',Math.abs(dd()-575)<0.5,dd());
ok('start on path: on-the-line 575',Math.abs(lr()-575)<0.5,lr());
// deviate sideways (north) 1.4 m/s for a minute = 84 m, no forward progress
const lrVals=[],ddChips=[];
for(let s=1;s<=60;s++){at(0,1.4*s);lrVals.push(lr());ddChips.push(chip(dd()))}
ok('deviating: on-the-line counts every metre up',lrVals.every((v,i)=>i===0||v-lrVals[i-1]>1.3&&v-lrVals[i-1]<1.5),
   'first '+lrVals[0]+' last '+lrVals[59]);
ok('deviating a minute: on-the-line 575 -> ~659',Math.abs(lrVals[59]-659)<1,lrVals[59]);
ok('deviating: remaining chip counts single metres',new Set(ddChips).size>=5,[...new Set(ddChips)].join(','));
ok('deviating a minute: remaining 575 -> 581',ddChips[59]==='581 م',ddChips[59]);
// return to the path: both count back down to 575
const back=[];
for(let s=59;s>=0;s--){at(0,1.4*s);back.push(lr())}
ok('returning: on-the-line counts down metre by metre',back.every((v,i)=>i===0||back[i-1]-v>1.3&&back[i-1]-v<1.5));
at(0,0);
ok('back on path: both 575 again',Math.abs(dd()-575)<0.5&&Math.abs(lr()-575)<0.5,dd()+'/'+lr());
// walking the line toward the target: both fall together
at(60,0);
ok('on line toward target 60 m: both 515',Math.abs(dd()-515)<0.5&&Math.abs(lr()-515)<0.5,dd()+'/'+lr());
// walking backward along the line: both rise
at(-60,0);
ok('backward 60 m: on-the-line 635',Math.abs(lr()-635)<0.5,lr());
// diagonal deviation (45 deg off the line): both keep counting down
at(42,42);
ok('diagonal deviation: on-the-line = 533+42=575 area, remaining < 575',Math.abs(lr()-575)<1&&dd()<575,dd()+'/'+lr());
// level with the target but sideways: on-the-line = the sideways walk back
at(575,30);
ok('level with target, 30 m sideways: on-the-line 30',Math.abs(lr()-30)<0.5,lr());
// chip counts single metres, km formats untouched
ok('chipDist single metres',chip(486.4)==='486 م'&&chip(484.6)==='485 م'&&chip(999.4)==='999 م');
ok('chipDist km unchanged',chip(1500)==='1.50 كم'&&chip(12345)==='12.3 كم');
ok('version 1.253',src.includes("APP_VERSION='1.253'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
