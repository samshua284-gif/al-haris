'use strict';
/* 1.314 — Hilal's order: «ثبتيه حتى لو كان به تحديث حقيقي يتحدث
   ويبقى مكانه الاصلي». Updating a pack in «حزمي المنزّلة» — even a
   real update that fetched new tiles — must keep the pack in its
   original place in the list, not drop it to the end. Both write
   paths (normal download finish and smart update) now replace the
   matching record in position; a genuinely new pack still appends. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
const app=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}

/* static: both paths place in position, neither appends unconditionally */
ok('APP_VERSION 1.314',app.includes("const APP_VERSION='1.314';"));
ok('two in-position placements',(java.match(/if \(ek\.equals\(key\)\) \{ if \(!placed\) \{ kept\.put\(pk\); placed = true; \} \}/g)||[]).length===2);
ok('append only when new (both paths)',(java.match(/if \(!placed\) kept\.put\(pk\);/g)||[]).length===2);
ok('no unconditional kept.put(pk) left',!/^\s+kept\.put\(pk\);$/m.test(java));
ok('subset baseline advance kept (1.244)',java.includes('isSubsetPaths(vecTilePaths(e.optDouble("lat")'));

/* behaviour: mirror of the shipped loop */
function merge(packs,pk){
  const key=pk.name+'|'+pk.radiusKm+'|'+Math.round(pk.lat*100)+'|'+Math.round(pk.lng*100);
  const kept=[];let placed=false;
  for(const e of packs){
    const ek=e.name+'|'+e.radiusKm+'|'+Math.round(e.lat*100)+'|'+Math.round(e.lng*100);
    if(ek===key){if(!placed){kept.push(pk);placed=true}}
    else kept.push(e);
  }
  if(!placed)kept.push(pk);
  return kept;
}
const A={name:'موقعي الحالي',radiusKm:25,lat:22.90,lng:57.50,at:1};
const B={name:'موقعي الحالي',radiusKm:50,lat:22.90,lng:57.50,at:2};
const C={name:'مساحة محددة على الخريطة',radiusKm:500,lat:22.80,lng:57.40,at:3};
const list=[A,B,C];
const names=l=>l.map(p=>p.radiusKm).join(',');
ok('update first pack stays first',names(merge(list,{...A,at:9,mb:99}))==='25,50,500');
ok('updated record is the new one',merge(list,{...A,at:9,mb:99})[0].mb===99&&merge(list,{...A,at:9})[0].at===9);
ok('update middle pack stays middle',names(merge(list,{...B,at:9}))==='25,50,500');
ok('update last pack stays last',names(merge(list,{...C,at:9}))==='25,50,500');
ok('new pack appends at end',names(merge(list,{name:'جديدة',radiusKm:25,lat:23.1,lng:58.1,at:9}))==='25,50,500,25');
ok('duplicate old rows collapse to first place',
   names(merge([A,B,{...A,at:5}],{...A,at:9}))==='25,50');
ok('empty list gets the pack',merge([],A).length===1);

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
