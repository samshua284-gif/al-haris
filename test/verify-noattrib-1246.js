'use strict';
/* 1.247 — Hilal: remove the info (ⓘ) button and the text beside it from
   on top of the map in both roads and satellite layers. Source credit
   stays in the text below the map. One MapLibre map serves both layers
   (setMapLayer only swaps style), so attributionControl:false at map
   creation removes the control in both. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const html=fs.readFileSync(dir+'/index.html','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
// map created with attribution control disabled, exactly once
ok('attributionControl:false once',(src.match(/attributionControl:false/g)||[]).length===1);
ok('no compact attribution remains',!src.includes('attributionControl:{compact:true}'));
ok('no AttributionControl added manually',!src.includes('AttributionControl'));
// the disabled control sits inside the single Map constructor
const mi=src.indexOf('new maplibregl.Map('),ai=src.indexOf('attributionControl:false');
ok('inside Map constructor',mi>0&&ai>mi&&ai-mi<400,ai-mi);
// one map only — layer switch swaps style, so both layers lose the button
ok('single Map constructor',(src.match(/new maplibregl\.Map\(/g)||[]).length===1);
ok('setMapLayer swaps style on same map',/function setMapLayer\(sat\)\{[\s\S]{0,200}refreshMapStyle/.test(src));
// source credit below the map untouched (HTML + i18n entry)
ok('credit below map in html',html.includes('الأسماء بالعربية من بيانات © OpenStreetMap contributors عبر OpenFreeMap · صور الأقمار © Esri'));
ok('credit i18n entry kept',src.includes("صور الأقمار © Esri':'Only areas you downloaded appear."));
// navigation (zoom +/-) control kept
ok('zoom control kept',src.includes('new maplibregl.NavigationControl'));
// version
ok('APP_VERSION 1.247',src.includes("const APP_VERSION='1.247'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
