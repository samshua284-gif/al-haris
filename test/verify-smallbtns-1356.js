'use strict';
/* 1.356 — Hilal screenshot: pinning in direction mode opened the
   name editor with Save alone, no hide/cancel. Replay renderMapPlaces
   with a DOM stub: editor must show Save + Hide side by side, and
   Hide closes without saving the typed name, hides the pin, and
   keeps the place saved. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const css=fs.readFileSync(dir+'/style.css','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.356',src.includes("const APP_VERSION='1.356';"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.356 vc357',man.includes('versionName="1.356"')&&man.includes('versionCode="357"'));
const idx=fs.readFileSync(dir+'/index.html','utf8');
ok('fast open preserved: elements before boot script, veil no word',
  idx.indexOf('id="tabbar"')<idx.indexOf("sc.src='app.js'")&&
  idx.includes('<div id="bootVeil" aria-hidden="true"><i></i></div>'));
ok('pin keep/hide mechanism not revived',!/pinKeep|keepPin|pinHideArm/.test(src));
ok('editor buttons side by side (flex row)',css.includes('.pinEditBtns{display:flex'));
ok('save/hide compact: padding 7px 4px font 13.5',css.includes('.pinEditBtns .pinRen,.pinEditBtns .pinDel{flex:1;width:auto;padding:7px 4px;font-size:13.5px'));
ok('popup narrower 195px',src.includes("maxWidth:'195px'")&&!src.includes("maxWidth:'250px'"));
ok('name input compact',css.includes('.pinNameInp{width:100%;box-sizing:border-box;padding:6px 8px;font-size:14px'));
function extractFn(s,name){const i=s.indexOf('function '+name+'(');let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}throw new Error(name)}
class El{
 constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.className='';this.textContent='';this.value='';this._html=''}
 set innerHTML(v){this._html=v;if(v==='')this.children=[]}
 get innerHTML(){return this._html}
 appendChild(c){this.children.push(c);return c}
 addEventListener(t,f){this.listeners[t]=f}
 click(){if(this.listeners.click)this.listeners.click({stopPropagation(){},preventDefault(){}})}
 focus(){} select(){}
}
function scenario(){
 const saved=[];
 const sb={console,uiLang:'ar',mapObj:{},placeEditOpen:false,mapMarkers:[],_placesSig:null,
  state:{places:[{name:'مكاني',lat:1,lng:2,savedAt:3}]},
  document:{createElement:t=>new El(t)},
  L:a=>a,placeSavedLabel:()=>'',preservePlaceTime(){},
  GN:{savePlaces:j=>saved.push(JSON.parse(j))},
  renderPlaces(){},renderArrow(){},renderHomeArrow(){},updateNav(){sb.__nav=(sb.__nav||0)+1}};
 sb.maplibregl={
  Popup:class{setDOMContent(d){this.dv=d;sb.__pop=this}remove(){this.removed=true}},
  Marker:class{setLngLat(){return this}setPopup(){return this}addTo(){return this}remove(){}}};
 vm.createContext(sb);
 vm.runInContext('let _placesSig=null;\n'+extractFn(src,'hidePlacePin')+'\n'+extractFn(src,'renderMapPlaces'),sb);
 vm.runInContext('renderMapPlaces()',sb);
 return{sb,saved};
}
/* A: editor shows Save and Hide beside each other */
let {sb,saved}=scenario();
let dv=sb.__pop.dv;
const ren=dv.children.find(c=>c.className==='pinRen');
ren.click();
const row=dv.children.find(c=>c.className==='pinEditBtns');
ok('editor row exists with Save + Hide beside each other',
  !!row&&row.children.length===2&&row.children[0].textContent==='حفظ'&&row.children[1].textContent==='إخفاء من الخريطة',
  row?row.children.map(c=>c.textContent).join('|'):'no row');
/* B: Hide dismisses without saving typed name, hides pin, place kept */
const inp=dv.children.find(c=>c.className==='pinNameInp');
inp.value='اسم جديد';
row.children[1].click();
ok('hide: popup closed, editor flag cleared',sb.__pop.removed===true&&sb.placeEditOpen===false);
ok('hide: typed name NOT saved, place kept hidden',
  sb.state.places.length===1&&sb.state.places[0].name==='مكاني'&&sb.state.places[0].hidden===true,
  JSON.stringify(sb.state.places));
ok('hide: persisted hidden place + nav ring refresh',
  saved.length===1&&saved[0][0].hidden===true&&saved[0][0].name==='مكاني'&&(sb.__nav||0)>=1);
/* C: Save still saves the name and keeps pin visible */
({sb,saved}=scenario());
dv=sb.__pop.dv;
dv.children.find(c=>c.className==='pinRen').click();
dv.children.find(c=>c.className==='pinNameInp').value='بيتي';
dv.children.find(c=>c.className==='pinEditBtns').children[0].click();
ok('save: name saved, pin stays visible',
  sb.state.places[0].name==='بيتي'&&!sb.state.places[0].hidden,
  JSON.stringify(sb.state.places));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
