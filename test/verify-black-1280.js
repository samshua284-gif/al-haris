'use strict';
/* 1.280 — Hilal: black screen 1-2 s at app open, map black for a
   moment on open; the 1.185-1.188 splash recolouring failed. Different
   cure: art.js (2.3 MB) + style.js leave the synchronous startup
   chain (home paints first, sprites load after first frame, map style
   loads with the engine), and a desert-scene veil covers the map
   canvas until tiles paint (idle), lifting after 4 s regardless. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const html=fs.readFileSync(dir+'/index.html','utf8');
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

/* --- startup chain --- */
ok('art.js not in synchronous chain',!/<script src="art\.js"><\/script>/.test(html));
ok('style.js not in synchronous chain',!/<script src="style\.js"><\/script>/.test(html));
ok('app.js still loads',/<script src="app\.js"><\/script>/.test(html));
ok('critical navy bg inline before css',html.indexOf('html,body{background:#04060d}')>-1&&html.indexOf('html,body{background:#04060d}')<html.indexOf('style.css'));
ok('elements before scripts',html.indexOf('id="mapVeil"')>-1&&html.indexOf('id="mapVeil"')<html.indexOf('<script src="app.js">'));
ok('veil styled with scene, fades',/#mapVeil\{[^}]*scene\.jpg/.test(css)&&/#mapVeil\.gone\{opacity:0\}/.test(css));
ok('mapView bg is scene not black',/#mapView\{[^}]*scene\.jpg/.test(css));
ok('version 1.280',src.includes("APP_VERSION='1.280'"));

/* --- veil + deferred art behaviour on real functions --- */
const cls=new Set(['gone']);
const veil={classList:{add:c=>cls.add(c),remove:c=>cls.delete(c),contains:c=>cls.has(c)}};
let timers=[];
const sb={console,mapObj:null,mapStyleOk:false,camelEls:[],ART:null,_artState:0,_veilT:null,
  $:id=>id==='mapVeil'?veil:null,
  setTimeout:(f,ms)=>{timers.push([f,ms]);return timers.length},
  clearTimeout:()=>{},
  caravanInit:()=>{sb.camelEls=[1,2,3]},
  document:{body:{appendChild:sc=>{sb._appended=sc}},createElement:()=>({})},
  window:{}};
vm.createContext(sb);
vm.runInContext([extractFn(src,'showMapVeil'),extractFn(src,'hideMapVeil'),extractFn(src,'loadArtSoon')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);

run('showMapVeil()');
ok('veil shows on first map open',!cls.has('gone'));
ok('veil safety lift at 4s',timers.length===1&&timers[0][1]===4000);
run('hideMapVeil()');
ok('veil lifts on idle',cls.has('gone'));
sb.mapObj={};sb.mapStyleOk=true;run('showMapVeil()');
ok('painted map reopening not veiled',cls.has('gone'));
sb.mapObj=null;sb.mapStyleOk=false;run('showMapVeil()');
ok('unpainted map veiled again',!cls.has('gone'));

run('loadArtSoon()');
ok('art loads async after paint',!!sb._appended&&sb._appended.src==='art.js');
sb.window.ART={scene:'scene.jpg'};sb._appended.onload();
ok('caravan starts when art arrives',sb.camelEls.length===3&&run('ART')!==null);
sb._appended=null;run('loadArtSoon()');
ok('art not loaded twice',sb._appended===null);

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
