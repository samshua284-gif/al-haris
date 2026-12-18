'use strict';
/* 1.318 — Hilal's orders from his screenshots:
   1) Pressing the newest pinned place («المكان المثبّت الجديد») shows
      «نزّل حزمة هذا المكان», gone within two seconds, when no pack
      covers it — like saved places / return list (1.317).
   2) The pre-download size estimate said 802 MB for his 500 km pack
      that actually downloaded 347.8 MB; the estimate is recalibrated
      per layer/zoom from measured real tiles. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const app=fs.readFileSync(dir+'/app.js','utf8');
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
let pass=0,fail=0;
function ok(n,c){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n)}}
ok('APP_VERSION 1.318',app.includes("const APP_VERSION='1.318';"));

/* --- 1) newest-pin press behaviour: run the real handler line --- */
const jpLine=app.split('\n').find(l=>l.includes("const jpEl=$('journeyPlace')"));
ok('journeyPlace handler present',!!jpLine);
ok('handler checks coverage before journey',!!jpLine&&jpLine.indexOf('placePackCovered(p)')<jpLine.indexOf('journeyPin='));
ok('handler notice exact + 2000 ms',!!jpLine&&jpLine.includes("toast(L('نزّل حزمة هذا المكان','Download this place’s pack'),2000)"));
function runJp(covered){
  let journeyPin='unset';const events=[];
  const $=id=>({set onclick(fn){this._fn=fn},get onclick(){return this._fn}});
  const el={};const $$=()=>el;
  const state={places:[{name:'مكاني',lat:22.38,lng:57.53}]};
  const fn=new Function('$','state','placePackCovered','toast','L','unhidePlace','openMapAt',
    'let journeyPin=null;'+jpLine+';return ()=>({journeyPin,fn:jpEl.onclick})')(
    $$,state,()=>covered,(m,ms)=>events.push(['toast',m,ms]),(ar,en)=>ar,
    p=>events.push(['unhide',p.name]),(lat,lng)=>events.push(['open',lat,lng]));
  const out=fn();out.fn();const after=fn();
  return {events,journeyPin:after.journeyPin};
}
const unc=runJp(false);
ok('uncovered newest pin: notice only, no journey, no map',
   unc.events.length===1&&unc.events[0][0]==='toast'&&unc.events[0][1]==='نزّل حزمة هذا المكان'&&unc.events[0][2]===2000&&unc.journeyPin===null);
const cov=runJp(true);
ok('covered newest pin: journey starts and map opens, no notice',
   cov.events.some(e=>e[0]==='open')&&!cov.events.some(e=>e[0]==='toast')&&cov.journeyPin&&cov.journeyPin.lat===22.38);

/* --- 2) estimate calibration --- */
ok('flat 30KB/14KB estimate gone',!java.includes('vecNew * 30000L')&&!java.includes('satNew * 14000L'));
ok('per-zoom estimator present',java.includes('static long estTileBytes(boolean vec, int z)'));
ok('estimate accumulates per-tile bytes',java.includes('newBytes += per')&&java.includes('totalBytes += per'));
/* Replica of tileRange + radius tiers + estTileBytes (numbers read
   from the Java source above) for Hilal's own case: 500 km pack,
   47,230 tiles, actually 347.8 MB, old estimate 802 MB. */
function tileRange(lat,lng,rkm,z){
  const dLat=rkm/111.32,dLng=rkm/(111.32*Math.cos(lat*Math.PI/180)),n=1<<z;
  const Y=la=>Math.floor((1-Math.log(Math.tan(la*Math.PI/180)+1/Math.cos(la*Math.PI/180))/Math.PI)/2*n);
  const cl=v=>Math.max(0,Math.min(n-1,v));
  return [cl(Math.floor((lng-dLng+180)/360*n)),cl(Math.floor((lng+dLng+180)/360*n)),cl(Y(lat+dLat)),cl(Y(lat-dLat))];
}
const rvec=(rk,z)=>z>=14?Math.min(rk,50):z===13?Math.min(rk,150):z>=11?Math.min(rk,300):rk;
const rsat=(rk,z)=>z>=16?Math.min(rk,2):z>=14?Math.min(rk,50):(rk>=500?(z<=10?500:300):rk);
const est=(vec,z)=>vec?(z<=9?30000:z===10?8000:z===11?5000:2500)
  :(z<=10?8000:z===11?9000:z===12?8000:z===13?7000:z<=15?13000:z===16?15000:z===17?11000:8000);
function estimateMB(lat,lng,rk){
  let tiles=0,bytes=0,oldBytes=0;
  for(const vec of [true,false])for(let z=7;z<=(vec?13:18);z++){
    const r=tileRange(lat,lng,vec?rvec(rk,z):rsat(rk,z),z);
    const n=(r[1]-r[0]+1)*(r[3]-r[2]+1);
    tiles+=n;bytes+=n*est(vec,z);oldBytes+=n*(vec?30000:14000);
  }
  return {tiles,mb:bytes/1048576,oldMb:oldBytes/1048576};
}
const adam500=estimateMB(22.9333,57.5333,500);
console.log('Adam 500km: tiles='+adam500.tiles+' newEst='+adam500.mb.toFixed(1)+'MB oldEst='+adam500.oldMb.toFixed(1)+'MB actual=347.8MB');
ok('Adam 500 km tile count near his screenshot (47230, centre differs slightly)',Math.abs(adam500.tiles-47230)<200);
ok('old estimate reproduced (~802 MB)',adam500.oldMb>750&&adam500.oldMb<850);
ok('new estimate near actual 347.8 MB (within 15%)',Math.abs(adam500.mb-347.8)/347.8<0.15);
const sanaa500=estimateMB(15.3694,44.1910,500);
const cairo50=estimateMB(30.0444,31.2357,50);
const adam25=estimateMB(22.9333,57.5333,25);
console.log('Sanaa 500km est='+sanaa500.mb.toFixed(1)+'MB (old '+sanaa500.oldMb.toFixed(1)+'); Cairo 50km est='+cairo50.mb.toFixed(1)+'MB sampled~144; Adam 25km est='+adam25.mb.toFixed(1)+'MB');
ok('Sanaa 500 km estimate far below old 745 MB',sanaa500.mb<450);
ok('dense Cairo 50 km estimate stays honest (120-220 MB)',cairo50.mb>120&&cairo50.mb<220);
ok('Adam 25 km estimate plausible (35-75 MB)',adam25.mb>35&&adam25.mb<75);
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
