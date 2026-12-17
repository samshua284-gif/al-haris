'use strict';
/* 1.292 — Hilal's order: pack quality details written under the pack
   centre («موقعي الحالي»): 25 km pack high quality across its whole
   range, high to 50 km in 50/500 packs, medium to 300 km in the
   500 pack, sizes, building detail, shared tiles, old packs. */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const html = fs.readFileSync(dir + '/index.html', 'utf8');
const app = fs.readFileSync(dir + '/app.js', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.292', app.includes("APP_VERSION='1.292'"));

const lines = [
  ['تفاصيل جودة الحزم', 'Pack quality details'],
  ['حزمة ٢٥ كم: جودة عالية في كامل نطاقها، وحجمها نحو ٥٤–٥٩ ميغا.',
   'The 25 km pack: high quality across its whole range, about 54–59 MB.'],
  ['حزمة ٥٠ كم: جودة عالية حتى ٥٠ كم، وحجمها نحو ١٦٩–١٨٣ ميغا.',
   'The 50 km pack: high quality to 50 km, about 169–183 MB.'],
  ['حزمة ٥٠٠ كم: جودة عالية حتى ٥٠ كم، ومتوسطة حتى ٣٠٠ كم، وعامة حتى ٥٠٠ كم، وحجمها نحو ٧٤٥–٨٠٩ ميغا.',
   'The 500 km pack: high quality to 50 km, medium to 300 km, general to 500 km, about 745–809 MB.'],
  ['أدقّ تفاصيل المباني حتى ٢ كم من المركز في كل الحزم. الحجم يختلف باختلاف المكان، ويظهر تقديره قبل التنزيل، والبلاطات المشتركة بين الحزم لا تُنزَّل من جديد.',
   'The finest building detail reaches 2 km from the centre in every pack. Size varies by place, its estimate shows before downloading, and tiles shared between packs are not downloaded again.'],
  ['الحزم المنزّلة قبل تغيير الجودة تحتاج تحديثًا أو إعادة تنزيل لتأتيها الجودة الجديدة.',
   'Packs downloaded before the quality change need an update or a fresh download to gain the new quality.'],
];
for (const [ar, en] of lines) {
  ok('html line: ' + ar.slice(0, 28), html.includes('<p class="dim">' + ar + '</p>'));
  ok('AR2EN: ' + en.slice(0, 28), app.includes("'" + ar + "':'" + en + "'"));
}
/* placement: under pack centre select, before range buttons and estimate */
const iCentre = html.indexOf('id="packCenter"');
const iDetails = html.indexOf('تفاصيل جودة الحزم');
const iRange = html.indexOf('data-r="25"');
const iEst = html.indexOf('id="packEst"');
ok('details under pack centre', iCentre > 0 && iDetails > iCentre, iCentre + '/' + iDetails);
ok('details before range buttons', iDetails < iRange, iDetails + '/' + iRange);
ok('details before estimate', iDetails < iEst);
ok('old single smart line gone', !html.includes('حزمة ٥٠٠ كم «ذكية»') && !app.includes('حزمة ٥٠٠ كم «ذكية»'));
/* element/script ordering (AGENTS lesson) */
ok('packCard before scripts', html.indexOf('id="packCard"') < html.indexOf('<script'));

console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
