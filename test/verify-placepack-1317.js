'use strict';
/* 1.317 — Hilal's order: deleting a pack must not delete its saved
   place nor remove it from «العودة إلى مكان مثبّت» until this
   place's pack is downloaded again; pressing the place in either
   list shows «نزّل حزمة هذا المكان», gone within two seconds. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const app=fs.readFileSync(dir+'/app.js','utf8');
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
let pass=0,fail=0;
function ok(n,c){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n)}}
ok('APP_VERSION 1.317',app.includes("const APP_VERSION='1.317';"));
ok('notice text exact + 2000 ms',app.includes("toast(L('نزّل حزمة هذا المكان','Download this place’s pack'),2000)"));
ok('saved-places press wired to notice',app.includes("d.onclick=e=>{if(e.target.tagName==='BUTTON'||e.target.tagName==='INPUT')return;openPlaceOrNotice(p)}"));
ok('return-list press wired to notice',app.includes("else{const p=pl[+val.slice(1)];if(p)openPlaceOrNotice(p)}"));
ok('coverage cache refreshed in renderPacks',app.includes('_packsCache=data.packs||[];'));
ok('return list still renders every place',app.includes("pl.forEach((p,i)=>mk('📍 <b>'+p.name+'</b>'"));
/* Pack deletion never touches places: JS delete handler and native
   deletePackTiles contain no places reference. */
const delBlock=app.slice(app.indexOf('GN.deletePackTiles'),app.indexOf('GN.deletePackTiles')+600);
ok('JS pack-delete handler leaves places alone',!delBlock.includes('state.places')&&!delBlock.includes('savePlaces'));
const natStart=java.indexOf('public String deletePackTiles');
const natBlock=java.slice(natStart,natStart+4000);
ok('native pack deletion leaves places alone',natStart>0&&!/places/i.test(natBlock));

/* Behaviour simulation: extract the real toast + coverage code. */
const start=app.indexOf('let _toastTimer=null;');
const end=app.indexOf('/* ---------- places & arrow ---------- */');
ok('toast+coverage block extractable',start>0&&end>start);
const havLine=app.match(/function hav\(a,b,c,d\)\{[^}]+\}/)[0];
let toastEl=null,lastDelay=null,opened=[],unhidden=[];
const fakeDoc={createElement:()=>({id:'',style:{},textContent:''}),body:{appendChild:el=>{toastEl=el}}};
const fake$=id=>id==='toast'?toastEl:null;
const fakeSetTimeout=(fn,ms)=>{lastDelay=ms;return 1};
const src=havLine+'\n'+app.slice(start,end)
  +'\nreturn {placePackCovered,openPlaceOrNotice,toast,setCache:v=>{_packsCache=v}};';
const api=new Function('$','document','GN','L','unhidePlace','openMapAt','setTimeout','clearTimeout',src)(
  fake$,fakeDoc,null,(ar,en)=>ar,p=>unhidden.push(p),(lat,lng)=>opened.push([lat,lng]),fakeSetTimeout,()=>{});
const place={name:'مكاني',lat:22.38,lng:57.53};
/* No packs at all (its pack deleted): notice, no map opening. */
api.setCache([]);
ok('no packs: place not covered',api.placePackCovered(place)===false);
ok('no packs: press shows notice, opens nothing',
   api.openPlaceOrNotice(place)===false&&opened.length===0&&toastEl.textContent==='نزّل حزمة هذا المكان');
ok('notice fully gone within 2 s (fade starts 1750 ms)',lastDelay===1750);
/* A far 25 km pack does not cover it; a covering 500 km pack does
   (500 includes the 25/50 ranges at the same place). */
api.setCache([{name:'بعيدة',lat:23.38,lng:57.53,radiusKm:25}]);
ok('far 25 km pack: still not covered',api.placePackCovered(place)===false);
api.setCache([{name:'موقعي الحالي',lat:22.38,lng:57.53,radiusKm:500}]);
ok('covering 500 km pack: covered',api.placePackCovered(place)===true);
ok('covered: press opens map on the place',
   api.openPlaceOrNotice(place)===true&&opened.length===1&&opened[0][0]===22.38&&unhidden.length===1);
/* Edge of radius counts as covered; just outside does not. */
api.setCache([{name:'حافة',lat:22.38+24.9/111.195,lng:57.53,radiusKm:25}]);
ok('place at pack edge: covered',api.placePackCovered(place)===true);
api.setCache([{name:'خارج',lat:22.38+26/111.195,lng:57.53,radiusKm:25}]);
ok('place just outside pack: not covered',api.placePackCovered(place)===false);
/* Other toasts keep their old life. */
api.toast('x');ok('default toast life unchanged (2200)',lastDelay===2200);
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
