// 1.288: faster home-page opening (Hilal's choice). Defer what the
// first moment does not need: pack scans (listPacks tree walk +
// packInfo ~8.6k tile stat checks) move to just after first paint,
// maplibre-gl.css (65 KB, map page only) stops blocking first paint,
// and the duplicate boot refresh in Arabic is dropped. No centre
// icon, no black (1.287 splash kept).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL', name); } }

const appjs = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const manifest = fs.readFileSync(path.join(root, 'src/AndroidManifest.xml'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'src/res/values/styles.xml'), 'utf8');
const main = fs.readFileSync(path.join(root, 'src/java/com/hilalsameer/guardian/MainActivity.java'), 'utf8');

// Map CSS off the critical path, still loaded for the map page
ok(index.includes('<link rel="stylesheet" href="maplibre-gl.css" media="print" onload="this.media=\'all\'">'), 'maplibre css async');
ok(!/<link rel="stylesheet" href="maplibre-gl\.css">/.test(index), 'maplibre css not render-blocking');
ok(index.includes('<link rel="stylesheet" href="style.css">'), 'home css still blocking (needed)');
ok(index.includes('<link rel="preload" as="script" href="app.js">'), 'app.js preload');
ok(index.includes('fetchpriority="high"'), 'scene image prioritised');
// Elements before script tags (standing lesson)
ok(index.indexOf('id="page-home"') < index.indexOf('<script'), 'elements before scripts');
ok(index.includes('<script src="app.js" defer></script>'), 'app.js deferred');

// Boot pack work deferred, later switches immediate
ok(appjs.includes('function deferPackWork()'), 'deferPackWork exists');
ok(appjs.includes('if(boot)deferPackWork();else try{renderPacks()}catch(e){}'), 'boot defers renderPacks');
ok(appjs.includes('if(!boot)try{fillPackCenters();refreshPackEst()}catch(e){}'), 'boot defers pack estimate');
ok(appjs.includes("if(!_booting&&typeof renderPacks==='function')"), 'relocalize skips renderPacks at boot');
ok(appjs.includes('if(!_booted)deferPackWork();else refreshPackEst();'), 'restored download defers estimate at boot');
ok(appjs.includes('if(_packWorkQueued)return;'), 'deferred pack work queued once');

// Duplicate boot refresh dropped in Arabic only; English still repaints
ok(appjs.includes("if(boot&&l==='ar')"), 'arabic boot skips duplicate refresh');
ok(appjs.includes('else try{refresh()}catch(e){}'), 'english boot / later switches refresh');
ok(appjs.includes('setupFilled=true}'), 'setup fill not repeated after skip');

// Functional: deferPackWork runs nothing synchronously, runs once after frames
(function () {
  const src = appjs.match(/let _booted=false[\s\S]*?\n}\nfunction setLang/)[0].replace(/\nfunction setLang$/, '');
  let frames = [], calls = [];
  const sandbox = {
    requestAnimationFrame: cb => { frames.push(cb); },
    setTimeout: (cb) => { frames.push(cb); },
    renderPacks: () => calls.push('packs'),
    fillPackCenters: () => calls.push('centers'),
    refreshPackEst: () => calls.push('est'),
    paintPackResume: () => calls.push('resume'),
  };
  const fn = new Function(...Object.keys(sandbox), src + ';return deferPackWork;');
  const defer = fn(...Object.values(sandbox));
  defer(); defer(); // boot + restored download: queued once
  ok(calls.length === 0, 'nothing runs before first paint');
  while (frames.length) { const cb = frames.shift(); cb(); }
  ok(calls.join(',') === 'packs,centers,est,resume', 'pack work runs once after frames: ' + calls.join(','));
})();

// Native: permission request after load starts
ok(main.indexOf('web.loadUrl') < main.indexOf('requestPerms(); // 1.288'), 'requestPerms after loadUrl');
ok(!main.includes('requestPerms();\n        web = new WebView'), 'requestPerms not before WebView');

// 1.287 splash kept: blank centre icon, navy, no black
ok(styles.includes('android:windowSplashScreenAnimatedIcon">@drawable/splash_blank<'), 'splash icon still blank');
ok(styles.includes('android:windowSplashScreenBackground">#0A1428<'), 'splash background navy');
ok(!/#000000|#000<|@android:color\/black/.test(styles), 'no black in theme');

// Version bumped together
ok(manifest.includes('versionCode="289"') && manifest.includes('versionName="1.288"'), 'manifest 1.288 vc289');
ok(appjs.includes("APP_VERSION='1.288'"), 'app.js version 1.288');

console.log(`verify-fastopen-1288: ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
