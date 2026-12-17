'use strict';
/* 1.298 — Hilal's Adam screenshot: 25 km pack works at high
   efficiency, but one blurry square in his wilaya at deep zoom,
   gone only on zoom-out. Verdict on scope: NOT Adam-only. The
   square is one missing/corrupt z16-18 detail tile served forever
   as its upscaled z15 ancestor crop (1.123 fallback). Any pack
   anywhere can lose one tile to a transient fetch failure while
   still registering complete, or hold a corrupt file — same
   square. General fix: (1) sat tile counts present only if real
   JPEG magic; (2) on-demand heal — ancestor on disk proves the
   area was downloaded, so fetch the hole once, cache, serve
   sharp (10-min negative cache, nothing outside downloaded
   areas ever fetched, offline keeps ancestor crop);
   (3) one retry pass for failed tiles after pack download. */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const app = fs.readFileSync(dir + '/app.js', 'utf8');
const html = fs.readFileSync(dir + '/index.html', 'utf8');
const java = fs.readFileSync(dir + '/src/java/com/hilalsameer/guardian/MainActivity.java', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.298', app.includes("APP_VERSION='1.298'"));
ok('jpeg magic check exists', java.includes('private static boolean isJpeg(File f)') && java.includes('a == 0xFF && b == 0xD8'));
ok('serving requires real jpeg', java.includes('if (isJpeg(f))'));
ok('heal only inside downloaded area (ancestor on disk)', java.includes('isJpeg(hanc) && healSatTile(hz, hx, hy, f)'));
ok('heal only deep zoom z>15', java.includes('if (hz > 15)') && java.includes('int hsh = hz - 15'));
ok('negative cache 10 min', java.includes('healTried') && java.includes('10 * 60 * 1000L'));
ok('heal short timeouts', java.includes('fetchTileOnce(url, dest, 4000, 6000)'));
ok('heal caches + persists fingerprints', java.includes('saveTileETags(); saveTileVerified(); return true;'));
ok('ancestor crop fallback kept for offline', java.includes('deep-zoom fallback') && java.includes('createScaledBitmap(crop, 256, 256, true)'));
ok('retry pass after pack download', java.includes('one retry pass for tiles that failed') && java.includes('runPackTasks(retry)'));
ok('retry skips present and known-404', java.includes('if (tilePresent(f, vec) || "404".equals(etagFor(f))) continue;'));
ok('retry only when fails and not aborted/cancelled', java.includes('!packCancel && !abortedF.get() && failsC.get() > 0'));
ok('packCard before scripts', html.indexOf('id="packCard"') < html.indexOf('<script'));

/* simulate heal decision: hole inside downloaded area heals once,
   outside area never, repeat within 10 min never */
(function () {
  const tried = new Map();
  function decide(z, ancestor, now) {
    if (!(z > 15)) return 'serve';
    if (!ancestor) return 'crop';
    const last = tried.get('k');
    if (last !== undefined && now - last < 10 * 60 * 1000) return 'crop';
    tried.set('k', now);
    return 'fetch';
  }
  ok('sim: hole in downloaded area fetches', decide(18, true, 0) === 'fetch');
  ok('sim: repeat within 10min does not refetch', decide(18, true, 60000) === 'crop');
  ok('sim: after 10min may retry', decide(18, true, 11 * 60000) === 'fetch');
  ok('sim: outside downloaded area never fetches', decide(18, false, 0) === 'crop');
  ok('sim: z15 itself untouched', decide(15, true, 0) === 'serve');
})();

console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
