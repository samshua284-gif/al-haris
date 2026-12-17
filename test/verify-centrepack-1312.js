'use strict';
/* 1.312 — Hilal's report + screenshot after downloading a 500 km
   «مركز الخريطة الحالي» pack: «صار تعليق في الخريطة وفراغات سوداء»
   (satellite map, bearing 65, large navy voids around the tiles),
   then «الموقع الحالي لا توجد به مشاكل» — centre pack only.
   Causes, both centre-specific:
   (1) With map-centre selected, every moveend (heading-up bearing
       writes included) re-ran refreshPackEst, a SYNCHRONOUS native
       stat-check of ~48k tile files at 500 km quality, freezing
       the map thread while tiles tried to paint.
   (2) Tiles requested before the download (transparent PNG sat /
       404 vec) stayed in MapLibre's tile cache; the post-download
       refreshMapStyle diffed identical sources and never
       re-requested them, so navy voids stood over downloaded tiles.
   Fix: estimate scan on a native background thread (latest wins),
   centre moveend gated by real centre movement, and pack-done /
   clear-tiles reload the style with diff:false. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
 throw new Error('unbalanced '+name)}

/* static: version stamps */
ok('APP_VERSION 1.312',src.includes("const APP_VERSION='1.312';"));
/* static: forced tile re-ask after pack lands and after erase */
ok('refreshMapStyle forceTiles diff:false',
   /function refreshMapStyle\(forceTiles\)/.test(src)&&src.includes('forceTiles?{diff:false}:undefined'));
ok('pack done forces tile reload',src.includes('refreshMapStyle(true); /* 1.312: re-ask every tile'));
ok('clear tiles forces tile reload',src.includes('refreshMapStyle(true); /* 1.312: cached tiles'));
/* static: centre moveend gated by real movement, not every bearing write */
ok('centre moveend movement gate',
   src.includes('_centreEstAt')&&src.includes('Math.max(500,packRadius*10)'));
ok('old ungated moveend estimate gone',
   !src.includes("mapObj.on('moveend',()=>{if($('packCenter').value==='center')refreshPackEst()})"));
/* static: native scan off the WebView thread, latest wins */
ok('native packInfoAsync background thread',
   java.includes('public void packInfoAsync')&&java.includes('packInfoNext')&&
   java.includes('window.__onPackInfo'));
ok('native sync packInfo kept as delegate',
   /public String packInfo\(double lat, double lng, int radiusKm\) \{\s*return packInfoJson/.test(java));

/* behaviour: estimate request is async, sync bridge never called,
   only the newest answer paints */
const els={packEst:{textContent:''},btnDownloadPack:{disabled:false}};
let syncCalls=0;const asyncReq=[];
const sb={console,window:{},packRadius:500,packDownloading:false,
  L:a=>a,$:id=>els[id],
  packCenterCoords:()=>({lat:22.9,lng:57.5,name:'مركز الخريطة'}),
  GN:{packInfo:()=>{syncCalls++;return '{}'},
      packInfoAsync:(lat,lng,r,seq)=>asyncReq.push({lat,lng,r,seq})}};
vm.createContext(sb);
let behaviourOk=true;
try{
  vm.runInContext([extractFn(src,'paintPackEst'),extractFn(src,'refreshPackEstNow'),
    'let _packEstSeq=0,_packEstPending=null;'+
    src.slice(src.indexOf('window.__onPackInfo='),src.indexOf('function paintPackEst'))].join('\n'),sb);
}catch(e){behaviourOk=false;console.log('extract: '+e.message)}
ok('async estimate functions extractable',behaviourOk);
if(behaviourOk){
  const run=e=>vm.runInContext(e,sb);
  run('refreshPackEstNow()');
  ok('estimate issued async, sync bridge untouched',asyncReq.length===1&&syncCalls===0,
     'async='+asyncReq.length+' sync='+syncCalls);
  ok('nothing painted before the answer',els.packEst.textContent==='');
  run('refreshPackEstNow()'); /* newer request supersedes */
  sb.window.__onPackInfo(asyncReq[0].seq,{newTiles:111,mb:1,sharedTiles:0});
  ok('stale answer never paints',els.packEst.textContent==='');
  sb.window.__onPackInfo(asyncReq[1].seq,{newTiles:222,mb:2,sharedTiles:3});
  ok('newest answer paints with its numbers',
     els.packEst.textContent.includes('222')&&els.packEst.textContent.includes('مركز الخريطة'),
     els.packEst.textContent.slice(0,60));
  ok('500 km warning kept, no minute numbers',
     els.packEst.textContent.includes('وقت أطول في الاتصال البطيء'));
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
