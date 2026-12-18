'use strict';
/* 1.339 — Hilal: «تعبت والله عدنا الى العملية العكسية» then his own
   diagnosis «ربما السبب في إخفاء الدبوس يدويًا من زر الإخفاء».
   Keeping pin + guidance after closing to the home screen failed in
   all three modes while hiding after removal from the active apps
   succeeded. Two leaks: (a) predictive back finishes the root
   activity without calling onBackPressed (targetSdk 34), so the
   1.338 moveTaskToBack never ran and isFinishing read the home
   close as a removal; (b) the map popup's manual «إخفاء من
   الخريطة» button cleared the armed pin session, so no return
   could restore pin + guidance. Fix: register the platform
   OnBackInvokedCallback (moveTaskToBack, never finish) and manual
   hide no longer clears the session. Removal recorders untouched. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const read=p=>{try{return fs.readFileSync(dir+'/'+p,'utf8')}catch(e){return ''}};
const man=read('src/AndroidManifest.xml'),build=read('build.sh');
const main=read('src/java/com/hilalsameer/guardian/MainActivity.java');
const watch=read('src/java/com/hilalsameer/guardian/WatchService.java');
const bakMain=read('MainActivity.java.pre1339.bak'),bakApp=read('app.js.pre1339.bak');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.339',src.includes("const APP_VERSION='1.339';"));
ok('manifest 1.339 vc340',man.includes('versionName="1.339"')&&man.includes('versionCode="340"'));
ok('build.sh guardian-1.339.apk',build.includes('guardian-1.339.apk')&&!build.includes('guardian-1.338.apk'));
ok('singleTask kept',man.includes('android:launchMode="singleTask"'));
ok('predictive-back callback registered, moves task to back, never finishes',
  main.includes('registerOnBackInvokedCallback')
  &&main.includes('PRIORITY_DEFAULT')
  &&main.includes('() -> moveTaskToBack(true)')
  &&main.includes('registerBackCallback(); // 1.339'));
ok('legacy onBackPressed still moveTaskToBack',
  main.includes('public void onBackPressed()')&&main.includes('moveTaskToBack(true);'));
ok('control: 1.338 had no predictive-back callback (Back finished the activity)',
  bakMain.length>0&&!bakMain.includes('registerOnBackInvokedCallback'));
const hideSeg=(()=>{const i=src.indexOf("del.textContent=L('إخفاء من الخريطة'");return i<0?'':src.slice(i,i+2600)})();
ok('manual hide button no longer clears the pin session',
  hideSeg.length>0&&!hideSeg.includes('clearPinSession'));
const bakHideSeg=(()=>{const i=bakApp.indexOf("del.textContent=L('إخفاء من الخريطة'");return i<0?'':bakApp.slice(i,i+1600)})();
ok('control: 1.338 manual hide cleared the session (Hilal diagnosis)',
  bakHideSeg.includes('clearPinSessionIf(p.lat,p.lng)'));
ok('removal recorders untouched: onTaskRemoved AND onDestroy isFinishing',
  watch.includes('G.setPinTaskOpen(this, false);')
  &&main.includes('if (isFinishing()) G.setPinTaskOpen(this, false);'));
ok('keep decision: recorded event alone',
  main.includes('pinTaskWasOpen = G.pinTaskOpen(this);'));
/* Session restore/hide in every mode, real app.js functions,
   including Hilal's manual-hide case: place hidden=true by the
   button, session still standing, home-screen return (answer
   true) must bring pin + guidance back; active-apps removal
   (answer false) hides both and clears the session. */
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
function makePage(answer,stored){
  const store={};if(stored)store.pinSession=JSON.stringify(stored);
  let saved=null;
  const sel={value:'',options:[{value:''},{value:'p0'},{value:'p1'}]};
  const sb={console,state:{},navTarget:null,navKind:'place',journeyPin:null,
    localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
    $:id=>id==='arrowTarget'?sel:null,
    renderMapPlaces:()=>{},renderArrow:()=>{},renderHomeArrow:()=>{},updateNav:()=>{},
    GN:{savePlaces:s=>{saved=JSON.parse(s)},consumePinTaskWasOpen:()=>answer}};
  vm.createContext(sb);
  if(bodies.every(Boolean))
    vm.runInContext(['let startupPinsHidden=false,pendingPinSession=null,pinSessionRestored=false,pinDoorMode=null;']
      .concat(bodies).join('\n'),sb);
  return{sb,sel,store,run:e=>{try{return vm.runInContext(e,sb)}catch(_){return undefined}}};
}
const places=()=>[{name:'a',lat:1,lng:2,hidden:false},{name:'b',lat:3,lng:4,hidden:true}];
for(const mode of ['saved','return','journey']){
  /* target place hidden=true: manually hidden by the button, or
     hidden by focusPlaceAt for another pin — session standing. */
  const p=makePage(true,{lat:3,lng:4,mode:mode,journey:mode==='journey'});
  p.sb.state={places:places()};
  p.run('hidePinsOnStartup()');
  ok('keep '+mode+' after home close (incl. manual hide): pin alone visible, guidance armed',
    p.sb.state.places[1].hidden===false&&p.sb.state.places[0].hidden===true
    &&!!p.sb.navTarget&&p.sb.navTarget.lat===3
    &&(mode!=='journey'||(!!p.sb.journeyPin&&p.sb.journeyPin.lat===3))
    &&!!p.store.pinSession);
  const q=makePage(false,{lat:3,lng:4,mode:mode,journey:mode==='journey'});
  q.sb.state={places:places()};
  q.run('hidePinsOnStartup()');
  ok('hide '+mode+' after active-apps removal: hidden, session cleared',
    q.sb.state.places.every(x=>x.hidden)&&!q.store.pinSession
    &&q.sb.navTarget===null&&q.sb.journeyPin===null);
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
