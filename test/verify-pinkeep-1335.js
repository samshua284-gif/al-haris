'use strict';
/* 1.335 — Hilal: hiding the pin after removal from the active apps
   succeeded in every mode (1.334), but KEEPING the pin and its
   guidance failed when he swiped the app closed to the home screen
   while its task stayed in the active apps. Cause: standard
   launchMode let a home-screen/notification return stack a fresh
   MainActivity (null saved bundle) over the still-active task, and
   1.334 read the null bundle as a Recents removal. Fix: singleTask
   (one instance; return brings the standing activity forward),
   notification intents return into the standing task, and the
   keep/hide decision also recognises the SAME task (not task root,
   or same task id as last run) — while a removed task relaunches
   as a new task (new id, root, null bundle) and still hides. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const read=p=>{try{return fs.readFileSync(dir+'/'+p,'utf8')}catch(e){return ''}};
const man=read('src/AndroidManifest.xml'),build=read('build.sh');
const gjava=read('src/java/com/hilalsameer/guardian/G.java');
const main=read('src/java/com/hilalsameer/guardian/MainActivity.java');
const watch=read('src/java/com/hilalsameer/guardian/WatchService.java');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.335',src.includes("const APP_VERSION='1.335';"));
ok('manifest 1.335 vc336',man.includes('versionName="1.335"')&&man.includes('versionCode="336"'));
ok('build.sh guardian-1.335.apk',build.includes('guardian-1.335.apk')&&!build.includes('guardian-1.334.apk'));
ok('singleTask: home-screen return cannot stack a fresh instance',
  man.includes('android:launchMode="singleTask"'));
ok('notification intents return into standing task (both)',
  (watch.match(/FLAG_ACTIVITY_CLEAR_TOP/g)||[]).length>=2
  &&(watch.match(/FLAG_ACTIVITY_SINGLE_TOP/g)||[]).length>=2
  &&(watch.match(/FLAG_ACTIVITY_NEW_TASK/g)||[]).length>=2);
ok('task id recorded natively with commit',
  gjava.includes('putInt("pin_task_id"')&&gjava.includes('getInt("pin_task_id", -1)'));
ok('keep decision: record AND (bundle OR same task)',
  main.includes('pinTaskWasOpen = G.pinTaskOpen(this)')
  &&main.includes('(b != null || !isTaskRoot() || (pinPrevTid > 0 && pinTid == pinPrevTid))')
  &&main.includes('G.setPinTaskId(this, pinTid);'));
ok('onTaskRemoved still closes the record',
  watch.includes('G.setPinTaskOpen(this, false);'));

/* Decision matrix, mirroring the Java formula exactly:
   keep = recordOpen && (bundle || !isRoot || (prevTid>0 && tid===prevTid)) */
function keep(o){return o.record&&(o.bundle||!o.root||(o.prevTid>0&&o.tid===o.prevTid))}
const cases=[
 ['home-screen swipe-close, task active, fresh instance over it (Hilal case)',
   {record:true,bundle:false,root:false,tid:7,prevTid:7},true],
 ['background process kill, bundle discarded, task still in Recents (same id)',
   {record:true,bundle:false,root:true,tid:7,prevTid:7},true],
 ['activity recreation with saved bundle',
   {record:true,bundle:true,root:true,tid:7,prevTid:7},true],
 ['removed from active apps, service stopped (1.334 case: new task)',
   {record:true,bundle:false,root:true,tid:9,prevTid:7},false],
 ['removed from active apps, service saw it (record closed)',
   {record:false,bundle:false,root:true,tid:9,prevTid:7},false],
 ['record closed wins even if task id reused',
   {record:false,bundle:false,root:true,tid:7,prevTid:7},false],
 ['first open after update, no recorded task id',
   {record:true,bundle:false,root:true,tid:7,prevTid:-1},false],
];
cases.forEach(([n,o,want])=>ok('matrix: '+n,keep(o)===want,'got '+keep(o)));
/* Control formula (1.334): record && bundle — fails Hilal's case. */
function keep1334(o){return o.record&&o.bundle}
ok('matrix control: 1.334 formula fails the home-screen case',
  keep1334(cases[0][1])===false&&keep1334(cases[1][1])===false
  &&keep1334(cases[3][1])===false);

/* Session restore/hide in every mode, real app.js functions. */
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
  ok('keep '+mode+': pin alone visible, guidance armed',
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
