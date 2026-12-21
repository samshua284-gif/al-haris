// 1.344 — Hilal: open like Lawhati but no word at the start;
// Location-settings tap feels heavy; SOS a little slower than cancel.
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
let pass=0,fail=0;const ok=(c,n)=>{c?pass++:(fail++,console.log('FAIL',n))};
const idx=fs.readFileSync(path.join(root,'index.html'),'utf8');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const man=fs.readFileSync(path.join(root,'src/AndroidManifest.xml'),'utf8');
const main=fs.readFileSync(path.join(root,'src/java/com/hilalsameer/guardian/MainActivity.java'),'utf8');

// Boot veil: inline, navy, spinner only — no word/text on it
const veil=idx.match(/<div id="bootVeil"[^>]*>([\s\S]*?)<\/div>/);
ok(!!veil,'boot veil present');
ok(veil&&veil[1].replace(/<[^>]+>/g,'').trim()==='','boot veil carries no word');
ok(idx.includes('#bootVeil{position:fixed;inset:0;background:#0a1428'),'veil navy inline critical css');
ok(idx.indexOf('id="bootVeil"')<idx.indexOf('id="page-home"'),'veil before home page');
ok(idx.indexOf('id="page-home"')<idx.indexOf('<script'),'elements before scripts (standing lesson)');
ok(app.includes("const v=$('bootVeil');if(v)v.remove()"),'veil removed after paint');
ok(!app.includes('refresh();setInterval(refresh,2500)'),'first refresh off startup path');
ok(app.includes('requestAnimationFrame(()=>requestAnimationFrame(()=>{try{refresh()}'),'first refresh after frames');

// Location settings: pointerdown, feedback, dedupe; native on UI thread
ok(app.includes("b.addEventListener('pointerdown'"),'settings fires on pointerdown');
ok(app.includes('openLocSettingsFast'),'fast settings handler');
ok(app.includes('now-_locSetAt<1000'),'double-open guard');
const ols=main.slice(main.indexOf('openLocationSettings()'));
ok(ols.slice(0,600).includes('runOnUiThread'),'settings startActivity on UI thread');

// SOS == cancel path: no extra bridge call, recipients read once
const pd=app.slice(app.indexOf('function pressDirect'),app.indexOf('window.__onSmsPerm'));
ok(!pd.includes('GN.disarmSilent'),'SOS press makes no extra disarm bridge call');
ok(pd.includes("GN.pressSafe()")&&pd.includes("GN.pressSos()"),'both presses one bridge call');
const dp=main.slice(main.indexOf('private String directPress'),main.indexOf('public class Bridge'));
ok(dp.includes('if (!safe) G.p(this).edit()'),'stale-arm clear folded into directPress');
ok((dp.match(/G\.recipients\(this\)/g)||[]).length===1,'recipients read once');
ok(dp.includes('dsRcpts = rcpts;'),'recipients reused');
// Safety confirmation unchanged: verdict only when all parts arrived
ok(main.includes('if (dsArrived[rc] < dsParts) return null;'),'verdict waits every part (unchanged)');
ok(main.includes('DS_DEADLINE_MS = 45000'),'45s deadline unchanged');

// Startup deferral never delays an armed SOS watcher
ok(main.includes('G.armed(this) || G.safePending(this))) startWatcher();'),'armed watcher immediate');
ok(main.includes('web.postDelayed(() -> startWatcher(), 600)'),'idle watcher deferred');

// Version together
ok(man.includes('versionCode="345"')&&man.includes('versionName="1.344"'),'manifest 1.344 vc345');
ok(app.includes("APP_VERSION='1.344'"),'app.js 1.344');
console.log(`verify-fastopen-1344: ${pass}/${pass+fail}`);
process.exit(fail?1:0);
