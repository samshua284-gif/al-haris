'use strict';
/* 1.357 — Hilal screenshot: Hide with another pin present did not
   hide. Replay renderMapPlaces with a DOM stub: the intended pin
   has a second saved place at the same spot and another pin stands
   elsewhere. Hide (editor button and popup button) must hide every
   copy at the intended spot, keep the other pin drawn, and keep
   every place saved. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const css=fs.readFileSync(dir+'/style.css','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.357',src.includes("const APP_VERSION='1.357';"));
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
ok('manifest 1.357 vc358',man.includes('versionName="1.357"')&&man.includes('versionCode="358"'));
const idx=fs.readFileSync(dir+'/index.html','utf8');
ok('fast open preserved: elements before boot script, veil no word',
  idx.indexOf('id="tabbar"')<idx.indexOf("sc.src='app.js'")&&
  idx.includes('<div id="bootVeil" aria-hidden="true"><i></i></div>'));
ok('pin keep/hide mechanism not revived',!/pinKeep|keepPin|pinHideArm/.test(src));
ok('small save/hide buttons preserved',css.includes('.pinEditBtns .pinRen,.pinEditBtns .pinDel{flex:1;width:auto;padding:7px 4px;font-size:13.5px'));
ok('central hidePlacePin used by both hide buttons',
  (src.match(/^\s+hidePlacePin\(p\);/gm)||[]).length===2&&src.includes('function hidePlacePin(p){'));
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
 const sb={console,uiLang:'ar',mapObj:{},placeEditOpen:false,mapMarkers:[],__pops:[],
  state:{places:[
    {name:'مكاني',lat:1,lng:2,savedAt:3},
    {name:'مكاني',lat:1,lng:2,savedAt:4},
    {name:'الهدف',lat:5,lng:6,savedAt:5}]},
  document:{createElement:t=>new El(t)},
  L:a=>a,placeSavedLabel:()=>'',preservePlaceTime(){},
  GN:{savePlaces:j=>saved.push(JSON.parse(j))},
  renderPlaces(){},renderArrow(){},renderHomeArrow(){},updateNav(){sb.__nav=(sb.__nav||0)+1}};
 sb.maplibregl={
  Popup:class{setDOMContent(d){this.dv=d;sb.__pops.push(this)}remove(){this.removed=true}},
  Marker:class{setLngLat(c){this.coord=c;return this}setPopup(p){this.pop=p;return this}addTo(){return this}remove(){this.removed=true}}};
 vm.createContext(sb);
 vm.runInContext('let _placesSig=null;\n'+extractFn(src,'hidePlacePin')+'\n'+extractFn(src,'renderMapPlaces'),sb);
 vm.runInContext('renderMapPlaces()',sb);
 return{sb,saved};
}
/* A: editor Hide with another pin standing + a copy at the same spot */
let {sb,saved}=scenario();
ok('three pins drawn before hide',sb.mapMarkers.length===3,sb.mapMarkers.length);
let dv=sb.__pops[0].dv;
dv.children.find(c=>c.className==='pinRen').click();
const row=dv.children.find(c=>c.className==='pinEditBtns');
dv.children.find(c=>c.className==='pinNameInp').value='اسم جديد';
row.children[1].click();
ok('editor hide: both copies at intended spot hidden, typed name not saved',
  sb.state.places[0].hidden===true&&sb.state.places[1].hidden===true&&
  sb.state.places[0].name==='مكاني'&&sb.state.places[1].name==='مكاني',
  JSON.stringify(sb.state.places));
ok('editor hide: other pin remains visible and drawn alone',
  !sb.state.places[2].hidden&&sb.mapMarkers.length===1&&
  sb.mapMarkers[0].coord[0]===6&&sb.mapMarkers[0].coord[1]===5,
  JSON.stringify(sb.mapMarkers.map(m=>m.coord)));
ok('editor hide: all places kept saved + persisted + nav refreshed',
  sb.state.places.length===3&&saved.length===1&&saved[0].length===3&&
  saved[0][0].hidden===true&&saved[0][1].hidden===true&&!saved[0][2].hidden&&(sb.__nav||0)>=1);
/* B: popup Hide, even with a stale editor flag blocking repaint */
({sb,saved}=scenario());
sb.placeEditOpen=true;
dv=sb.__pops[0].dv;
dv.children.find(c=>c.className==='pinDel').click();
ok('popup hide: intended spot hidden, other pin drawn alone, flag cleared',
  sb.state.places[0].hidden===true&&sb.state.places[1].hidden===true&&
  !sb.state.places[2].hidden&&sb.mapMarkers.length===1&&sb.placeEditOpen===false,
  JSON.stringify(sb.state.places)+' markers='+sb.mapMarkers.length);
/* C: hiding the other pin leaves the intended spot standing */
({sb,saved}=scenario());
dv=sb.__pops[2].dv;
dv.children.find(c=>c.className==='pinDel').click();
ok('hide other pin: only it hides, first spot pins remain drawn',
  sb.state.places[2].hidden===true&&!sb.state.places[0].hidden&&
  !sb.state.places[1].hidden&&sb.mapMarkers.length===2,
  JSON.stringify(sb.state.places)+' markers='+sb.mapMarkers.length);
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
