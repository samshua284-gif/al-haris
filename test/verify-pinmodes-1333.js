'use strict';
/* 1.333 — Hilal: pin-keeping (1.332) worked only in Saved Places mode;
   add the return mode («العودة إلى مكان مثبّت») and the newly-pinned
   mode («المكان المثبّت الجديد» journey). Those doors armed
   navTarget/journeyPin/return-select in memory only, so an activity
   recreation while the task stayed in Recents lost ring/arrow/line/
   counter. The armed place session (mode+coords) is now recorded and
   restored while the task is active; Recents removal clears it with
   the pins. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const read=p=>{try{return fs.readFileSync(dir+'/'+p,'utf8')}catch(e){return ''}};
const man=read('src/AndroidManifest.xml'),build=read('build.sh');
const gjava=read('src/java/com/hilalsameer/guardian/G.java'),main=read('src/java/com/hilalsameer/guardian/MainActivity.java');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.334',src.includes("const APP_VERSION='1.334';"));
ok('manifest 1.334 vc335',man.includes('versionName="1.334"')&&man.includes('versionCode="335"'));
ok('build.sh guardian-1.334.apk',build.includes('guardian-1.334.apk')&&!build.includes('guardian-1.333.apk'));
ok('return door records return mode',src.includes("pinDoorMode='return';openPlaceOrNotice(p);pinDoorMode=null"));
ok('journey door records journey mode',src.includes("pinDoorMode='journey';openMapAt(p.lat,p.lng)"));
ok('saved door records saved mode',src.includes("if(fromSavedPlaces)pinDoorMode='saved'"));
ok('openMapAt saves place session, signal clears it',
  src.includes("if(kind==='w')clearPinSession();else savePinSession(lat,lng,pinDoorMode||(journeyPin?'journey':'place'));"));
ok('manual hide / delete / arrival clear session',
  (src.match(/clearPinSessionIf\(p\.lat,p\.lng\)/g)||[]).length>=2&&src.includes("startedOver=false;clearPinSession()"));
ok('renderPlaces applies pending return select',src.includes('applyPendingPinSel(); // 1.333'));
ok('native pin session committed in G',gjava.includes('putString("pin_session"')&&gjava.includes('.commit();'));
ok('bridge pin session save/get/clear',main.includes('savePinSession(String json)')&&main.includes('getPinSession()')&&main.includes('clearPinSession()'));
ok('savePlaces synchronous commit (saved pin un-hide survives kill)',
  /savePlaces\(String json\) \{[\s\S]*?putString\("places", json\)\.commit\(\);/.test(main));
ok('JS session native-first',src.includes('GN.getPinSession')&&src.includes('GN.savePinSession(_ps)')&&src.includes('GN.clearPinSession'));
ok('openMap flies to armed pin outside view',src.includes('getBounds().contains([navTarget.lng,navTarget.lat])'));
ok('initMap centres on armed pin',src.includes('center:(typeof navTarget'));
ok('1.334 fresh task (null bundle) hides even if service never recorded removal',
  main.includes('pinTaskWasOpen = (b != null) && G.pinTaskOpen(this);'));
ok('detached markers rebuild + style/visibility repaint',
  src.includes('el.isConnected')&&src.includes('_placesSig=null;renderMapPlaces()')&&src.includes('pins repaint on return from background'));

function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)return null;
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
 return null}
const FNS=['hideAllPlacePins','focusPlaceAt','readPinSession','savePinSession','clearPinSession',
 'clearPinSessionIf','applyPendingPinSel','restorePendingPinSession','hidePinsOnStartup'];
const bodies=FNS.map(f=>extractFn(src,f));
ok('all session functions present',bodies.every(Boolean),FNS.filter((f,i)=>!bodies[i]).join(','));

/* Fresh page load: storage carries the recorded session, native bridge
   answers whether the task stayed active in Recents. */
function makePage(answer,stored){
  const store={};if(stored)store.pinSession=JSON.stringify(stored);
  let saved=null;
  const sel={value:'',options:[{value:''}]};
  const sb={console,state:{},navTarget:null,navKind:'place',journeyPin:null,
    localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
    $:id=>id==='arrowTarget'?sel:null,
    renderMapPlaces:()=>{},renderArrow:()=>{},renderHomeArrow:()=>{},updateNav:()=>{},
    GN:{savePlaces:s=>{saved=JSON.parse(s)},consumePinTaskWasOpen:()=>answer}};
  vm.createContext(sb);
  if(bodies.every(Boolean))
    vm.runInContext(['let startupPinsHidden=false,pendingPinSession=null,pinSessionRestored=false,pinDoorMode=null;']
      .concat(bodies).join('\n'),sb);
  return{sb,sel,store,saved:()=>saved,run:e=>{try{return vm.runInContext(e,sb)}catch(_){return undefined}}};
}
const places=()=>[{name:'a',lat:1,lng:2,hidden:false},{name:'b',lat:3,lng:4,hidden:true}];

/* A: return mode, task still active — target + select restored, pin alone. */
{
  const p=makePage(true,{lat:3,lng:4,mode:'return',journey:false});p.sb.state={places:places()};
  ok('A return/active: startup keeps pins',p.run('hidePinsOnStartup()')===false);
  ok('A return/active: navTarget restored',!!p.sb.navTarget&&p.sb.navTarget.lat===3&&p.sb.navKind==='place');
  ok('A return/active: no journey pin',p.sb.journeyPin===null);
  ok('A return/active: target pin shown alone',p.sb.state.places[1].hidden===false&&p.sb.state.places[0].hidden===true);
  ok('A return/active: select waits for options',p.sel.value==='');
  p.sel.options=[{value:''},{value:'p0'},{value:'p1'}];
  ok('A return/active: select applied once options exist',p.run('applyPendingPinSel()')===true&&p.sel.value==='p1');
  ok('A return/active: session kept in storage',!!p.store.pinSession);
}
/* B: newly-pinned journey mode, task still active — journey pin restored. */
{
  const p=makePage(true,{lat:1,lng:2,mode:'journey',journey:true});p.sb.state={places:places()};
  p.run('hidePinsOnStartup()');
  ok('B journey/active: journeyPin + navTarget restored',
    !!p.sb.journeyPin&&p.sb.journeyPin.lat===1&&!!p.sb.navTarget&&p.sb.navTarget.lat===1);
  ok('B journey/active: newest pin visible',p.sb.state.places[0].hidden===false);
}
/* C: swiped from Recents — session cleared, pins hidden, nothing armed. */
{
  const p=makePage(false,{lat:3,lng:4,mode:'return',journey:false});p.sb.state={places:places()};
  ok('C return/removed: startup hides',p.run('hidePinsOnStartup()')===true);
  ok('C return/removed: session cleared',!p.store.pinSession&&p.sb.navTarget===null&&p.sb.journeyPin===null);
  ok('C return/removed: pins hidden, places saved',p.sb.state.places.every(q=>q.hidden)&&p.sb.state.places.length===2);
}
/* D: active task, no session — unchanged 1.332 behaviour. */
{
  const p=makePage(true,null);p.sb.state={places:places()};
  ok('D active/no session: nothing hidden or armed',
    p.run('hidePinsOnStartup()')===false&&p.sb.navTarget===null&&p.sb.state.places[0].hidden===false);
}
/* E: session place deleted meanwhile — cleared, never resurrected. */
{
  const p=makePage(true,{lat:9,lng:9,mode:'journey',journey:true});p.sb.state={places:places()};
  p.run('hidePinsOnStartup()');
  ok('E deleted place: session cleared, nothing armed',!p.store.pinSession&&p.sb.navTarget===null&&p.sb.journeyPin===null);
}
/* F: recording + supersede + targeted clear. */
{
  const p=makePage(true,null);p.sb.state={places:places()};
  p.run("savePinSession(3,4,'return')");
  let s=null;try{s=JSON.parse(p.store.pinSession||'null')}catch(_){}
  ok('F save records return mode',!!s&&s.mode==='return'&&s.journey===false&&s.lat===3);
  p.run("savePinSession(1,2,'journey')");
  try{s=JSON.parse(p.store.pinSession||'null')}catch(_){s=null}
  ok('F save supersedes with journey mode',!!s&&s.mode==='journey'&&s.journey===true&&s.lat===1);
  p.run('clearPinSessionIf(3,4)');
  ok('F clearIf non-matching keeps session',!!p.store.pinSession);
  p.run('clearPinSessionIf(1,2)');
  ok('F clearIf matching clears session',!p.store.pinSession);
}
/* G: saved-places mode, task active, session only in native record
   (localStorage lost with the process) — pin + guidance restored. */
{
  const p=makePage(true,null);p.sb.state={places:places()};
  let native=JSON.stringify({lat:3,lng:4,mode:'saved',journey:false});
  p.sb.GN.getPinSession=()=>native;
  p.sb.GN.savePinSession=j=>{native=j};
  p.sb.GN.clearPinSession=()=>{native=''};
  ok('G saved/active native-only: startup keeps pins',p.run('hidePinsOnStartup()')===false);
  ok('G saved/active native-only: navTarget restored',!!p.sb.navTarget&&p.sb.navTarget.lat===3);
  ok('G saved/active native-only: saved pin shown alone',
    p.sb.state.places[1].hidden===false&&p.sb.state.places[0].hidden===true);
  p.run("savePinSession(1,2,'saved')");
  ok('G save writes native record',JSON.parse(native).lat===1&&JSON.parse(native).mode==='saved');
  p.run('clearPinSession()');
  ok('G clear empties native record',native===''&&!p.store.pinSession);
}
/* H: 1.334 — after removal from active apps, EVERY mode hides:
   saved, return and journey sessions alike (answer false). */
for(const mode of ['saved','return','journey']){
  const p=makePage(false,{lat:3,lng:4,mode:mode,journey:mode==='journey'});
  p.sb.state={places:places()};
  let native=JSON.stringify({lat:3,lng:4,mode:mode,journey:mode==='journey'});
  p.sb.GN.getPinSession=()=>native;p.sb.GN.clearPinSession=()=>{native=''};
  p.run('hidePinsOnStartup()');
  ok('H '+mode+'/removed: pin hidden, session cleared, nothing armed',
    p.sb.state.places.every(q=>q.hidden)&&native===''&&!p.store.pinSession&&p.sb.navTarget===null&&p.sb.journeyPin===null);
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
