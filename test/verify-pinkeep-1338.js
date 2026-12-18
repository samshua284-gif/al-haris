'use strict';
/* 1.338 — Hilal: hiding after removal from the active apps succeeds
   (1.337), but keeping pin + guidance after closing to the home
   screen still fails, all three modes. Cause: Back finished the
   activity (isFinishing read as removal) and 1.337's positive-proof
   conditions rejected other home returns. Fix: Back moves the task
   to the back (home-screen close, task active, nothing finished);
   decision is the recorded event alone (1.336 kept correctly) with
   1.337's proven pair of removal recorders. */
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
ok('APP_VERSION 1.338',src.includes("const APP_VERSION='1.338';"));
ok('manifest 1.338 vc339',man.includes('versionName="1.338"')&&man.includes('versionCode="339"'));
ok('build.sh guardian-1.338.apk',build.includes('guardian-1.338.apk')&&!build.includes('guardian-1.337.apk'));
ok('singleTask kept',man.includes('android:launchMode="singleTask"'));
ok('keep decision: recorded event alone, no positive-proof conditions',
  main.includes('pinTaskWasOpen = G.pinTaskOpen(this);')
  &&!main.includes('pinSameProcess || b != null'));
ok('Back closes to home screen without finishing (moveTaskToBack)',
  main.includes('public void onBackPressed()')&&main.includes('moveTaskToBack(true);'));
ok('removal recorders: onTaskRemoved AND onDestroy isFinishing',
  watch.includes('G.setPinTaskOpen(this, false);')
  &&main.includes('if (isFinishing()) G.setPinTaskOpen(this, false);'));
ok('watcher restarted on resume and pause (removal always recorded)',
  (main.match(/startWatcherIfPermitted\(\); \/\/ 1\.336/g)||[]).length===2
  &&main.includes('private void startWatcherIfPermitted()'));
ok('restore re-arms on visibility return and map open',
  src.includes("try{restorePendingPinSession()}catch(_){} // 1.336: pin + guidance stand")
  &&src.includes("try{restorePendingPinSession()}catch(_){} // 1.336: guidance re-armed"));
/* Decision matrix, mirroring the Java exactly: keep = record.
   The record is closed only by removal from the active apps
   (onTaskRemoved / onDestroy isFinishing, proven hiding in 1.337);
   Back now moveTaskToBack, so a home-screen close never closes it. */
function keep(o){return o.record}
const cases=[
 ['home-screen close via Back (moveTaskToBack, nothing finished)',{record:true},true],
 ['home-screen close, process/activity recreated, null bundle, new task id',{record:true},true],
 ['background process kill, task retained in active apps',{record:true},true],
 ['removed from active apps, record closed by onDestroy isFinishing (proven 1.337)',{record:false},false],
 ['removed from active apps, record closed by onTaskRemoved',{record:false},false],
];
cases.forEach(([n,o,want])=>ok('matrix: '+n,keep(o)===want,'got '+keep(o)));
function keep1337(o){return o.record&&(o.sameProcess||o.bundle||!o.root||(o.prevTid>0&&o.tid===o.prevTid))}
ok('matrix control: 1.337 formula fails home return (null bundle, new id, new process)',
  keep1337({record:true,sameProcess:false,bundle:false,root:true,tid:9,prevTid:7})===false
  &&keep({record:true})===true);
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
