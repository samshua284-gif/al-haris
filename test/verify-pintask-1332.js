'use strict';
/* 1.332 — Hilal's order: after closing the app to the background
   while it remains active in Recents, the pin on the map disappears;
   make it disappear only after closing the app from the active apps
   (Recents). 1.278 hid saved pins on every fresh page load, so an
   activity recreation / page reload while the task stayed active
   hid the pin too. Now native code records the task open in
   MainActivity.onCreate and closes that record only in
   WatchService.onTaskRemoved; the page consumes the captured answer
   once per activity. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
const read=p=>{try{return fs.readFileSync(dir+'/'+p,'utf8')}catch(e){return ''}};
const man=read('src/AndroidManifest.xml');
const build=read('build.sh');
const gjava=read('src/java/com/hilalsameer/guardian/G.java');
const main=read('src/java/com/hilalsameer/guardian/MainActivity.java');
const watch=read('src/java/com/hilalsameer/guardian/WatchService.java');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.332',src.includes("const APP_VERSION='1.332';"));
ok('manifest 1.332 vc333',man.includes('versionName="1.332"')&&man.includes('versionCode="333"'));
ok('build.sh guardian-1.332.apk',build.includes('guardian-1.332.apk')&&!build.includes('guardian-1.331.apk'));
ok('refresh wires task-aware startup hide',
  src.includes('hidePinsOnStartup(); // 1.332: hide only after the task was removed from Recents'));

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

/* Drive the real hideAllPlacePins + hidePinsOnStartup with a bridge
   whose answer is the native task record captured at activity
   creation: true = task stayed active, false = removed from Recents. */
function makePage(answer){
  let saved=null,repaints=0,consumes=0;
  const sb={console,state:{},GN:null,renderMapPlaces:()=>{repaints++}};
  if(answer!==null)sb.GN={savePlaces:s=>{saved=JSON.parse(s)},
    consumePinTaskWasOpen:()=>{consumes++;return answer}};
  else sb.GN={savePlaces:s=>{saved=JSON.parse(s)}};
  vm.createContext(sb);
  vm.runInContext(['let startupPinsHidden=false;',
    extractFn(src,'hideAllPlacePins'),extractFn(src,'hidePinsOnStartup')].join('\n'),sb);
  return{sb,saved:()=>saved,repaints:()=>repaints,consumes:()=>consumes,
    run:e=>vm.runInContext(e,sb)};
}
const places=()=>[{name:'a',lat:1,lng:2},{name:'b',lat:3,lng:4,hidden:true}];

/* A: background / Recents return / recreation — task was open. */
{
  const p=makePage(true);p.sb.state={places:places()};
  ok('A active task: startup does not hide',p.run('hidePinsOnStartup()')===false);
  ok('A active task: visible pin stays visible',p.sb.state.places[0].hidden!==true);
  ok('A active task: nothing persisted',p.saved()===null&&p.repaints()===0);
  ok('A active task: answer consumed once',p.consumes()===1);
  ok('A later refresh does not re-decide',p.run('hidePinsOnStartup()')===false&&p.consumes()===1);
  ok('A places stay saved',p.sb.state.places.length===2);
}
/* B: swiped away from Recents — next open hides, once. */
{
  const p=makePage(false);p.sb.state={places:places()};
  ok('B after Recents removal: startup hides',p.run('hidePinsOnStartup()')===true);
  ok('B after Recents removal: pin hidden + persisted',
    p.sb.state.places[0].hidden===true&&!!p.saved()&&p.saved()[0].hidden===true);
  ok('B places stay saved, none deleted',p.sb.state.places.length===2&&p.saved().length===2);
  p.sb.state.places[0].hidden=false; // he heads back to it (focusPlaceAt)
  ok('B later refresh does not re-hide headed pin',
    p.run('hidePinsOnStartup()')===false&&p.sb.state.places[0].hidden===false);
}
/* C: places not loaded yet — the one answer must not be spent. */
{
  const p=makePage(false);p.sb.state={};
  ok('C no places yet: no-op, answer unspent',
    p.run('hidePinsOnStartup()')===false&&p.consumes()===0&&p.run('startupPinsHidden')===false);
  p.sb.state={places:places()};
  ok('C places arrive: recorded removal still hides',
    p.run('hidePinsOnStartup()')===true&&p.sb.state.places[0].hidden===true&&p.consumes()===1);
}
/* D: no native bridge (plain browser) — old fresh-open hiding. */
{
  const p=makePage(null);p.sb.state={places:places()};
  ok('D no bridge: fresh open hides as before',
    p.run('hidePinsOnStartup()')===true&&p.sb.state.places[0].hidden===true);
}

/* Native record: default open (no recorded removal), commit both ways. */
ok('G pinTaskOpen defaults true (no recorded removal)',
  gjava.includes('getBoolean("pin_task_open", true)'));
ok('G setPinTaskOpen commits synchronously',
  /setPinTaskOpen\(Context c, boolean open\) \{\s*p\(c\)\.edit\(\)\.putBoolean\("pin_task_open", open\)\.commit\(\);/.test(gjava));
/* MainActivity captures before marking open, before the page loads. */
{
  const cap=main.indexOf('pinTaskWasOpen = G.pinTaskOpen(this);');
  const mark=main.indexOf('G.setPinTaskOpen(this, true);');
  const load=main.indexOf('web.loadUrl("https://app.local/index.html");');
  ok('MainActivity captures task state before marking open',cap>=0&&mark>cap);
  ok('MainActivity marks task open before page load',mark>=0&&load>mark);
  ok('bridge consume: once per activity, reload counts open',
    main.includes('boolean wasOpen = pinTaskStateConsumed || pinTaskWasOpen;')&&
    main.includes('pinTaskStateConsumed = true;'));
}
/* WatchService.onTaskRemoved is the only writer of false. */
{
  const task=watch.indexOf('public void onTaskRemoved(Intent rootIntent)');
  const close=watch.indexOf('G.setPinTaskOpen(this, false);');
  const stop=watch.indexOf('stopSelf();',task);
  ok('onTaskRemoved closes pin task',task>=0&&close>task);
  ok('pin task closed before any stopSelf',close>=0&&(stop<0||close<stop));
  const writers=(gjava+main+watch).match(/setPinTaskOpen\([^)]*false\)/g)||[];
  ok('only onTaskRemoved writes pin task closed',writers.length===1,writers.join(' | '));
  ok('backgrounding does not close pin task (onPause clean)',
    !/onPause\(\) \{[^}]*setPinTaskOpen/.test(main));
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
