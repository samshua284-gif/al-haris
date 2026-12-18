'use strict';
/* 1.341 — Hilal stopped the pin keep/hide matter («ايقاف هذا الأمر
   لا طائل منه») and ordered the project cleaned of the codes that
   affect its operation and saved. The whole 1.332-1.340 pin-session/
   task-record machinery is removed: app.js, MainActivity, G,
   WatchService and the manifest return byte-for-byte to their
   pre-1.332 (1.331) state except the version stamp, so behaviour is
   exactly 1.331 — saved pins hide once on a fresh open (1.278),
   heading back to a place shows it, Back behaves as before, no
   singleTask, no watcher restarts, no session restore. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const read=p=>fs.readFileSync(dir+'/'+p,'utf8');
const src=read('app.js'),man=read('src/AndroidManifest.xml');
const main=read('src/java/com/hilalsameer/guardian/MainActivity.java');
const g=read('src/java/com/hilalsameer/guardian/G.java');
const watch=read('src/java/com/hilalsameer/guardian/WatchService.java');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.341',src.includes("const APP_VERSION='1.341';"));
ok('manifest 1.341 vc342',man.includes('versionName="1.341"')&&man.includes('versionCode="342"'));
const saga=/pinSession|pinTask|pinDoor|pendingPin|consumePin|moveTaskToBack|OnBackInvoked|singleTask|startWatcherIfPermitted/;
ok('no pin-session code in app.js',!saga.test(src));
ok('no pin-session code in MainActivity',!saga.test(main));
ok('no pin-session code in G',!saga.test(g));
ok('no pin-session code in WatchService',!saga.test(watch));
ok('no singleTask in manifest',!saga.test(man));
ok('1.326 keep-data option intact',man.includes('android:hasFragileUserData="true"'));
ok('1.311 phoneHeading rule intact',src.includes('function phoneHeading(){return azNative!=null?azNative:heading}'));
ok('1.331 map hold only while green',src.includes("if(dd<=2.5&&(typeof ptrGreen==='undefined'||ptrGreen))"));
ok('refresh wires 1.278 startup hide',/hidePinsOnStartup\(\); \/\/ 1\.278/.test(src));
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
let saved=null,repaints=0;
const sb={console,state:{},GN:{savePlaces:s=>{saved=JSON.parse(s)}},
  renderMapPlaces:()=>{repaints++}};
vm.createContext(sb);
vm.runInContext(['let startupPinsHidden=false;',
  extractFn(src,'hideAllPlacePins'),extractFn(src,'hidePinsOnStartup')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
sb.state={places:[{name:'a',lat:1,lng:2},{name:'b',lat:3,lng:4,hidden:true}]};
ok('fresh open hides visible pin once',run('hidePinsOnStartup()')===true&&sb.state.places[0].hidden===true);
ok('hidden state persisted, places kept',!!saved&&saved[0].hidden===true&&sb.state.places.length===2);
sb.state.places[0].hidden=false;
ok('later refresh does not re-hide headed pin',run('hidePinsOnStartup()')===false&&sb.state.places[0].hidden===false);
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
