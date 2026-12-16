'use strict';
/* 1.252 — Hilal's orders: (1) hiding the pin hides the distance numbers
   (remaining / on the line) with pin + ring, no measurement chip;
   (2) switching between two places hides the pin at the FIRST place. */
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
let markers=[];
class Marker{constructor(o){this.el=o.element;markers.push(this)}
 setLngLat(c){this.c=c;return this}addTo(m){this.added=true;return this}
 remove(){this.removed=true}}
const navDist={style:{},innerHTML:''};
let saved=null,renders=0;
const sb={console,
 state:{places:[{name:'east',lat:22.1,lng:57.1},{name:'west',lat:22.2,lng:57.2},{name:'far',lat:22.3,lng:57.3}]},
 navTarget:{lat:22.1,lng:57.1},navKind:'place',navTgtMarker:null,navArrowMarker:null,
 journeyPin:null,mapObj:null,myLoc:{lat:22.0,lng:57.0},
 $:id=>id==='navDist'?navDist:null,
 document:{createElement:()=>({className:'',innerHTML:''}),getElementById:()=>null},
 gpsCourse:null,gpsCourseTs:0,phoneHeading:()=>null,angDiff:(a,b)=>Math.abs(((a-b+540)%360)-180),dispLoc:null,
 maplibregl:{Marker},
 L:a=>a,brg:()=>90,hav:()=>575,chipDist:d=>d+' م',
 arrivTick:()=>({arrived:false}),lineRemaining:()=>575,updatePtr(){},
 locCadence(){},openMap(){},renderCompass(){},healMapSoon(){},
 setInterval:()=>1,clearInterval(){},
 GN:{savePlaces:j=>{saved=JSON.parse(j)}},
 renderMapPlaces(){renders++}};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false,ptrSmooth=null,ptrKey=\'\',ptrFrozen=false;',extractFn(src,'navTargetHidden'),extractFn(src,'unhidePlaceAt'),
 extractFn(src,'hidePlaceAt'),extractFn(src,'updateNav'),
 extractFn(src,'ptrHeading'),extractFn(src,'updatePtr'),
 extractFn(src,'openMapAt')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
// (1) visible pin: numbers + ring show
sb.mapObj={};
run('updateNav()');
ok('visible pin: distance chip shown',navDist.style.display==='block'&&navDist.innerHTML.includes('575'));
ok('visible pin: ring drawn',!!sb.navTgtMarker);
// hide pin -> numbers leave with pin + ring, at once and on later ticks
sb.state.places[0].hidden=true;run('updateNav()');
ok('hide pin: distance numbers gone',navDist.style.display==='none');
ok('hide pin: ring gone too',sb.navTgtMarker===null);
run('updateNav();updateNav()');
ok('numbers stay gone on GPS ticks',navDist.style.display==='none');
// signal target exempt: numbers show even at hidden place coords
sb.navKind='w';run('updateNav()');
ok('signal target exempt: numbers show',navDist.style.display==='block');
sb.navKind='place';
// return un-hides: pin + ring + numbers together
run('unhidePlaceAt(22.1,57.1)');run('updateNav()');
ok('return: numbers back with pin',navDist.style.display==='block'&&!!sb.navTgtMarker);
// (2) switching east -> west hides east pin, shows west
sb.mapObj=null; // openMapAt interval stubbed, no camera work
run('openMapAt(22.2,57.2)');
ok('switch: first place pin hidden',sb.state.places[0].hidden===true);
ok('switch: new place pin visible',!sb.state.places[1].hidden);
ok('switch: target is west',sb.navTarget.lat===22.2&&sb.navTarget.lng===57.2);
ok('switch: hiding saved',!!saved&&saved[0].hidden===true);
ok('switch: unrelated place untouched',!sb.state.places[2].hidden);
// switch back west -> east: west hides, east returns
run('openMapAt(22.1,57.1)');
ok('switch back: west pin hidden',sb.state.places[1].hidden===true);
ok('switch back: east pin visible again',sb.state.places[0].hidden===false);
// re-opening same target hides nothing
run('openMapAt(22.1,57.1)');
ok('same target reopened: pin stays visible',sb.state.places[0].hidden===false);
// switching to a signal does not hide the place pin
run("openMapAt(22.9,57.9,'w')");
ok('signal switch: place pin untouched',sb.state.places[0].hidden===false);
// switching from signal to a place hides no place
run('openMapAt(22.2,57.2)');
ok('from signal: east untouched, west shown',sb.state.places[0].hidden===false&&sb.state.places[1].hidden===false);
// hidePlaceAt idempotent / unknown coords
ok('hidePlaceAt unknown coords no-op',run('hidePlaceAt(1,1)')===false);
// (3) Hilal's addition: pointer colour — green does not stay after hiding
const ptrLine={className:'mePtrLine'};
const ptrEl={style:{},children:[ptrLine]};
sb.document.getElementById=id=>id==='mePtr'?ptrEl:null;
sb.mapObj={getBearing:()=>0};
sb.gpsCourse=90;sb.gpsCourseTs=Date.now(); // heading straight at target (brg stub 90)
sb.angDiff=(a,b)=>Math.abs(((a-b+540)%360)-180);
sb.phoneHeading=()=>90;
sb.navTarget={lat:22.1,lng:57.1};sb.navKind='place';sb.state.places[0].hidden=false;
run('updateNav()');
ok('aligned visible pin: pointer green',ptrLine.className==='mePtrLine on'&&run('ptrGreen')===true);
sb.state.places[0].hidden=true;run('updateNav()');
ok('hide pin: pointer back to original colour',ptrLine.className==='mePtrLine'&&run('ptrGreen')===false);
ok('hide pin: numbers gone with colour reset',navDist.style.display==='none');
run('updatePtr();updatePtr()');
ok('pointer stays original colour on ticks',ptrLine.className==='mePtrLine');
// frozen arrival zone: colour reset must beat the freeze early-return
sb.state.places[0].hidden=false;run('updateNav()');
ok('return aligned: green re-earned',ptrLine.className==='mePtrLine on');
const havFar=sb.hav;sb.hav=()=>10; // inside R, ptrSmooth seeded -> frozen
sb.state.places[0].hidden=true;run('updatePtr()');
ok('frozen zone hide: colour still reset',ptrLine.className==='mePtrLine'&&run('ptrGreen')===false);
sb.hav=havFar;
// static wiring + version
ok('chip gated on navTargetHidden',extractFn(src,'updateNav').includes("if(nd&&navTargetHidden())nd.style.display='none'"));
ok('openMapAt hides previous place',extractFn(src,'openMapAt').includes('hidePlaceAt(navTarget.lat,navTarget.lng)'));
ok('pointer colour gated on hidden pin',extractFn(src,'updatePtr').includes('if(navTargetHidden()){ptrGreen=false'));
ok('version 1.252',src.includes("const APP_VERSION='1.252';"));
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
