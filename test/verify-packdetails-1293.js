'use strict';
/* 1.293 — Hilal's order: delete from the pack quality details the
   text from «أدقّ تفاصيل المباني» through «الجودة الجديدة» entirely,
   Arabic and English, keeping the three pack lines. */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const html = fs.readFileSync(dir + '/index.html', 'utf8');
const app = fs.readFileSync(dir + '/app.js', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.293', app.includes("APP_VERSION='1.293'"));

const kept = [
  ['تفاصيل جودة الحزم', 'Pack quality details'],
  ['حزمة ٢٥ كم: جودة عالية في كامل نطاقها، وحجمها نحو ٥٤–٥٩ ميغا.',
   'The 25 km pack: high quality across its whole range, about 54–59 MB.'],
  ['حزمة ٥٠ كم: جودة عالية حتى ٥٠ كم، وحجمها نحو ١٦٩–١٨٣ ميغا.',
   'The 50 km pack: high quality to 50 km, about 169–183 MB.'],
  ['حزمة ٥٠٠ كم: جودة عالية حتى ٥٠ كم، ومتوسطة حتى ٣٠٠ كم، وعامة حتى ٥٠٠ كم، وحجمها نحو ٧٤٥–٨٠٩ ميغا.',
   'The 500 km pack: high quality to 50 km, medium to 300 km, general to 500 km, about 745–809 MB.'],
];
for (const [ar, en] of kept) {
  ok('html kept: ' + ar.slice(0, 28), html.includes('<p class="dim">' + ar + '</p>'));
  ok('AR2EN kept: ' + en.slice(0, 28), app.includes("'" + ar + "':'" + en + "'"));
}
const gone = [
  'أدقّ تفاصيل المباني', 'الجودة الجديدة',
  'The finest building detail', 'gain the new quality',
  'البلاطات المشتركة بين الحزم لا تُنزَّل من جديد',
  'tiles shared between packs are not downloaded again',
];
for (const s of gone) {
  ok('gone html: ' + s.slice(0, 28), !html.includes(s));
  ok('gone app: ' + s.slice(0, 28), !app.includes(s));
}
/* placement unchanged: under pack centre, before range buttons */
const iCentre = html.indexOf('id="packCenter"');
const iDetails = html.indexOf('تفاصيل جودة الحزم');
const iRange = html.indexOf('data-r="25"');
ok('details under pack centre', iCentre > 0 && iDetails > iCentre);
ok('details before range buttons', iDetails < iRange);
/* element/script ordering (AGENTS lesson) */
ok('packCard before scripts', html.indexOf('id="packCard"') < html.indexOf('<script'));

console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
