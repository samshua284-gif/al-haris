// 1.287: no icon in the centre of the Android launch splash, no black.
// Hilal: "at app open the icon shows in the centre".
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL', name); } }

const styles = fs.readFileSync(path.join(root, 'src/res/values/styles.xml'), 'utf8');
const blank = fs.readFileSync(path.join(root, 'src/res/drawable/splash_blank.xml'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const manifest = fs.readFileSync(path.join(root, 'src/AndroidManifest.xml'), 'utf8');
const appjs = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

// Splash centre icon replaced by the blank shape, not the launcher icon
ok(styles.includes('android:windowSplashScreenAnimatedIcon">@drawable/splash_blank<'), 'splash icon slot = blank shape');
ok(!styles.includes('windowSplashScreenAnimatedIcon">@drawable/icon<'), 'splash icon slot is not launcher icon');
// Icon background and splash/window backgrounds all the same navy: invisible centre, no black
ok(styles.includes('android:windowSplashScreenIconBackgroundColor">#0A1428<'), 'icon background navy');
ok(styles.includes('android:windowSplashScreenBackground">#0A1428<'), 'splash background navy');
ok(styles.includes('android:windowBackground">#0A1428<'), 'window background navy');
ok(!/#000000|#000<|@android:color\/black/.test(styles), 'no black in theme');
// Blank shape is solid navy only, no picture
ok(blank.includes('<solid android:color="#0A1428" />'), 'blank shape solid navy');
ok(!blank.includes('bitmap') && !blank.includes('@drawable/icon'), 'blank shape carries no image');
// Launcher icon untouched (home-screen icon stays)
ok(manifest.includes('android:icon="@drawable/icon"'), 'launcher icon unchanged');
ok(fs.existsSync(path.join(root, 'src/res/drawable/icon.png')), 'icon.png still present');
// Version bumped together
ok(manifest.includes('versionCode="288"') && manifest.includes('versionName="1.287"'), 'manifest 1.287 vc288');
ok(appjs.includes("APP_VERSION='1.287'"), 'app.js version 1.287');

console.log(`verify-noicon-1287: ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
