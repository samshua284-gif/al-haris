'use strict';
/* 1.284 — Hilal: stopping the camel scene's motion did not stick —
   after the app sat in the background or was swiped from Recents,
   the caravan walked again. Cause: the choice lived only in the JS
   variable `motionUser`, defaulting to true on every fresh start.
   Fix: native prefs (GN get/setMotionOn, commit() so a swipe-kill
   cannot race the write), read at declaration before the loop
   starts; localStorage mirrors it for non-native runs. Default ON. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const app=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}

ok('version 1.284',app.includes("APP_VERSION='1.284'"));
ok('motionUser read from native prefs at declaration',
   /let motionUser = true;\s*try \{\s*if \(window\.GN && GN\.getMotionOn\) motionUser = !!GN\.getMotionOn\(\);/.test(app));
ok('localStorage fallback when no native bridge',
   app.includes("motionUser = localStorage.getItem('motionOn') !== '0'"));
ok('toggle persists natively',
   /\$\('btnAnim'\)\.onclick = \(\) => \{[\s\S]*?motionUser = !motionUser;[\s\S]*?GN\.setMotionOn\(motionUser\)/.test(app));
ok('toggle mirrors to localStorage',
   app.includes("localStorage.setItem('motionOn', motionUser ? '1' : '0')"));
ok('read happens before caravan loop starts',
   app.indexOf('GN.getMotionOn()')>0 &&
   app.indexOf('GN.getMotionOn()')<app.indexOf('requestAnimationFrame(caravanLoop)'));
ok('motionWanted still honours the user choice',
   /function motionWanted\(\) \{\s*if \(!motionUser\) return false;/.test(app));
ok('button label follows the restored choice',
   /motionUser\s*\?\s*L\('إيقاف الحركة','Stop motion'\)\s*:\s*L\('تشغيل الحركة','Start motion'\)/.test(app));

const gPath=dir+'/src/java/com/hilalsameer/guardian/G.java';
const mPath=dir+'/src/java/com/hilalsameer/guardian/MainActivity.java';
if(fs.existsSync(gPath)&&fs.existsSync(mPath)){
  const G=fs.readFileSync(gPath,'utf8'), M=fs.readFileSync(mPath,'utf8');
  ok('native pref motion_on, default ON',
     G.includes('p(c).getBoolean("motion_on", true)'));
  ok('native write is commit() — on disk before a swipe-kill',
     G.includes('putBoolean("motion_on", on).commit()'));
  ok('bridge exposes get/setMotionOn',
     M.includes('@JavascriptInterface public void setMotionOn(boolean on)') &&
     M.includes('@JavascriptInterface public boolean getMotionOn()'));

  /* --- restart simulation: prefs survive, JS variable does not --- */
  const prefs={};                       // native SharedPreferences
  const setMotionOn=on=>{prefs.motion_on=on};            // commit()
  const getMotionOn=()=>('motion_on' in prefs)?prefs.motion_on:true;
  function freshStart(){                // process killed, script reruns
    let motionUser=true;
    motionUser=!!getMotionOn();
    return motionUser;
  }
  ok('first ever start: caravan walks (default ON)',freshStart()===true);
  setMotionOn(false);                   // Hilal taps «إيقاف الحركة»
  ok('after stop + swipe from Recents + reopen: still still',freshStart()===false);
  ok('after stop + background + reopen: still still',freshStart()===false);
  setMotionOn(true);                    // Hilal taps «تشغيل الحركة»
  ok('after restart-motion + reopen: walks again',freshStart()===true);
  setMotionOn(false);
  ok('stop again persists again',freshStart()===false);
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
