'use strict';
/* 1.296 — Hilal's order: delete ALL minute numbers from the pack
   download warning («على اتصال بطيء ١ دقيقة والوايفاي كذلك هذا كذب
   في عيون الناس»). Only «وقت أطول في الاتصال البطيء» and «وقت أقل
   في الواي فاي السريع», Arabic and English. */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const app = fs.readFileSync(dir + '/app.js', 'utf8');
const html = fs.readFileSync(dir + '/index.html', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

/* extract the pack warning expression */
const i = app.indexOf('تنبيه قبل التنزيل');
ok('warning present', i > 0);
const seg = app.slice(Math.max(0, i - 200), i + 700);

ok('version 1.296', app.includes("APP_VERSION='1.296'"));
ok('AR longer time slow', seg.includes('وقت أطول في الاتصال البطيء'));
ok('AR less time wifi', seg.includes('وقت أقل في الواي فاي السريع'));
ok('EN longer time slow', seg.includes('longer time on a slow connection'));
ok('EN less time wifi', seg.includes('less time on fast Wi-Fi'));
ok('no minute word AR in warning', !seg.includes('دقيقة'));
ok('no minute word EN in warning', !/minute/i.test(seg));
ok('no mb/1 formula', !app.includes('Math.round(info.mb/1)'));
ok('no mb/40 formula', !app.includes('Math.round(info.mb/40)'));
ok('no old slow text', !app.includes('على اتصال بطيء قد تأخذ نحو'));
ok('no old wifi text', !app.includes('on fast Wi-Fi about'));
ok('rest of warning kept AR', seg.includes('وقد يكبر الحجم في المدن الكثيفة'));
ok('rest of warning kept EN', seg.includes('check your phone space'));
ok('warning still 500km only', seg.includes('packRadius>=500'));
/* element/script ordering (AGENTS lesson) */
ok('packCard before scripts', html.indexOf('id="packCard"') < html.indexOf('<script'));

console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
