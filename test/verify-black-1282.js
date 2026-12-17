'use strict';
/* 1.282 — Hilal: black screen unchanged at open, and the home scene
   picture showed in the map's place for a second. Causes: stock
   Material theme window background is black (Android 12+ splash) and
   onCreate reverted to it; 1.280's scene veil + scene mapView bg.
   Cure: GuardianTheme navy window/splash, no revert, navy window +
   WebView, veil deleted, mapView plain navy, app.js deferred. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8'),html=fs.readFileSync(dir+'/index.html','utf8'),
css=fs.readFileSync(dir+'/style.css','utf8'),man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8'),
java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8'),
styles=fs.readFileSync(dir+'/src/res/values/styles.xml','utf8');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
ok('manifest uses GuardianTheme',man.includes('android:theme="@style/GuardianTheme"'));
ok('no stock theme in manifest',!man.includes('@android:style/Theme.Material.NoActionBar"'));
ok('theme parent Material NoActionBar',styles.includes('parent="@android:style/Theme.Material.NoActionBar"'));
ok('windowBackground navy',styles.includes('android:windowBackground">#0A1428'));
ok('splash background navy',styles.includes('android:windowSplashScreenBackground">#0A1428'));
ok('no setTheme revert in onCreate',!/setTheme\(android\.R\.style\.Theme_Material/.test(java));
ok('window painted navy',java.includes('ColorDrawable(0xFF0A1428)'));
ok('webview navy not near-black',java.includes('web.setBackgroundColor(0xFF0A1428)')&&!java.includes('0xFF04060D'));
ok('inline page bg navy before css',html.indexOf('background:#0a1428')>-1&&html.indexOf('background:#0a1428')<html.indexOf('style.css'));
ok('app.js deferred (home paints first)',html.includes('<script src="app.js" defer></script>'));
ok('no veil element',!html.includes('mapVeil'));
ok('no veil code',!/mapVeil|MapVeil/.test(src));
ok('no veil css',!css.includes('#mapVeil'));
ok('mapView plain navy, no scene',/#mapView\{[^}]*background:#0d1420;/.test(css)&&!/#mapView\{[^}]*scene/.test(css));
ok('scene still on home',html.includes('id="sceneBg"'));
ok('elements before scripts',html.indexOf('id="mapView"')<html.indexOf('<script'));
ok('version 1.282',src.includes("APP_VERSION='1.282'")&&man.includes('versionName="1.282"')&&man.includes('versionCode="283"'));
console.log(pass+'/'+(pass+fail));process.exit(fail?1:0);
