'use strict';
/* 1.249 — Hilal's order: delete the sentence "المحرك المتجهي لم يكتمل
   تحميله — إن بقيت الخريطة فارغة أخبر جدّتك" (and its English twin)
   from the app completely, with no replacement. The 8s timer that
   inserted the .mapWarn banner into the map is gone, and so is the
   now-dead .mapWarn CSS. Other map error messages are untouched. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const css=fs.readFileSync(dir+'/style.css','utf8');
const html=fs.readFileSync(dir+'/index.html','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('arabic sentence gone',!src.includes('المحرك المتجهي لم يكتمل تحميله'));
ok('arabic tail gone',!src.includes('إن بقيت الخريطة فارغة'));
ok('english sentence gone',!src.includes('The vector engine did not finish loading'));
ok('english tail gone',!src.includes('if the map stays empty'));
ok('mapWarn gone from app.js',!src.includes('mapWarn'));
ok('mapWarn CSS gone',!css.includes('.mapWarn'));
ok('sentence not in html',!html.includes('المحرك المتجهي')&&!html.includes('mapWarn'));
// no replacement banner inserted into the map on a timer
ok('no insertAdjacentHTML into mapView',!/mapView'\)\.insertAdjacentHTML/.test(src));
// neighbouring behaviour untouched: map still created, load handler,
 // other error messages kept
ok('map constructor kept',src.includes('new maplibregl.Map('));
ok('load handler kept',src.includes("mapObj.on('load'"));
ok('engine-missing message kept',src.includes('تعذّر تحميل محرك الخريطة على هذا الهاتف'));
ok('webgl message kept',src.includes('محرك الخريطة المتجهية (WebGL) لا يعمل'));
ok('APP_VERSION 1.249',src.includes("const APP_VERSION='1.249'"));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
