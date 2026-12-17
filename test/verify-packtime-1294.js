'use strict';
/* 1.294 — Hilal's order: pack download time estimate — slow
   connection longer than the old 221 min for 441.6 MB, fast Wi-Fi
   shorter than the old 29 min, matching the measured parallel
   download (10 tiles at once; field screenshots 2026-12-17:
   5920 -> 18090 of 47140 tiles in about two minutes, i.e. roughly
   50+ MB/min on his connection). Slow is now ~1 MB/min, fast
   Wi-Fi ~40 MB/min (conservative against the field rate). */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const app = fs.readFileSync(dir + '/app.js', 'utf8');
const html = fs.readFileSync(dir + '/index.html', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.294', app.includes("APP_VERSION='1.294'"));
ok('slow formula mb/1', app.includes('Math.max(1,Math.round(info.mb/1))'));
ok('wifi formula mb/40', app.includes('Math.max(1,Math.round(info.mb/40))'));
ok('old slow formula gone', !app.includes('Math.round(info.mb/2)'));
ok('old wifi formula gone', !app.includes('Math.round(info.mb/15)'));
ok('warning text kept AR', app.includes('على اتصال بطيء قد تأخذ نحو'));
ok('warning text kept EN', app.includes('on fast Wi-Fi about'));

/* the exact case from his screenshot: 441.6 MB new */
const slow = Math.max(1, Math.round(441.6 / 1));
const wifi = Math.max(1, Math.round(441.6 / 40));
ok('441.6MB slow longer than 221', slow > 221, slow);
ok('441.6MB slow = 442', slow === 442, slow);
ok('441.6MB wifi shorter than 29', wifi < 29, wifi);
ok('441.6MB wifi = 11', wifi === 11, wifi);
/* full 500 km pack sizes from the quality details */
ok('745MB slow/wifi', Math.round(745 / 1) === 745 && Math.round(745 / 40) === 19);
ok('809MB slow/wifi', Math.round(809 / 1) === 809 && Math.round(809 / 40) === 20);
ok('small pack floor 1 min', Math.max(1, Math.round(10 / 40)) === 1);
/* element/script ordering (AGENTS lesson) */
ok('packCard before scripts', html.indexOf('id="packCard"') < html.indexOf('<script'));

console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
