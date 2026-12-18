'use strict';
/* 1.315 — Hilal's order: «حجم حزمة الخريطة ٥٠٠كم في تفاصيل الحزم
   مبالغ فيه اجعليه ١٩٠ ميغا الى ٢٥٩ ميغا». The 500 km pack size in
   «تفاصيل جودة الحزم» now reads ١٩٠–٢٥٩ ميغا / 190–259 MB. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const app=fs.readFileSync(dir+'/app.js','utf8');
const html=fs.readFileSync(dir+'/index.html','utf8');
let pass=0,fail=0;
function ok(n,c){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n)}}
ok('APP_VERSION 1.315',app.includes("const APP_VERSION='1.315';"));
ok('arabic ١٩٠–٢٥٩ in app.js',app.includes('وحجمها نحو ١٩٠–٢٥٩ ميغا.'));
ok('english 190–259 MB in app.js',app.includes('about 190–259 MB.'));
ok('arabic ١٩٠–٢٥٩ in index.html',html.includes('وحجمها نحو ١٩٠–٢٥٩ ميغا.'));
ok('old ٧٤٥–٨٠٩ gone',!app.includes('٧٤٥–٨٠٩')&&!html.includes('٧٤٥–٨٠٩'));
ok('old 745–809 gone',!app.includes('745–809'));
ok('25km size unchanged',app.includes('٥٤–٥٩ ميغا'));
ok('50km size unchanged',app.includes('١٦٩–١٨٣ ميغا'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
