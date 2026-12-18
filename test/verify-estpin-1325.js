'use strict';
/* 1.325 — Hilal «لم يحدث شيء»: estimate still showed 623 new items
   after updating his copied-coordinate pack, plus «فوق تنزيل الحزمة
   يظهر عدّاد فارغ تحته بدأ التنزيل».
   Cause 1: 1.324 repainted the estimate, but finishing the coord
   pack clears the coord result and the selector falls back to
   «موقعي الحالي» — a different centre (623 new + 3572 shared vs the
   pack's 4172 checked). Estimate now pinned to the finished pack's
   exact centre/radius until he changes centre/radius/search/coords;
   download button follows the pin.
   Cause 2: smart update (job.smart, no job.refresh) fell into the
   download UI branch: empty packProg counter + «بدأ التنزيل حول…»
   above the button forever, real progress in updProg below. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.325',src.includes("const APP_VERSION='1.325';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.325 vc326',man.includes('versionName="1.325"')&&man.includes('versionCode="326"'));}catch(e){ok('manifest 1.325 vc326',false)}
ok('1.311 phoneHeading rule intact',src.includes('function phoneHeading(){return azNative!=null?azNative:heading}'));
ok('no 1.320 freshGuidanceState',!src.includes('freshGuidanceState'));

function extract(s,marker){
  const i=s.indexOf(marker);if(i<0)throw new Error(marker);
  let d=0,k=s.indexOf('{',i),st=null;
  while(k<s.length){const c=s[k],n=s[k+1];
    if(st==='line'){if(c==='\n')st=null}
    else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
    else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
    else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
      else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
      else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
  throw new Error('body '+marker);
}
function sandbox(extra){
  const els={};
  const el=id=>els[id]||(els[id]={textContent:'',style:{},disabled:false,
    classList:{_s:new Set(),add(c){this._s.add(c)},remove(c){this._s.delete(c)},toggle(c,f){f?this._s.add(c):this._s.delete(c)},contains(c){return this._s.has(c)}}});
  const sb={console,L:a=>a,setTimeout:()=>0,clearTimeout:()=>{},document:{getElementById:el},window:{}};
  sb.$=el;sb.__els=els;vm.createContext(sb);
  vm.runInContext(extra,sb);return sb;
}

/* --- smart update start: no empty download counter / بدأ التنزيل --- */
{
  const sb=sandbox([
    'let packDownloading=false,packJobRefresh=false,packJobName="",packJobKey="",packCurrentJob=null;',
    'let packResume=null,packResumeFloor=0;',
    'let GN={downloadPack(){},downloadBase(){}};',
    'function validPackResume(){return false} function packResumeSnapshot(j){return{}}',
    'function persistPackResume(){} function updatePackButtons(){}',
    extract(src,'function startPackJob(job)')
  ].join('\n'));
  // stale state exactly as his screenshot
  const e=sb.__els;const el=id=>sb.$(id);
  el('packProgWrap').classList.remove('hidden');el('packProgBar').style.width='0%';
  el('packProgTxt').textContent='بدأ التنزيل حول «ولاية أدم، عمان (25 كم)»…';
  vm.runInContext('startPackJob({kind:"pack",name:"ولاية أدم، عمان (25 كم)",lat:22.537737,lng:57.538891,radius:25,smart:true})',sb);
  ok('smart update: download counter hidden',el('packProgWrap').classList.contains('hidden'));
  ok('smart update: stale بدأ التنزيل cleared',el('packProgTxt').textContent==='',el('packProgTxt').textContent);
  ok('smart update: update counter shown with بدأ تحديث',
     !el('updProgWrap').classList.contains('hidden')&&el('updProgTxt').textContent.includes('بدأ تحديث'),el('updProgTxt').textContent);
  // plain download still shows its counter + بدأ التنزيل
  vm.runInContext('startPackJob({kind:"pack",name:"X (25 كم)",lat:1,lng:2,radius:25})',sb);
  ok('plain download: counter shown + بدأ التنزيل',
     !el('packProgWrap').classList.contains('hidden')&&el('packProgTxt').textContent.includes('بدأ التنزيل'));
}

/* --- estimate pinned to finished pack, not موقعی الحالي --- */
{
  const sb=sandbox([
    'let packDownloading=true,packJobKey="x",packJobRefresh=true,packJobName="ولاية أدم، عمان (25 كم)";',
    'let packCurrentJob={kind:"pack",name:"ولاية أدم، عمان (25 كم)",lat:22.537737,lng:57.538891,radius:25,smart:true};',
    'let packResume=null,packResumeFloor=0,packQueue=[],partialTiles=0,packRadius=25;',
    'let _packProgTimer=null,_packProgPending=null,_packEstPin=null,_packEstSeq=0,_packEstPending=null;',
    'let __asked=null;',
    'let GN={packInfoAsync(lat,lng,r,seq){__asked={lat,lng,r}}};',
    // selector fell back to his GPS centre (different place)
    'function packCenterCoords(){return{lat:22.60,lng:57.60,name:"موقعي الحالي"}}',
    'function renderPacks(){} function paintPackResume(){} function refreshMapStyle(){}',
    'function clearPackResume(){} function clearPackCentreResult(){} function startPackJob(){}',
    'function refreshPackEst(){refreshPackEstNow()}',
    extract(src,'function refreshPackEstNow()'),
    extract(src,'window.__onPackDone=')
  ].join('\n'));
  const el=id=>sb.$(id);
  el('packProgWrap').classList.remove('hidden');
  el('packProgTxt').textContent='بدأ التنزيل حول «ولاية أدم، عمان (25 كم)»…';
  vm.runInContext('window.__onPackDone({ok:true,smart:true,tiles:4172,ready:0,fresh:0,sourceMissing:0,fast:3950})',sb);
  const asked=vm.runInContext('__asked',sb);
  ok('update done: estimate asked for pack centre, not GPS centre',
     asked&&Math.abs(asked.lat-22.537737)<1e-9&&Math.abs(asked.lng-57.538891)<1e-9&&asked.r===25,JSON.stringify(asked));
  const pin=vm.runInContext('_packEstPin',sb);
  ok('update done: pin name stripped of radius suffix',pin&&pin.name==='ولاية أدم، عمان',pin&&pin.name);
  ok('update done: empty counter + بدأ التنزيل gone',
     el('packProgWrap').classList.contains('hidden')&&el('packProgTxt').textContent==='');
  ok('update done: no-updates message intact',el('updProgTxt').textContent.includes('لا تحديثات'));
  // his own centre/radius change ends the pin (static wiring)
  ok('pin cleared on centre change',src.includes("$('packCenter').addEventListener('change',()=>{_packEstPin=null;"));
  ok('pin cleared on radius change',src.includes('packRadius=+b.dataset.r;_packEstPin=null;'));
  ok('pin cleared on new coords/search',src.includes("coordPlace={lat:r.lat,lng:r.lng,placeName:'',nameLang:''};_packEstPin=null;")
     &&src.includes("searchedPlace={lat:r.lat,lng:r.lng,name:r.short||r.name,nameLang:uiLang};_packEstPin=null;"));
  ok('download button follows pin',src.includes('const c=_packEstPin?{lat:_packEstPin.lat,lng:_packEstPin.lng,name:_packEstPin.name}:packCenterCoords();'));
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
