'use strict';
/* 1.266 (Hilal's report): «موقعي الحالي» became «آخر موقع معروف» and
   the «تسمية» feature became «نسخ» (screenshot: 500 km pack named
   آخر موقع معروف with a Copy button). Cause: a my-location pack
   downloaded while the GPS fix was >3 min old was stored under the
   age-qualified name, so it was no longer structural/renameable and
   renderPacks gave it Copy instead of Rename. Fix: stored last-known
   packs display as «موقعي الحالي» and are renameable again (label
   added only, 1.237), and new my-location downloads are stored under
   the fixed structural name (age shown in the estimate only). */
const fs=require('fs');const dir=__dirname+'/..';
const js=fs.readFileSync(dir+'/app.js','utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
ok(js.includes("APP_VERSION='1.266'"),'version 1.266');
const seg=js.slice(js.indexOf('let searchedPlace=null'),js.indexOf('function fillPackCenters'));
let uiLang='ar';
const els={packSearchMsg:{textContent:''},packCoordMsg:{textContent:''},packCenter:{value:'loc'}};
global.$=id=>els[id];global.window={};
global.GN={reversePlace:()=>{},searchPlace:()=>{}};
const store={};
global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v}};
const fillPackCenters=()=>{};const refreshPackEst=()=>{};const renderPacks=()=>{};
const AUTO_PLACE_NAME_RE=/^(?:مكاني|My place) — (\d{2}:\d{2})$/;
const L=(ar,en)=>uiLang==='en'?en:ar;
let myLoc={lat:22.9333,lng:57.5333,at:Date.now()-3600000}; // 1 h old fix
let mapObj=null;const state={places:[]};
const fixAgeMs=()=>Date.now()-myLoc.at;
const fmtAge=ms=>'قبل '+Math.round(ms/60000)+' دقيقة';
eval(seg+`\nglobal.__t={packDisplayName,packRenameable,packCustomName,setPackCustomName,packCenterCoords};\n`);
const t=global.__t;
// his screenshot pack, as stored
const stale={name:'آخر موقع معروف (قبل 60 دقيقة) (500 كم)',lat:22.9333,lng:57.5333,radiusKm:500};
ok(t.packDisplayName(stale)==='موقعي الحالي (500 كم)','stored last-known pack shows fixed name ar: '+t.packDisplayName(stale));
ok(t.packRenameable(stale),'stored last-known pack renameable again (تسمية, not نسخ)');
t.setPackCustomName(stale,'بيتي');
ok(t.packDisplayName(stale)==='موقعي الحالي — بيتي (500 كم)','label added after fixed name only');
t.setPackCustomName(stale,'');
ok(t.packDisplayName(stale)==='موقعي الحالي (500 كم)','emptying label removes only the addition');
const staleEn={name:'Last known location (60 min ago) (500 km)',lat:22.9333,lng:57.5333,radiusKm:500};
ok(t.packRenameable(staleEn),'english stored last-known renameable');
uiLang='en';
ok(t.packDisplayName(stale)==='My current location (500 km)','fixed name translated en');
ok(t.packDisplayName(staleEn)==='My current location (500 km)','english stored shows fixed name en');
uiLang='ar';
// new download with an old fix: stored name structural, age in display only
const c=t.packCenterCoords();
ok(c.name==='موقعي الحالي','new pack stored name structural despite old fix: '+c.name);
ok(/آخر قراءة/.test(c.displayName),'estimate display still shows reading age: '+c.displayName);
myLoc.at=Date.now();
const c2=t.packCenterCoords();
ok(c2.name==='موقعي الحالي'&&c2.displayName==='موقعي الحالي','fresh fix: plain fixed name');
// untouched: search/coordinate packs keep copy, map centre keeps rename
const searched={name:'ولاية نزوى (50 كم)',lat:22.9333,lng:57.5333,radiusKm:50};
const coords={name:'إحداثيات ⁦22.933300, 57.533300⁩ (25 كم)',lat:22.9333,lng:57.5333,radiusKm:25};
const centre={name:'مركز الخريطة (25 كم)',lat:1,lng:2,radiusKm:25};
ok(!t.packRenameable(searched)&&!t.packRenameable(coords),'search/coordinate packs still copy, not rename');
ok(t.packRenameable(centre),'map centre still renameable');
ok(stale.name==='آخر موقع معروف (قبل 60 دقيقة) (500 كم)','stored pack identity untouched (update/delete)');
console.log(fail?fail+' FAILURES':'ALL PASS');process.exit(fail?1:0);
