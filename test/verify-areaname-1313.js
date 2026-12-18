'use strict';
/* 1.313 — Hilal's order (screenshot of the pack-centre dropdown):
   «عدلي مسمى مركز الخريطه الحالي الى مساحه محدده على الخريطه».
   Rename only, no function change: the dropdown option, the stored
   pack name for new downloads, the pack display name and the two
   guidance messages now say «مساحة محددة على الخريطة» /
   "Selected area on the map". Packs already stored under the old
   «مركز الخريطة» / "Map centre" name stay recognised as structural
   (renameable, label appended) and display under the new name. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const html=fs.readFileSync(dir+'/index.html','utf8');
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

/* static */
ok('APP_VERSION 1.313',src.includes("const APP_VERSION='1.313';"));
ok('old dropdown label gone',!src.includes("L('مركز الخريطة الحالي'")&&!src.includes("'Current map centre'")&&!html.includes('مركز الخريطة الحالي'));
ok('new dropdown label ar+en',src.includes("o2.textContent=L('مساحة محددة على الخريطة','Selected area on the map')"));
ok('option value unchanged (center)',src.includes("o2.value='center'"));
ok('guidance messages renamed',src.includes('اختر «مساحة محددة على الخريطة»')&&src.includes('choose Selected area on the map')&&src.includes('بدّل إلى «مساحة محددة على الخريطة»')&&src.includes('switch to Selected area on the map'));
ok('no old name in any L() user string',!/L\('[^']*مركز الخريطة/.test(src)&&!/L\('[^']*','[^']*Map centre/.test(src));

/* behaviour on the real functions */
function sandbox(lang){
  const store={};
  const sb={console,uiLang:lang,
    L:(a,b)=>lang==='en'?b:a,
    localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v}},
    fmtCoordsDisp:(lat,lng)=>lat+', '+lng,
    AUTO_PLACE_NAME_RE:/^(?:مكاني|My place) — (\d{2}:\d{2})$/,
    packNameCache:{},packNamePending:{},GN:null,
    $:id=>sb._els[id],_els:{packCenter:{value:'center'}},
    mapObj:{getCenter:()=>({lat:22.9,lng:57.5})},
    coordPlace:null,searchedPlace:null,myLoc:null,state:{places:[]}};
  vm.createContext(sb);
  vm.runInContext(['packStructuralBase','packRenameable','packCustomKey','packCustomNames','packCustomName','packDisplayName','packCenterCoords'].map(n=>extractFn(src,n)).join('\n'),sb);
  return sb;
}
for(const lang of ['ar','en']){
  const sb=sandbox(lang);const run=e=>vm.runInContext(e,sb);
  const want=lang==='en'?'Selected area on the map':'مساحة محددة على الخريطة';
  const suffix=lang==='en'?' (500 km)':' (500 كم)';
  ok(lang+': new pack name from centre coords',run('packCenterCoords().name')===want,run('packCenterCoords().name'));
  ok(lang+': centre coords unchanged',run('packCenterCoords().lat')===22.9&&run('packCenterCoords().lng')===57.5);
  ok(lang+': old Arabic pack displays new name',run("packDisplayName({name:'مركز الخريطة (500 كم)',lat:22.9,lng:57.5,radiusKm:500})")===want+suffix,
     run("packDisplayName({name:'مركز الخريطة (500 كم)',lat:22.9,lng:57.5,radiusKm:500})"));
  ok(lang+': old English pack displays new name',run("packDisplayName({name:'Map centre (500 km)',lat:22.9,lng:57.5,radiusKm:500})")===want+suffix);
  ok(lang+': new pack displays new name',run("packDisplayName({name:'مساحة محددة على الخريطة (25 كم)',lat:22.9,lng:57.5,radiusKm:25})")===want+(lang==='en'?' (25 km)':' (25 كم)'));
  ok(lang+': old pack still renameable',run("packRenameable({name:'مركز الخريطة (500 كم)'})")===true&&run("packRenameable({name:'Map centre (500 km)'})")===true);
  ok(lang+': new pack renameable',run("packRenameable({name:'مساحة محددة على الخريطة (25 كم)'})")===true&&run("packRenameable({name:'Selected area on the map (25 km)'})")===true);
  ok(lang+': my-location pack untouched',run("packDisplayName({name:'موقعي الحالي (50 كم)',lat:22.9,lng:57.5,radiusKm:50})")===(lang==='en'?'My current location (50 km)':'موقعي الحالي (50 كم)'));
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
