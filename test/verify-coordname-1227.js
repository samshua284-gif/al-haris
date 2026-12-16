'use strict';
/* 1.227: place name beside typed coordinates (Nominatim reverse, online);
   coordinates alone on failure; stale replies ignored. */
const fs=require('fs');const dir=__dirname+'/..';
const html=fs.readFileSync(dir+'/index.html','utf8');
const js=fs.readFileSync(dir+'/app.js','utf8');
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const scriptAt=html.indexOf('<script');
['packCoordInp','btnPackCoord','packCoordMsg'].forEach(id=>{
  const at=html.indexOf('id="'+id+'"');
  ok(at>0&&at<scriptAt,id+' exists before script tags');
});
ok(js.includes("APP_VERSION='1.227'"),'version 1.227');
ok(js.includes('GN.reversePlace(r.lat,r.lng'),'coords trigger reverse geocode');
ok(js.includes('window.__onCoordName'),'reverse callback wired');
ok(java.includes('public void reversePlace'),'native reversePlace bridge');
ok(java.includes('nominatim.openstreetmap.org/reverse'),'Nominatim reverse endpoint');
ok(java.includes('accept-language'),'app language requested');
// coordNameLabel removed in 1.247 dead-code cleanup (no app caller)
// stale-reply guard present
ok(js.includes('Math.abs(coordPlace.lat-res.lat)>1e-9'),'stale reverse reply ignored');
console.log(fail?fail+' FAILURES':'ALL PASS');
process.exit(fail?1:0);
