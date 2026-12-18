'use strict';
/* 1.329 — Hilal's order: refuse a zero-size pack entry into the
   downloaded-packs list. His field case: coordinate pack over his
   current-location pack, 4195 shared tiles, 0 new, listed as 0 MB. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.329',src.includes("const APP_VERSION='1.329';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.329 vc330',man.includes('versionName="1.329"')&&man.includes('versionCode="330"'));}catch(e){ok('manifest',false)}
/* JS: completion message names the refusal, before the fresh===0 text */
const zi=src.indexOf('r.zeroRejected'), fi=src.indexOf('r.fresh===0',zi);
ok('zeroRejected branch before fresh===0',zi>0&&fi>zi);
ok('refusal message Arabic',src.includes('حجم الحزمة صفر، فلم تُضف إلى قائمة الحزم المنزّلة'));
ok('refusal message English',src.includes('pack size is zero, so it was not added to the downloaded-packs list'));
/* Native registry rules (source of truth for the list) */
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
ok('isZeroPackEntry helper',java.includes('static boolean isZeroPackEntry(JSONObject e)')
  &&java.includes('validPackEntry(e) && e.has("mb") && !(e.optDouble("mb", -1) > 0)'));
ok('plain download computes zeroRejected from packMb',
  java.includes('boolean zeroRejected = !(packMb > 0);')
  &&java.includes('o.put("zeroRejected", zeroRejected);'));
ok('plain: new zero row never placed',java.includes('if (!placed && !zeroRejected) kept.put(pk);'));
ok('plain: identical real-size row kept untouched on zero re-download',
  java.includes('if (zeroRejected) { if (!isZeroPackEntry(e) && !placed) { kept.put(e); placed = true; } }'));
ok('smart update: stored 0 does not resurrect',
  java.includes('double mb = storedMb > 0 ? storedMb')
  &&java.includes('if (!placed && !zeroRejected) { kept.put(pk); placed = true; }'));
ok('listPacks drops pre-rule zero rows, tiles untouched',
  java.includes('if (isZeroPackEntry(e)) { droppedZero = true; continue; }')
  &&java.includes('if (droppedZero)'));
ok('listPacks preserves unreadable entries verbatim',
  java.includes('keptRaw.put(rawPacks.opt(i));'));
/* Registry simulation mirroring the shipped rules */
function isZero(e){return e&&isFinite(e.lat)&&isFinite(e.lng)&&[25,50,500].includes(e.radiusKm)
  &&('mb' in e)&&!(e.mb>0)}
function plainRegister(packs,pk){
  const key=pk.name+'|'+pk.radiusKm+'|'+Math.round(pk.lat*100)+'|'+Math.round(pk.lng*100);
  const zeroRejected=!(pk.mb>0);const kept=[];let placed=false;
  for(const e of packs){
    const ek=e.name+'|'+e.radiusKm+'|'+Math.round(e.lat*100)+'|'+Math.round(e.lng*100);
    if(ek===key){
      if(zeroRejected){if(!isZero(e)&&!placed){kept.push(e);placed=true}}
      else if(!placed){kept.push(pk);placed=true}
    }else kept.push(e);
  }
  if(!placed&&!zeroRejected)kept.push(pk);
  return{kept,zeroRejected};
}
const home={name:'موقعي الحالي (25 كم)',lat:22.52,lng:57.54,radiusKm:25,mb:49.5};
const coordZero={name:'ولاية أدم، عمان (25 كم)',lat:22.524616,lng:57.535557,radiusKm:25,mb:0};
let r=plainRegister([home],coordZero);
ok('field case: 0 MB coordinate pack refused, home pack stays',
  r.zeroRejected&&r.kept.length===1&&r.kept[0]===home,JSON.stringify(r.kept.map(p=>p.mb)));
r=plainRegister([home],{...coordZero,mb:12.3});
ok('real-size pack still registers',!r.zeroRejected&&r.kept.length===2&&r.kept[1].mb===12.3);
r=plainRegister([home],{...home,mb:0});
ok('zero re-download keeps existing 49.5 row, no 0 MB replacement',
  r.kept.length===1&&r.kept[0].mb===49.5);
r=plainRegister([home,coordZero],{...coordZero});
ok('identical pre-rule 0 MB row dropped on zero re-download',
  r.kept.length===1&&r.kept[0]===home);
r=plainRegister([],{...coordZero,mb:0.0});
ok('first pack at size zero refused, list stays empty',r.kept.length===0);
/* listPacks prune simulation */
function prune(packs){return packs.filter(e=>!isZero(e))}
ok('existing list: zero row pruned, real + legacy-no-mb rows kept',
  JSON.stringify(prune([home,coordZero,{name:'old',lat:1,lng:2,radiusKm:25}]).map(p=>p.name))
  ===JSON.stringify([home.name,'old']));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
