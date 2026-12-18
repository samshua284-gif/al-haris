'use strict';
/* 1.324 — Hilal's screenshot: copied-coordinate pack (Adam coords,
   25 km) downloaded, Update pressed -> «لا تحديثات… فُحصت 4172
   بلاطة», yet the estimate above still showed «≈ 4222 عنصر جديد
   يُنزَّل» — the new items were not downloaded after the update.
   Two causes, both fixed:
   1) __onPackDone never refreshed the estimate, so the pre-download
      «new items» count stayed on screen after download AND update.
   2) Smart update routed a MISSING tile with an old 404 record
      through HEAD verification; a failed HEAD counted it
      «unverifiable» and the new tile was never fetched. Missing
      tiles are now fetched directly (vec 404 in the same build is
      still skipped — the estimate does not count those as new). */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.324',src.includes("const APP_VERSION='1.324';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.324 vc325',man.includes('versionName="1.324"')&&man.includes('versionCode="325"'));}catch(e){ok('manifest 1.324 vc325',false)}
ok('1.311 phoneHeading rule intact',src.includes('function phoneHeading(){return azNative!=null?azNative:heading}'));
ok('no 1.320 freshGuidanceState',!src.includes('freshGuidanceState'));

/* --- native classification: missing tiles fetched directly --- */
ok('smart: missing branch has no 404 exclusion',
   /else if \(missing\) \{\s*\/\* 1\.324/.test(java)
   && !java.includes('else if (missing && !"404".equals(etagFor(f)))'));
ok('smart: vec 404 same-build still skipped (estimate agrees)',
   java.includes('if (missing && "404".equals(etagFor(f)) && vec && !vecChanged)'));
ok('verify: HEAD unreachable + no local copy -> fetch, not unverifiable',
   /if \(head == null && !present\) \{[\s\S]{0,400}?fetchSmartTile\(/.test(java));
ok('estimate still excludes known-404 from new count',
   java.includes('if (tilePresent(f, isVec) || "404".equals(etagFor(f))) shared++;'));

/* --- his numbers: Adam coords 25 km pack = 4172 tiles checked --- */
function tileRange(lat,lng,rKm,z){
  const dLat=rKm/111.32,dLng=rKm/(111.32*Math.cos(lat*Math.PI/180)),n=1<<z;
  const Y=la=>Math.floor((1-Math.log(Math.tan(la*Math.PI/180)+1/Math.cos(la*Math.PI/180))/Math.PI)/2*n);
  const cl=v=>Math.max(0,Math.min(n-1,v));
  return [cl(Math.floor((lng-dLng+180)/360*n)),cl(Math.floor((lng+dLng+180)/360*n)),
          cl(Y(lat+dLat)),cl(Y(lat-dLat))];
}
const rVec=(R,z)=>z>=14?Math.min(R,50):z===13?Math.min(R,150):z>=11?Math.min(R,300):R;
const rSat=(R,z)=>z>=16?Math.min(R,2):z>=14?Math.min(R,50):R;
let total=0;
for(let z=7;z<=13;z++){const r=tileRange(22.537737,57.538891,rVec(25,z),z);total+=(r[1]-r[0]+1)*(r[3]-r[2]+1)}
for(let z=7;z<=18;z++){const r=tileRange(22.537737,57.538891,rSat(25,z),z);total+=(r[1]-r[0]+1)*(r[3]-r[2]+1)}
ok('Adam coords 25km pack tiles = 4172 (his update check)',total===4172,total);

/* --- JS: __onPackDone refreshes the estimate (download + update) --- */
function extractDone(s){
  const i=s.indexOf('window.__onPackDone=');if(i<0)throw new Error('onPackDone');
  let d=0,k=s.indexOf('{',i),st=null;const start=k;
  while(k<s.length){const c=s[k],n=s[k+1];
    if(st==='line'){if(c==='\n')st=null}
    else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
    else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
    else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
      else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
      else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
  throw new Error('onPackDone body');
}
function simulate(refresh){
  const els={};
  const el=id=>els[id]||(els[id]={textContent:'',style:{},disabled:false,classList:{add(){},remove(){},toggle(){}}});
  const sb={console,L:a=>a,setTimeout:()=>0,clearTimeout:()=>{},
    document:{getElementById:el},window:{}};
  sb.$=el;
  vm.createContext(sb);
  vm.runInContext([
    'let packDownloading=true,packJobKey="x",packJobRefresh='+(refresh?'true':'false')+',packJobName="Adam (25)";',
    'let packCurrentJob={kind:"pack",name:"Adam (25)",lat:22.537737,lng:57.538891,radius:25};',
    'let packResume=null,packResumeFloor=0,packQueue=[],partialTiles=5;',
    'let _packProgTimer=null,_packProgPending=null;',
    'let __estRefresh=0,__renders=0;',
    'function renderPacks(){__renders++}',
    'function refreshPackEst(){__estRefresh++}',
    'function paintPackResume(){} function refreshMapStyle(){}',
    'function clearPackResume(){} function clearPackCentreResult(){}',
    'function startPackJob(){}',
    extractDone(src)
  ].join('\n'),sb);
  const r=refresh
    ? {ok:true,smart:true,tiles:4172,ready:0,fresh:0,sourceMissing:0,fast:3950}
    : {ok:true,tiles:4172,fresh:4222,mb:44.8};
  vm.runInContext('window.__onPackDone('+JSON.stringify(r)+')',sb);
  return {est:vm.runInContext('__estRefresh',sb),
          renders:vm.runInContext('__renders',sb),
          txt:el(refresh?'updProgTxt':'packProgTxt').textContent};
}
const dl=simulate(false);
ok('download done -> estimate refreshed (no stale new-items count)',dl.est===1,dl.est);
ok('download done -> pack list rendered',dl.renders===1,dl.renders);
const up=simulate(true);
ok('smart update done (no updates) -> estimate refreshed',up.est===1,up.est);
ok('smart update message still honest no-updates',up.txt.includes('لا تحديثات'),up.txt);

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
