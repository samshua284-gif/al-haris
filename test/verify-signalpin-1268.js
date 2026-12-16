'use strict';
/* 1.268 — Hilal's field report (screenshot): heading to a signal
   from the signal map left the previous direction's pin standing
   on the map beside the signal's yellow ring. Signal targets
   (kind 'w') never touched saved places. Now heading to a signal
   hides every saved pin (saved, never deleted), and heading back
   to a place shows it again. All signal paths funnel through
   openMapAt(lat,lng,'w'). */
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
vm.runInContext([extractFn(src,'focusPlaceAt'),extractFn(src,'hideAllPlacePins'),extractFn(src,'openMapAt')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
const vis=()=>sb.state.places.map(p=>p.hidden?'0':'1').join('');
// heading to a pin first: that pin alone (1.259 rule intact)
run('openMapAt(22.2,57.2)');
ok('place first: target pin alone visible',vis()==='010',vis());
// heading to a signal: previous pin hides (the screenshot case)
run("openMapAt(22.9,57.9,'w')");
ok('signal: previous pin hidden, none standing',vis()==='000',vis());
ok('signal: hiding saved to storage',!!saved&&saved.every(p=>p.hidden===true));
ok('signal: navKind is w',sb.navKind==='w');
// merely-visible pins also hide on heading to a signal
sb.state.places[0].hidden=false;sb.state.places[2].hidden=false;
run("openMapAt(22.8,57.8,'w')");
ok('signal: merely-visible pins hide too',vis()==='000',vis());
// signal at a saved place's own coordinates still hides the pin
sb.state.places[1].hidden=false;
run("openMapAt(22.2,57.2,'w')");
ok('signal at pin coords: pin hidden, ring alone',vis()==='000',vis());
// heading back to a place shows it again, others stay hidden
run('openMapAt(22.2,57.2)');
ok('return to place: pin shows again alone',vis()==='010',vis());
// place -> signal -> other place
run("openMapAt(22.9,57.9,'w')");
run('openMapAt(22.3,57.3)');
ok('signal then other place: that pin alone',vis()==='001',vis());
// hideAllPlacePins idempotent when all hidden
run("openMapAt(22.9,57.9,'w')");
ok('hideAll already-hidden: no change',run('hideAllPlacePins()')===false);
// places are saved, never deleted
ok('places still saved (3)',sb.state.places.length===3&&saved.length===3);
// static wiring: every signal path funnels through openMapAt 'w'
const om=extractFn(src,'openMapAt');
ok('openMapAt hides pins for signal, focuses place otherwise',
   om.includes("if(kind==='w')hideAllPlacePins();else focusPlaceAt(lat,lng)"));
ok('signal map tap path uses openMapAt w',src.includes("if(w.lat&&w.lng)openMapAt(w.lat,w.lng,'w')"));
ok('hunt best path uses openMapAt w',src.includes("openMapAt(huntBest.lat,huntBest.lng,'w')"));
ok('nearest signal path uses openMapAt w',src.includes("openMapAt(near.lat,near.lng,'w')"));
ok('return list signal path uses openMapAt w',src.includes("openMapAt(t.lat,t.lng,'w')"));
ok('version 1.268',src.includes("const APP_VERSION='1.268';"));
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
