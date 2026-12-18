'use strict';
/* 1.319 — Hilal's order: the saved-places notice alone becomes
   «انسخ الإحداثية ونزّل الحزمة» in the same frame but transparent
   white, with the text inside in yellow. The return list and the
   newest pinned place keep «نزّل حزمة هذا المكان» exactly as before. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const app=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n)}}
ok('APP_VERSION 1.319',app.includes("const APP_VERSION='1.319';"));
ok('saved-places press passes saved flag',app.includes('openPlaceOrNotice(p,true)'));
ok('return-list press has no saved flag',app.includes('else{const p=pl[+val.slice(1)];if(p)openPlaceOrNotice(p)}'));
const jpLine=app.split('\n').find(l=>l.includes("const jpEl=$('journeyPlace')"))||'';
ok('newest pin notice unchanged',jpLine.includes("toast(L('نزّل حزمة هذا المكان','Download this place’s pack'),2000)")&&!jpLine.includes('savedPlace'));

/* Behaviour simulation: extract the real toast + coverage code. */
const start=app.indexOf('let _toastTimer=null;');
const end=app.indexOf('/* ---------- places & arrow ---------- */');
ok('toast+coverage block extractable',start>0&&end>start);
const havLine=app.match(/function hav\(a,b,c,d\)\{[^}]+\}/)[0];
let toastEl=null,lastDelay=null,opened=[],unhidden=[];
const fakeDoc={createElement:()=>({id:'',style:{},textContent:''}),body:{appendChild:el=>{toastEl=el}}};
const fake$=id=>id==='toast'?toastEl:null;
const src=havLine+'\n'+app.slice(start,end)
  +'\nreturn {placePackCovered,openPlaceOrNotice,toast,setCache:v=>{_packsCache=v}};';
const api=new Function('$','document','GN','L','unhidePlace','openMapAt','setTimeout','clearTimeout',src)(
  fake$,fakeDoc,null,(ar,en)=>ar,p=>unhidden.push(p),(lat,lng)=>opened.push([lat,lng]),
  (fn,ms)=>{lastDelay=ms;return 1},()=>{});
const place={name:'مكاني',lat:22.38,lng:57.53};
api.setCache([]); // its pack deleted: no covering pack
/* Saved places: new text, transparent-white frame, yellow text. */
ok('saved press: notice only, no map',api.openPlaceOrNotice(place,true)===false&&opened.length===0);
ok('saved notice text exact',toastEl.textContent==='انسخ الإحداثية ونزّل الحزمة');
ok('saved frame transparent white',toastEl.style.cssText.includes('background:rgba(255,255,255,.18)')&&toastEl.style.cssText.includes('border:1px solid rgba(255,255,255,.65)'));
ok('saved text yellow',toastEl.style.cssText.includes('color:#ffd400'));
ok('saved frame same shape as before',toastEl.style.cssText.includes('border-radius:999px;padding:9px 18px')&&toastEl.style.cssText.includes('bottom:86px'));
ok('saved notice gone within 2 s (fade at 1750 ms)',lastDelay===1750);
/* Return list: previous notice and dark frame restored on same element. */
ok('return press: notice only, no map',api.openPlaceOrNotice(place)===false&&opened.length===0);
ok('return notice text unchanged',toastEl.textContent==='نزّل حزمة هذا المكان');
ok('return frame back to previous dark',toastEl.style.cssText.includes('background:rgba(10,15,26,.96)')&&toastEl.style.cssText.includes('color:#f2e9d8')&&!toastEl.style.cssText.includes('#ffd400'));
ok('return notice gone within 2 s',lastDelay===1750);
/* Covered place from saved list still opens the map, no notice. */
api.setCache([{name:'موقعي الحالي',lat:22.38,lng:57.53,radiusKm:500}]);
ok('covered saved press opens map',api.openPlaceOrNotice(place,true)===true&&opened.length===1&&unhidden.length===1);
/* Ordinary toasts keep dark frame and old life after a saved notice. */
api.setCache([]);api.openPlaceOrNotice(place,true);
api.toast('x');
ok('ordinary toast resets dark frame + 2200 life',toastEl.style.cssText.includes('background:rgba(10,15,26,.96)')&&lastDelay===2200);
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
