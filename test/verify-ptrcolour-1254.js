'use strict';
/* 1.254 — Hilal's order: faster arrow colour response both ways,
   yellow -> green when he aligns, green -> yellow when he deviates.
   Lag sources: ptrHeading() judged by GPS course for up to 8 s (course
   itself refreshes only every >=6 m walked), ignoring the phone's front
   meanwhile; and the 18/26 deg dead band. Now: course rules only while
   fresh (2.5 s), then the phone's front answers at once; band 21/25. */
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
const sb={console,
 document:{getElementById:id=>id==='mePtr'?ptr:null},
 navTarget:{lat:22.01,lng:57.0},myLoc:{lat:22.0,lng:57.0,acc:4},dispLoc:null,
 mapObj:{getBearing:()=>0},
 gpsCourse:null,gpsCourseTs:0,
 phoneHeading:()=>phone,
 navTargetHidden:()=>false,
 L:a=>a};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false;',
 extractFn(src,'hav'),extractFn(src,'brg'),extractFn(src,'angDiff'),
 extractFn(src,'ptrHeading'),extractFn(src,'updatePtr')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
const green=()=>line.className==='mePtrLine on';
// target due north (tb=0). Aligning: stale course east, phone front north.
sb.gpsCourse=90;sb.gpsCourseTs=Date.now()-4000;phone=0;run('updatePtr()');
ok('align: phone front answers once course is 4 s old -> green',green(),line.className);
// Deviating: stale course north, phone front east.
sb.gpsCourse=0;sb.gpsCourseTs=Date.now()-4000;phone=90;run('updatePtr()');
ok('deviate: phone front answers once course is 4 s old -> yellow',!green(),line.className);
// Fresh course still rules while walking (phone front ignored).
sb.gpsCourse=0;sb.gpsCourseTs=Date.now()-1000;phone=90;run('updatePtr()');
ok('fresh course (1 s) still rules -> green',green(),line.className);
sb.gpsCourse=90;sb.gpsCourseTs=Date.now()-1000;phone=0;run('updatePtr()');
ok('fresh deviating course still rules -> yellow',!green(),line.className);
// Narrower band: green at 21, holds to 24, yellow at 25, back at 21.
sb.gpsCourse=null;phone=21;run('updatePtr()');
ok('align within 21 deg -> green',green(),line.className);
phone=24;run('updatePtr()');
ok('holds green at 24 deg (no flicker)',green(),line.className);
phone=25;run('updatePtr()');
ok('deviate to 25 deg -> yellow',!green(),line.className);
phone=22;run('updatePtr()');
ok('stays yellow at 22 deg (band)',!green(),line.className);
phone=20;run('updatePtr()');
ok('realign to 20 deg -> green again',green(),line.className);
// Hidden pin still resets colour (1.252 preserved).
sb.navTargetHidden=()=>true;phone=0;run('updatePtr()');
ok('hidden pin: no green',!green(),line.className);
ok('version 1.254',src.includes("APP_VERSION='1.254'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
