'use strict';
/* 1.337 — Hilal's video: Close-all from the active apps, reopen, and
   the pin + guidance still stood (reversed). 1.336's event-alone rule
   could keep (home-screen close) but never hide, because
   WatchService.onTaskRemoved did not record that removal on his phone.
   Fix, all three modes (saved / return / newly pinned): removal closes
   the record through BOTH onTaskRemoved and MainActivity.onDestroy
   isFinishing; a fresh creation keeps the pin only on positive proof
   the task stayed active (same process, saved bundle, not task root,
   or same recorded task id). Home-screen close gives that proof;
   removal from the active apps gives none. */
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
ok('APP_VERSION 1.337',src.includes("const APP_VERSION='1.337';"));
ok('manifest 1.337 vc338',man.includes('versionName="1.337"')&&man.includes('versionCode="338"'));
ok('build.sh guardian-1.337.apk',build.includes('guardian-1.337.apk')&&!build.includes('guardian-1.336.apk'));
ok('singleTask kept',man.includes('android:launchMode="singleTask"'));
ok('keep decision: record AND positive proof task stayed active',
  main.includes('pinTaskWasOpen = G.pinTaskOpen(this)')
  &&main.includes('(pinSameProcess || b != null || !isTaskRoot()')
  &&main.includes('(pinPrevTid > 0 && pinTid == pinPrevTid))')
  &&main.includes('private static boolean pinProcessSeen = false;'));
ok('removal recorders: onTaskRemoved AND onDestroy isFinishing',
  watch.includes('G.setPinTaskOpen(this, false);')
  &&main.includes('if (isFinishing()) G.setPinTaskOpen(this, false);'));
ok('watcher restarted on resume and pause (removal always recorded)',
  (main.match(/startWatcherIfPermitted\(\); \/\/ 1\.336/g)||[]).length===2
  &&main.includes('private void startWatcherIfPermitted()'));
ok('restore re-arms on visibility return and map open',
  src.includes("try{restorePendingPinSession()}catch(_){} // 1.336: pin + guidance stand")
  &&src.includes("try{restorePendingPinSession()}catch(_){} // 1.336: guidance re-armed"));
/* Decision matrix, mirroring the Java exactly:
   keep = record && (sameProcess || bundle || !root || sameTid) */
function keep(o){return o.record&&(o.sameProcess||o.bundle||!o.root||(o.prevTid>0&&o.tid===o.prevTid))}
const cases=[
 ['home-screen close, task active, same process recreation',{record:true,sameProcess:true,bundle:false,root:true,tid:9,prevTid:7},true],
 ['home-screen close, background process kill, task retained (bundle+same id)',{record:true,sameProcess:false,bundle:true,root:true,tid:7,prevTid:7},true],
 ['activity recreation, same process',{record:true,sameProcess:true,bundle:true,root:true,tid:7,prevTid:7},true],
 ['Close-all from active apps, record closed by onDestroy/onTaskRemoved (Hilal video)',{record:false,sameProcess:true,bundle:false,root:true,tid:9,prevTid:7},false],
 ['Close-all, both recorders missed, process killed (new task, null bundle)',{record:true,sameProcess:false,bundle:false,root:true,tid:9,prevTid:7},false],
 ['removed from active apps, service saw it',{record:false,sameProcess:false,bundle:false,root:true,tid:9,prevTid:7},false],
];
cases.forEach(([n,o,want])=>ok('matrix: '+n,keep(o)===want,'got '+keep(o)));
function keep1336(o){return o.record}
ok('matrix control: 1.336 event-alone fails Hilal video Close-all',
  keep1336({record:true})===true);
function keep1335(o){return o.record&&(o.bundle||!o.root||(o.prevTid>0&&o.tid===o.prevTid))}
ok('matrix control: 1.335 formula fails same-process home-screen return',
  keep1335({record:true,bundle:false,root:true,tid:9,prevTid:7})===false
  &&keep({record:true,sameProcess:true,bundle:false,root:true,tid:9,prevTid:7})===true);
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
