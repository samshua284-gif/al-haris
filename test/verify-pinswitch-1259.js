'use strict';
/* 1.259 — Hilal's field report (screenshot): heading to another pin
   left the previous pin standing on the map. 1.252 hid only the
   previous navTarget; a merely-visible pin (just pinned, shown
   before a restart, never the armed target) survived. Now opening
   navigation to a place shows that pin alone, every other saved
   pin hides, and heading back shows it again — all switching paths
   funnel through openMapAt. */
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
let saved=null,renders=0;
const sb={console,
 state:{places:[
  {name:'east',lat:22.1,lng:57.1},
  {name:'west',lat:22.2,lng:57.2},
  {name:'far',lat:22.3,lng:57.3}]},
 navTarget:null,navKind:'place',journeyPin:null,mapObj:null,
 myLoc:{lat:22.0,lng:57.0},
 hav:()=>575,locCadence(){},openMap(){},renderCompass(){},healMapSoon(){},
 updateNav(){},setInterval:()=>1,clearInterval(){},
 GN:{savePlaces:j=>{saved=JSON.parse(j)}},
 renderMapPlaces(){renders++}};
vm.createContext(sb);
vm.runInContext([extractFn(src,'focusPlaceAt'),extractFn(src,'openMapAt')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
const vis=()=>sb.state.places.map(p=>p.hidden?'0':'1').join('');
// restart case: no armed target, every pin visible (the screenshot)
run('openMapAt(22.2,57.2)');
ok('no prior target: target pin alone visible',vis()==='010',vis());
ok('hiding saved to storage',!!saved&&saved[0].hidden===true&&saved[2].hidden===true&&!saved[1].hidden);
// switch to another pin: previous hides, new shows
run('openMapAt(22.1,57.1)');
ok('switch: previous pin hidden, new pin shown',vis()==='100',vis());
// merely-visible pin (never the target) also hides on switch
sb.state.places[2].hidden=false; // far shown again by hand
run('openMapAt(22.2,57.2)');
ok('merely-visible pin hides too',vis()==='010',vis());
// return to the first pin shows it again
run('openMapAt(22.3,57.3)');
ok('return: that pin shows, others hide',vis()==='001',vis());
// re-opening the same target keeps it shown, others hidden
run('openMapAt(22.3,57.3)');
ok('same target reopened: still alone',vis()==='001',vis());
// duplicate places at target coordinates both show
sb.state.places.push({name:'far2',lat:22.3,lng:57.3,hidden:true});
run('openMapAt(22.3,57.3)');
ok('duplicates at target both show',vis()==='0011',vis());
sb.state.places.pop();
// signal switch never touches place pins
run("openMapAt(22.9,57.9,'w')");
ok('signal switch: place pins untouched',vis()==='001',vis());
// from signal back to a place focuses it alone
run('openMapAt(22.1,57.1)');
ok('from signal: place pin alone',vis()==='100',vis());
// focusPlaceAt idempotent when already focused
ok('focus already-focused: no change',run('focusPlaceAt(22.1,57.1)')===false);
// static wiring: every switching path funnels through openMapAt
const om=extractFn(src,'openMapAt');
ok('openMapAt focuses target pin',om.includes("if(kind!=='w')focusPlaceAt(lat,lng)"));
ok('old previous-only hide gone',!src.includes('hidePlaceAt(')&&!src.includes('unhidePlaceAt('));
ok('return list path uses openMapAt',src.includes('unhidePlace(p);openMapAt(p.lat,p.lng)'));
ok('home arrow path uses openMapAt',src.includes('openMapAt(t.lat,t.lng,t.kind)'));
ok('journey pin path uses openMapAt',src.includes('journeyPin={lat:p.lat,lng:p.lng};unhidePlace(p);openMapAt(p.lat,p.lng)'));
ok('version 1.259',src.includes("const APP_VERSION='1.259';"));
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
