'use strict';
/* 1.278 — Hilal: (1) closing the app while heading to a pin and
   reopening left the pin standing on the map — hide it on fresh
   open. (2) Beside «إغلاق» the location-settings button sometimes
   appeared while location was already working — show it only when
   the phone's Location is actually off. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const css=fs.readFileSync(dir+'/style.css','utf8');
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

let saved=null,repaints=0;
const els={};
function mkEl(){const cls=new Set();return{textContent:'',classList:{
  add:c=>cls.add(c),remove:c=>cls.delete(c),
  toggle:(c,f)=>{if(f===undefined)f=!cls.has(c);f?cls.add(c):cls.delete(c);return f},
  contains:c=>cls.has(c)}}}
els.locStatus=mkEl();els.btnLocSettings=mkEl();
const sb={console,uiLang:'ar',state:{},sig:{},myLoc:null,
  L:(ar,en)=>ar,
  $:id=>els[id]||null,
  GN:{savePlaces:s=>{saved=JSON.parse(s)}},
  renderMapPlaces:()=>{repaints++}};
vm.createContext(sb);
vm.runInContext(['let startupPinsHidden=false;',
  extractFn(src,'hideAllPlacePins'),extractFn(src,'hidePinsOnStartup'),
  extractFn(src,'fixAgeMs'),extractFn(src,'fmtAge'),extractFn(src,'renderLocStatus')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);

/* --- 1) pin hidden on fresh open, once only --- */
sb.state={places:[{name:'a',lat:1,lng:2},{name:'b',lat:3,lng:4,hidden:true}]};
ok('startup hides visible pin',run('hidePinsOnStartup()')===true&&sb.state.places[0].hidden===true);
ok('startup persists hidden',!!saved&&saved[0].hidden===true&&saved.length===2);
ok('places stay saved, none deleted',sb.state.places.length===2);
sb.state.places[0].hidden=false; // he heads back to it (focusPlaceAt)
ok('later refresh does not re-hide headed pin',run('hidePinsOnStartup()')===false&&sb.state.places[0].hidden===false);
run('startupPinsHidden=false');saved=null;
sb.state={};
ok('no places loaded yet: no-op, flag unset',run('hidePinsOnStartup()')===false&&run('startupPinsHidden')===false);
sb.state={places:[{name:'c',lat:5,lng:6,hidden:true}]};
ok('all already hidden: no save',run('hidePinsOnStartup()')===false&&saved===null);
ok('refresh wires startup hide',/hidePinsOnStartup\(\); \/\/ 1\.278/.test(src));

/* --- 2) loc-settings button only when Location actually off --- */
const now=Date.now();
function btnShown(){return !els.btnLocSettings.classList.contains('hidden')}
sb.myLoc={lat:1,lng:2,acc:5,at:now-10*60000};sb.sig={locOn:true};run('renderLocStatus()');
ok('stale fix + location ON: button hidden',!btnShown(),els.locStatus.textContent);
ok('stale fix + location ON: waiting text, no turn-on-GPS',/بانتظار قراءة أحدث/.test(els.locStatus.textContent));
sb.sig={locOn:false};run('renderLocStatus()');
ok('stale fix + location OFF: button shown',btnShown());
sb.myLoc=null;sb.sig={locOn:true};run('renderLocStatus()');
ok('no fix yet + location ON: button hidden',!btnShown());
sb.sig={locOn:false};run('renderLocStatus()');
ok('no fix + location OFF: button shown',btnShown());
sb.myLoc={lat:1,lng:2,acc:5,at:now-10*60000};sb.sig={};run('renderLocStatus()');
ok('locOn unknown + stale: button hidden (not known off)',!btnShown());
sb.myLoc={lat:1,lng:2,acc:5,at:now};sb.sig={locOn:true};run('renderLocStatus()');
ok('fresh fix + location ON: button hidden, live text',!btnShown()&&/قراءة حية/.test(els.locStatus.textContent));
ok('fullscreen CSS hides loc-settings button',/\.mapcard\.fs #btnLocSettings\{display:none\}/.test(css));
ok('refresh repaints loc status with sig',/try\{renderLocStatus\(\)\}catch\(e\)\{\} \/\/ 1\.278/.test(src));
ok('version 1.278',src.includes("APP_VERSION='1.278'"));

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
