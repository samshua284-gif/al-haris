'use strict';
/* 1.291 — Hilal: high quality to 50 km in 50/500 km packs, medium
   to 300 km in the 500 km pack. Extracts the real Java tier
   functions, transpiles them to JS, and measures tile counts and
   estimated size around Sanaa with the app's own tileRange math
   and per-tile estimate (vec 30 KB / sat 14 KB). */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const java = fs.readFileSync(dir + '/src/java/com/hilalsameer/guardian/MainActivity.java', 'utf8');
const app = fs.readFileSync(dir + '/app.js', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.291', app.includes("APP_VERSION='1.291'"));
ok('in-app text declares tiers', app.includes('جودة عالية حتى ٥٠ كم، ومتوسطة حتى ٣٠٠ كم'));

function extractJava(name) {
  const i = java.indexOf('static double ' + name + '(');
  if (i < 0) return null;
  let d = 0, j = java.indexOf('{', i);
  for (let k = j; k < java.length; k++) {
    if (java[k] === '{') d++;
    else if (java[k] === '}') { d--; if (!d) return java.slice(i, k + 1) }
  }
  return null;
}
const names = ['radiusForZ', 'radiusForZVec', 'radiusForZSAT'];
const srcs = names.map(extractJava);
ok('tier functions present', srcs.every(Boolean));
if (!srcs.every(Boolean)) { console.log(pass + '/' + (pass + fail)); process.exit(1) }
const js = srcs.join('\n')
  .replace(/static double (\w+)\(int radiusKm, int z\)/g, 'function $1(radiusKm, z)');
(0, eval)(js + '\nglobal.__f={radiusForZ,radiusForZVec,radiusForZSAT}');
const { radiusForZVec, radiusForZSAT } = global.__f;

/* high quality: sat z14-15 to 50 km in 50 and 500 packs */
for (const R of [50, 500]) for (const z of [14, 15])
  ok(`sat z${z} high to 50km in ${R} pack`, radiusForZSAT(R, z) === 50, radiusForZSAT(R, z));
ok('sat z15 full radius in 25 pack', radiusForZSAT(25, 15) === 25);
ok('building z16-18 still 2km', [16, 17, 18].every(z => radiusForZSAT(500, z) === 2));
/* medium: sat z11-13 to 300 km in 500 pack, full in 50 pack */
for (const z of [11, 12, 13]) {
  ok(`sat z${z} medium to 300km in 500 pack`, radiusForZSAT(500, z) === 300, radiusForZSAT(500, z));
  ok(`sat z${z} full 50km in 50 pack`, radiusForZSAT(50, z) === 50);
}
ok('sat general z<=10 to 500', [7, 10].every(z => radiusForZSAT(500, z) === 500));
/* vector follows tiers */
ok('vec z14 to 50', radiusForZVec(500, 14) === 50 && radiusForZVec(50, 14) === 50);
ok('vec z13 to 150', radiusForZVec(500, 13) === 150);
ok('vec z11-12 medium to 300', radiusForZVec(500, 11) === 300 && radiusForZVec(500, 12) === 300);

/* measured size: app tileRange (square bbox) around Sanaa */
function tileCount(lat, lng, rKm, z) {
  const dLat = rKm / 111.32, dLng = rKm / (111.32 * Math.cos(lat * Math.PI / 180)), n = 1 << z;
  const x0 = Math.floor((lng - dLng + 180) / 360 * n), x1 = Math.floor((lng + dLng + 180) / 360 * n);
  const ty = la => Math.floor((1 - Math.log(Math.tan(la * Math.PI / 180) + 1 / Math.cos(la * Math.PI / 180)) / Math.PI) / 2 * n);
  return (x1 - x0 + 1) * (ty(lat - dLat) - ty(lat + dLat) + 1);
}
function pack(lat, lng, R) {
  let v = 0, s = 0;
  for (let z = 7; z <= 13; z++) v += tileCount(lat, lng, radiusForZVec(R, z), z);
  for (let z = 7; z <= 18; z++) s += tileCount(lat, lng, radiusForZSAT(R, z), z);
  return { v, s, tiles: v + s, mb: Math.round((v * 30000 + s * 14000) / 104857.6) / 10 };
}
const sanaa50 = pack(15.369, 44.191, 50), sanaa500 = pack(15.369, 44.191, 500);
const adam500 = pack(22.38, 57.83, 500);
console.log('Sanaa 50km', JSON.stringify(sanaa50));
console.log('Sanaa 500km', JSON.stringify(sanaa500));
console.log('Adam 500km', JSON.stringify(adam500));
ok('Sanaa 50 pack ~169MB', Math.abs(sanaa50.mb - 169.0) < 1, sanaa50.mb);
ok('Sanaa 500 pack ~745MB', Math.abs(sanaa500.mb - 744.9) < 1, sanaa500.mb);
ok('Adam 500 pack ~809MB', Math.abs(adam500.mb - 809.1) < 1, adam500.mb);

console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
