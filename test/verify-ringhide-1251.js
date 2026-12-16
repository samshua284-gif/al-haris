'use strict';
/* 1.251 — Hilal's order: after hiding the pin from the map, the yellow
   target ring disappears with it and never stays alone. Returning
   (1.250 un-hide) brings pin + ring back together. */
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
let saved=null;
const sb={console,
 state:{places:[{name:'east',lat:22.1,lng:57.1},{name:'other',lat:22.2,lng:57.2,hidden:true}]},
 navTarget:{lat:22.1,lng:57.1},navKind:'place',navTgtMarker:null,navArrowMarker:null,
 journeyPin:null,mapObj:{},myLoc:{lat:22.0,lng:57.0},
 $:id=>id==='navDist'?navDist:null,
 document:{createElement:()=>({className:'',innerHTML:''})},
 maplibregl:{Marker},
 L:a=>a,brg:()=>90,hav:()=>575,chipDist:d=>d+' م',
 arrivTick:()=>({arrived:false}),lineRemaining:()=>null,updatePtr(){},
 GN:{savePlaces:j=>{saved=JSON.parse(j)}},renderMapPlaces(){}};
vm.createContext(sb);
vm.runInContext([extractFn(src,'navTargetHidden'),extractFn(src,'unhidePlaceAt'),
 extractFn(src,'updateNav')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
// visible target pin: ring drawn
run('updateNav()');
ok('visible pin: ring drawn',!!sb.navTgtMarker&&sb.navTgtMarker.added&&sb.navTgtMarker.el.className==='navTgt');
const ring1=sb.navTgtMarker;
// hide the pin (what the popup handler does) + updateNav: ring leaves at once
sb.state.places[0].hidden=true;run('updateNav()');
ok('hide pin: ring removed, not alone',sb.navTgtMarker===null&&ring1.removed===true);
ok('navTargetHidden true while hidden',run('navTargetHidden()')===true);
// GPS ticks keep calling updateNav: ring must not come back
run('updateNav();updateNav()');
ok('ring stays gone on later ticks',sb.navTgtMarker===null&&markers.length===1);
// return: un-hide (1.250 path) + updateNav: pin + ring together again
ok('return un-hides place',run('unhidePlaceAt(22.1,57.1)')===true&&sb.state.places[0].hidden===false&&!!saved);
run('updateNav()');
ok('return: ring back with pin',!!sb.navTgtMarker&&sb.navTgtMarker.added&&markers.length===2);
// signal target at a hidden place's coords keeps its ring
sb.state.places[0].hidden=true;sb.navKind='w';run('updateNav()');
ok('signal target exempt: ring stays',!!sb.navTgtMarker&&run('navTargetHidden()')===false);
// duplicate: a visible place at same coords means pin shows, ring shows
sb.navKind='place';
sb.state.places.push({name:'east2',lat:22.1,lng:57.1});
run('updateNav()');
ok('visible duplicate at coords: ring stays',!!sb.navTgtMarker&&run('navTargetHidden()')===false);
// hiding a DIFFERENT place does not touch the target ring
sb.state.places[2].hidden=true; // now both east places hidden
run('updateNav()');
ok('both duplicates hidden: ring gone',sb.navTgtMarker===null);
sb.navTarget={lat:22.2,lng:57.2};sb.state.places[1].hidden=false;run('updateNav()');
ok('other visible target: ring drawn',!!sb.navTgtMarker);
// no target
sb.navTarget=null;
ok('no target: navTargetHidden false',run('navTargetHidden()')===false);
// static wiring
ok('hide handler refreshes nav at once',src.includes('try{updateNav()}catch(_){} // 1.251'));
ok('ring gated in updateNav',extractFn(src,'updateNav').includes('if(navTargetHidden()){'));
ok('version 1.251',src.includes("const APP_VERSION='1.251';"));
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
