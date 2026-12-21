// 1.345 — Hilal: 1.344 veil ~2.3s, not as fast as Lawhati.
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
let pass=0,fail=0;const ok=(c,n)=>{c?pass++:(fail++,console.log('FAIL',n))};
const idx=fs.readFileSync(path.join(root,'index.html'),'utf8');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const man=fs.readFileSync(path.join(root,'src/AndroidManifest.xml'),'utf8');
const main=fs.readFileSync(path.join(root,'src/java/com/hilalsameer/guardian/MainActivity.java'),'utf8');

// Veil: navy, no word; home static HTML paints before app.js loads
const veil=idx.match(/<div id="bootVeil"[^>]*>([\s\S]*?)<\/div>/);
ok(!!veil&&veil[1].replace(/<[^>]+>/g,'').trim()==='','veil no word');
ok(!idx.includes('<script src="app.js" defer>'),'app.js no longer defer-blocking veil');
ok(idx.includes("sc.src='app.js'"),'app.js loaded after paint');
ok(idx.includes('requestAnimationFrame(function(){requestAnimationFrame(go)})'),'double rAF before load');
ok(idx.includes('setTimeout(go,1200)'),'fallback loads app.js');
ok(idx.includes("localStorage.getItem('uiLang')==='en'"),'english keeps veil till translated');
ok(app.includes("const v=$('bootVeil');if(v)v.remove()"),'app.js still removes veil (en path)');
// Script order lesson: all elements before the boot script
ok(idx.indexOf('id="langDlg"')<idx.indexOf("sc.src='app.js'"),'elements before boot script');
ok(idx.indexOf('id="tabbar"')<idx.indexOf("sc.src='app.js'"),'tabbar before boot script');
ok(idx.indexOf("sc.src='app.js'")<idx.indexOf('</body>'),'boot script inside body');
// Scene/art no longer compete with first paint/refresh
ok(idx.includes('fetchpriority="low"'),'scene image low priority');
ok(app.includes('requestIdleCallback(loadArtSoon'),'sprites load at idle');
ok(!app.includes('requestAnimationFrame(()=>requestAnimationFrame(loadArtSoon))'),'sprites not on startup frames');
// Safety/startup invariants preserved
ok(main.includes('G.armed(this) || G.safePending(this))) startWatcher();'),'armed watcher immediate');
ok(app.includes("b.addEventListener('pointerdown'"),'settings pointerdown preserved');
const pd=app.slice(app.indexOf('function pressDirect'),app.indexOf('window.__onSmsPerm'));
ok(!pd.includes('GN.disarmSilent'),'SOS path preserved');
ok(man.includes('versionCode="346"')&&man.includes('versionName="1.345"'),'manifest 1.345 vc346');
ok(app.includes("APP_VERSION='1.345'"),'app.js 1.345');
console.log(`verify-fastopen-1345: ${pass}/${pass+fail}`);
process.exit(fail?1:0);
