// 1.299 saved after deleting 1.300 entirely + dead-code cleanup, no behaviour change.
const fs=require('fs'),path=require('path');
const root=process.argv[2]||path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
const app=read('app.js'),html=read('index.html'),build=read('build.sh'),
  manifest=read('src/AndroidManifest.xml'),
  main=read('src/java/com/hilalsameer/guardian/MainActivity.java');
ok('APP_VERSION 1.299',app.includes("const APP_VERSION='1.299'"));
ok('no 1.300 in app.js',!app.includes('1.300'));
ok('manifest 1.299 vc300',manifest.includes('android:versionName="1.299"')&&manifest.includes('android:versionCode="300"'));
ok('build outputs guardian-1.299.apk',build.includes('guardian-1.299.apk')&&!build.includes('1.300'));
ok('1.276 sitting freeze restored (stationary, green or yellow)',
  app.includes('if(stationary||(typeof ptrGreen')&&app.includes('}else if(stationary||(typeof ptrGreen'));
ok('no sitFrozen from 1.300',!app.includes('sitFrozen'));
ok('dead bridge basePackInfo deleted',!main.includes('basePackInfo'));
ok('countBbox kept (downloadBase uses it)',(main.match(/countBbox/g)||[]).length>=3);
ok('downloadBase kept',main.includes('downloadBase()'));
ok('25km very-high-quality label kept',html.includes('جودة عالية جدًا')||app.includes('جودة عالية جدًا'));
const scriptAt=html.indexOf('<script');
ok('elements before scripts',scriptAt>0&&html.lastIndexOf('<div',scriptAt)>0&&html.indexOf('</body>')>scriptAt);
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
