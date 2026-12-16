'use strict';
/* 1.250 — Hilal: (1) after hiding the pin from the map, returning to it
   showed only the yellow ring, no pin — opening navigation to a place
   now un-hides it centrally (all return paths). (2) foggy-yellow
   hide/show box in «العودة إلى مكان مثبّت», last two places never
   hidden, like saved places. */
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
function mkEl(){const e={textContent:'',className:'',children:[],style:{},
  appendChild(c){this.children.push(c)}};
  Object.defineProperty(e,'innerHTML',{get(){return this._h||''},set(v){this._h=v;if(v==='')this.children=[]}});return e}
function setup(nPlaces,withSignal){
  const box=mkEl(),btn=mkEl(),sel={value:''};
  const els={homeReturnList:box,btnToggleReturn:btn,arrowTarget:sel};
  const places=[];for(let i=0;i<nPlaces;i++)places.push({name:'p'+i,lat:22+i,lng:57+i});
  const sb={console,uiLang:'ar',myLoc:null,state:{places,whispers:withSignal?[{}]:[]},
    $:id=>els[id]||null,document:{createElement:()=>mkEl()},
    hav:()=>100,fmtDist:()=>'100 م',
    arrowTargetObj:()=>null,renderArrow(){},renderHomeArrow(){},
    unhidePlace(){},openMapAt(){},openMap(){}};
  vm.createContext(sb);
  vm.runInContext([extractFn(src,'L'),
    'let returnListOpen=true,_retSig="",startedOver=false,returnHidden=false;',
    extractFn(src,'paintReturnToggle'),extractFn(src,'toggleReturnHidden'),
    extractFn(src,'renderReturnLists')].join('\n'),sb);
  return{box,btn,sb,get:e=>vm.runInContext(e,sb)};
}
const vis=box=>box.children.map(r=>!/(^| )hidden( |$)/.test(r.className));
// 5 places + signal: hide -> last two places + signal visible
let t=setup(5,true);t.get('renderReturnLists();paintReturnToggle()');
ok('5+sig initial all visible + إخفاء',vis(t.box).every(Boolean)&&t.box.children.length===6&&t.btn.textContent==='إخفاء',vis(t.box));
ok('toggle returns true',t.get('toggleReturnHidden()')===true);
ok('5+sig hidden: last two places + signal',JSON.stringify(vis(t.box))==='[false,false,false,true,true,true]',vis(t.box));
ok('hidden label إظهار',t.btn.textContent==='إظهار');
ok('show restores all',t.get('toggleReturnHidden()')===false&&vis(t.box).every(Boolean)&&t.btn.textContent==='إخفاء');
// 3 places, no signal
t=setup(3,false);t.get('renderReturnLists();toggleReturnHidden()');
ok('3 hidden: [f,t,t]',JSON.stringify(vis(t.box))==='[false,true,true]',vis(t.box));
// 2 places: nothing hidden
t=setup(2,false);t.get('renderReturnLists();toggleReturnHidden()');
ok('2 hidden: both stay',vis(t.box).every(Boolean));
// English label
t=setup(4,false);t.get('renderReturnLists();toggleReturnHidden()');t.sb.uiLang='en';t.get('paintReturnToggle()');
ok('en Show',t.btn.textContent==='Show');
// (1) unhidePlaceAt on real functions
let saved=null,renders=0;
const sb2={console,state:{places:[
  {name:'a',lat:22.1,lng:57.1,hidden:true},
  {name:'b',lat:22.2,lng:57.2,hidden:true},
  {name:'c',lat:22.1,lng:57.1,hidden:true}]},
  GN:{savePlaces:j=>{saved=JSON.parse(j)}},renderMapPlaces:()=>{renders++}};
vm.createContext(sb2);
vm.runInContext([extractFn(src,'unhidePlace'),extractFn(src,'unhidePlaceAt')].join('\n'),sb2);
const get2=e=>vm.runInContext(e,sb2);
ok('unhide at coords returns true',get2('unhidePlaceAt(22.1,57.1)')===true);
ok('matching pins unhidden, other stays hidden',
  sb2.state.places[0].hidden===false&&sb2.state.places[2].hidden===false&&sb2.state.places[1].hidden===true);
ok('persisted + map re-rendered',!!saved&&saved[0].hidden===false&&renders===1);
ok('no match returns false, no extra save/render',get2('unhidePlaceAt(1,1)')===false&&renders===1);
// central wiring in openMapAt, signal targets exempt
const oma=extractFn(src,'openMapAt');
ok('openMapAt un-hides place targets',oma.includes("if(kind!=='w')unhidePlaceAt(lat,lng);"));
ok('home arrow path goes through openMapAt',src.includes("const t=arrowTargetObj();if(t){openMapAt(t.lat,t.lng,t.kind);return}"));
// static: button beside return button, before scripts, foggy yellow class
const iBtn=html.indexOf('id="btnToggleReturn"'),iRet=html.indexOf('id="btnReturnPickH"'),iScript=html.indexOf('<script');
ok('button beside return button, before scripts',iRet>0&&iBtn>iRet&&iScript>iBtn);
ok('button foggy-yellow + data-nolang',/<button class="btn small packHideBtn" id="btnToggleReturn" data-nolang>إخفاء<\/button>/.test(html));
ok('onclick wired',src.includes("['btnToggleReturn',()=>{toggleReturnHidden()}]"));
ok('repaint on language switch',src.includes('try{paintReturnToggle()}catch(e){}'));
ok('version 1.250',src.includes("const APP_VERSION='1.250';"));
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
