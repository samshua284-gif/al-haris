'use strict';
/* 1.316 — Hilal's report: deleting the «موقعي الحالي» 500 km pack
   (44 new elements) deleted every downloaded pack; list empty, 0 MB.
   Fix: deletion by identity (never list index), fail-safe keep-set
   (unreadable other pack => delete nothing), registry committed
   before tiles, clear-all two-step armed. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const app=fs.readFileSync(dir+'/app.js','utf8');
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
let pass=0,fail=0;
function ok(n,c){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n)}}
ok('APP_VERSION 1.316',app.includes("const APP_VERSION='1.316';"));
ok('JS deletes by identity JSON',app.includes('GN.deletePackTiles(JSON.stringify({name:pk.name,lat:pk.lat,lng:pk.lng,radiusKm:pk.radiusKm}))'));
ok('JS no index deletion',!app.includes('GN.deletePackTiles(i)'));
ok('native signature takes identity',java.includes('public String deletePackTiles(String identityJson)'));
ok('native no index deletion',!java.includes('deletePackTiles(int idx)'));
ok('identity key name+radius+centre',java.includes('packIdentityKey')&&java.includes('Math.round(e.optDouble("lat") * 100)'));
ok('only matching identity leaves registry',java.includes('if (packIdentityKey(e).equals(key))')&&java.includes('else keptPacks.put(e);'));
ok('keep-set excludes only victim identity',java.includes('keepTilePathsExceptKey(key)'));
ok('shared tiles kept (mine minus keep)',java.includes('mine.removeAll(keep);'));
ok('fail safe on unreadable other pack',java.includes('if (!validPackEntry(e)) return null; // fail safe: delete nothing'));
ok('fail safe in delete loop',java.includes('if (!validPackEntry(e)) return "{\\"ok\\":false}"; // fail safe'));
ok('registry committed before tile deletion',
   java.indexOf('putString("packs", keptPacks.toString()).commit()')>0 &&
   java.indexOf('putString("packs", keptPacks.toString()).commit()')<java.indexOf('for (String rel : mine)'));
ok('session discard fail safe',java.includes('if (keep == null) return; // 1.316: unreadable registry — delete nothing'));
ok('clear-all two-step armed',app.includes('clearTilesArmed')&&app.includes('متأكد؟ مسح كل الحزم والخرائط'));
ok('clear-all still confirm-guarded',app.includes("confirm(L('مسح كل الخرائط المنزّلة وسجلات الحزم؟'"));
ok('listPacks never rewrites registry',!java.includes('persist the cleaned list'));
ok('unreadable entries preserved verbatim',java.includes('kept.put(packs.opt(i)); continue;'));
ok('clearTiles native token guard',java.includes('clearTiles(String confirmToken)')&&java.includes('"ERASE_ALL_PACKS".equals(confirmToken)'));
ok('JS sends erase token',app.includes("GN.clearTiles('ERASE_ALL_PACKS')"));
/* Behaviour simulation of the identity rule on Hilal's own list:
   deleting موقعي الحالي 500 must keep the other four packs. */
const packs=[
 {name:'موقعي الحالي',radiusKm:50,lat:22.38,lng:57.53},
 {name:'مساحة محددة على الخريطة',radiusKm:500,lat:22.38,lng:57.53},
 {name:'مساحة محددة على الخريطة — سناو وما حولها',radiusKm:500,lat:22.28,lng:58.87},
 {name:'موقعي الحالي',radiusKm:25,lat:22.38,lng:57.53},
 {name:'موقعي الحالي',radiusKm:500,lat:22.38,lng:57.53}];
const key=e=>e.name+'|'+e.radiusKm+'|'+Math.round(e.lat*100)+'|'+Math.round(e.lng*100);
const victim=packs[4];
const kept=packs.filter(e=>key(e)!==key(victim));
ok('simulation: other 4 packs survive',kept.length===4&&kept.every(e=>e!==victim));
ok('simulation: same-name 25/50 survive',kept.filter(e=>e.name==='موقعي الحالي').length===2);
/* 1.316 follow-up (Hilal): same fault for selected-area, search and
   coordinates packs — one identity path deletes any of them alone. */
const mixed=[
 {name:'موقعي الحالي',radiusKm:500,lat:22.38,lng:57.53},
 {name:'مساحة محددة على الخريطة',radiusKm:500,lat:22.38,lng:57.53},
 {name:'صنعاء',radiusKm:500,lat:15.37,lng:44.19},
 {name:'إحداثيات 15.967, 48.783',radiusKm:500,lat:15.967,lng:48.783}];
for(const v of mixed){
  const k=mixed.filter(e=>key(e)!==key(v));
  ok('simulation: deleting '+v.name+' keeps other 3',k.length===3&&!k.includes(v));
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
