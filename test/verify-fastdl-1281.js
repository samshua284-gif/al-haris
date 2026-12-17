'use strict';
/* 1.281 — Hilal's order: faster pack downloads with no loss of quality
   or content. Plain pack + base pack fetch ten tiles in parallel (the
   smart update's proven pattern), the 30 ms per-tile sleep is gone,
   and a fully-read body returns its keep-alive connection to the pool
   instead of disconnect() forcing a fresh TLS handshake per tile.
   Identical URLs through the identical fetchTile: same tiles. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const java=fs.readFileSync(dir+'/src/java/com/hilalsameer/guardian/MainActivity.java','utf8');
const app=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
const count=(s,sub)=>s.split(sub).length-1;

/* --- parallelism --- */
ok('no 30ms per-tile sleep anywhere',!java.includes('Thread.sleep(30)'));
ok('pool of 10 in runPackTasks + smart update',count(java,'newFixedThreadPool(10)')>=2);
ok('runPackTasks used by plain pack and base pack',count(java,'runPackTasks(tasks);')===2);
ok('glyphs+vec+sat one task list (pack)',java.includes('one task list — glyphs, then vec, then sat'));
ok('base pack same task list',java.includes('same ten-at-a-time task list as downloadPack'));
ok('pool awaited before completion block',java.includes('pool.awaitTermination(60, java.util.concurrent.TimeUnit.MINUTES)'));

/* --- connection reuse --- */
ok('keep-alive pool sized 10 at class load',java.includes('System.setProperty("http.maxConnections", "10")')&&java.includes('System.setProperty("http.keepAlive", "true")'));
ok('no unconditional disconnect left',!java.includes('finally { if (c != null) c.disconnect(); }'));
ok('disconnect only when body not fully read',count(java,'finally { if (c != null && !reusable) c.disconnect(); }')===2);
ok('error bodies drained for reuse',count(java,'drainQuietly(c); reusable = true;')===2);
ok('success bodies mark reusable',count(java,'in.close(); reusable = true;')===2);

/* --- semantics preserved --- */
ok('cancelled/aborted task never counts done',/plainFetchTask[\s\S]*?if \(packCancel \|\| abortedF\.get\(\)\) return;[\s\S]*?long got = fetchTile/.test(java));
ok('skipped shared/404 tiles still count done',java.includes('plainSkipTask(layer, total, doneC, abortedF)'));
ok('shared-store skip kept (pack)',java.includes('if (!refresh && tilePresent(f, vec))'));
ok('known-404 skip kept (pack)',java.includes('if (!refresh && "404".equals(etagFor(f)))'));
ok('shared/404 skip kept (base)',java.includes('if (tilePresent(f, vec) || "404".equals(etagFor(f)))'));
ok('404 resets failure streak, never aborts',java.includes('else if (got == -2) { consecFails.set(0); }'));
ok('30 consecutive failures still abort',java.includes('if (consecFails.incrementAndGet() >= 30) abortedF.set(true);'));
ok('session tiles noted for discard, glyphs not',java.includes('if (noteSession) noteSessionFile(f, existedBefore);')&&count(java,'false, false, doneC, freshC')===2);
ok('progress every 10 + final + glyphs',java.includes('if (d % 10 == 0 || d == total || "glyphs".equals(layer))'));

/* --- same tiles, byte for byte --- */
ok('vec URL template unchanged',count(java,'tpl.replace("{z}", "" + z).replace("{x}", "" + x).replace("{y}", "" + y)')>=2);
ok('sat URL unchanged',count(java,'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + z + "/" + y + "/" + x')>=2);
ok('identity encoding unchanged (1.67)',count(java,'c.setRequestProperty("Accept-Encoding", "identity")')===2);
ok('declared-length truncation check unchanged',java.includes('if (declared > 0 && total != declared) { tmp.delete(); return -1; }'));
ok('version 1.281',app.includes("APP_VERSION='1.281'"));

/* --- timing model: latency-bound sequential vs 10 parallel ---
   2,500 tiles, 300 ms wait+handshake+transfer each (the measured
   shape from the 1.280 audit): sequential includes the 30 ms sleep. */
const tiles=2500,lat=300;
const seq=tiles*(lat+30)/1000;
const par=Math.ceil(tiles/10)*lat/1000;
ok('model: 2500 tiles '+seq.toFixed(0)+'s -> '+par.toFixed(0)+'s ('+(seq/par).toFixed(1)+'x)',seq/par>=5);
const big=8645,seqB=big*(lat+30)/60000,parB=Math.ceil(big/10)*lat/60000;
ok('model: 500km pack '+seqB.toFixed(1)+'min -> '+parB.toFixed(1)+'min',seqB/parB>=5);

console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
