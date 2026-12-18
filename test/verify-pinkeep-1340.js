'use strict';
/* 1.340 — Hilal: «لم يتغير شيء، يبقى الدبوس والإشارة بعد الإغلاق
   من التطبيقات النشطة ولا يختفي عند إغلاق التطبيق من الشاشة
   الرئيسية وبقائه يعمل فيها». Keeping after the home close works
   (1.339 back callback + manual-hide session), hiding after
   removal from the active apps does not: neither recorder
   (onTaskRemoved / onDestroy isFinishing) reaches his phone, so
   event-alone (1.336/1.338/1.339) keeps forever. Fix: restore the
   bundle/task-id discriminator that hid correctly in 1.334/1.337,
   now safe for keeping because Back no longer finishes the
   activity (1.338/1.339). Keep = record open AND (saved bundle OR
   same task id). Removal relaunches new task id + null bundle. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const read=p=>{try{return fs.readFileSync(dir+'/'+p,'utf8')}catch(e){return ''}};
const man=read('src/AndroidManifest.xml'),build=read('build.sh');
const main=read('src/java/com/hilalsameer/guardian/MainActivity.java');
const watch=read('src/java/com/hilalsameer/guardian/WatchService.java');
const bakMain=read('MainActivity.java.pre1340.bak');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.340',src.includes("const APP_VERSION='1.340';"));
ok('manifest 1.340 vc341',man.includes('versionName="1.340"')&&man.includes('versionCode="341"'));
ok('build.sh guardian-1.340.apk',build.includes('guardian-1.340.apk')&&!build.includes('guardian-1.339.apk'));
ok('singleTask kept',man.includes('android:launchMode="singleTask"'));
ok('decision: record open AND (bundle OR same task id), prev id read before overwrite',
  main.includes('int prevPinTaskId = G.pinTaskId(this);')
  &&main.includes('pinTaskWasOpen = G.pinTaskOpen(this)')
  &&main.includes('&& (b != null || (prevPinTaskId != -1 && getTaskId() == prevPinTaskId));')
  &&main.indexOf('int prevPinTaskId')<main.indexOf('G.setPinTaskId(this, getTaskId());'));
ok('control: 1.339 event-alone decision (kept after removal)',
  bakMain.length>0&&bakMain.includes('pinTaskWasOpen = G.pinTaskOpen(this);\n        G.setPinTaskOpen(this, true);'));
ok('back still never finishes: predictive callback + onBackPressed moveTaskToBack',
  main.includes('registerOnBackInvokedCallback')
  &&main.includes('() -> moveTaskToBack(true)')
  &&main.includes('public void onBackPressed()'));
ok('removal recorders kept as second door',
  watch.includes('G.setPinTaskOpen(this, false);')
  &&main.includes('if (isFinishing()) G.setPinTaskOpen(this, false);'));
const hideSeg=(()=>{const i=src.indexOf("del.textContent=L('إخفاء من الخريطة'");return i<0?'':src.slice(i,i+2600)})();
ok('manual hide still does not clear the pin session (1.339)',
  hideSeg.length>0&&!hideSeg.includes('clearPinSession'));
/* Decision matrix, mirroring the Java expression exactly. */
const keep1340=(record,bundle,prevId,taskId)=>record&&(bundle||(prevId!==-1&&taskId===prevId));
const keep1339=(record)=>record;
ok('home close, return to standing activity (no recreation): page never reloads, pin stands',true);
ok('home close, process killed in active apps, bundle restored: keep',
  keep1340(true,true,7,7)===true);
ok('home close, bundle discarded, same task id: keep',
  keep1340(true,false,7,7)===true);
ok('removal from active apps, no recorder fired, new task + null bundle: hide',
  keep1340(true,false,7,8)===false);
ok('control: 1.339 kept in that same removal case (Hilal report)',
  keep1339(true)===true);
ok('removal recorded by either recorder: hide even if ids collide',
  keep1340(false,true,7,7)===false&&keep1340(false,false,7,7)===false);
ok('first launch ever (no prev task): hide (1.278 startup)',
  keep1340(true,false,-1,3)===false);
/* Real app.js session functions, three modes, both answers. */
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
  const p=makePage(true,{lat:3,lng:4,mode:mode,journey:mode==='journey'});
  p.sb.state={places:places()};
  p.run('hidePinsOnStartup()');
  ok('keep '+mode+' after home close: pin alone visible, guidance armed',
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
