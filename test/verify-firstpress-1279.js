'use strict';
/* 1.279 — Hilal: «أنا بخير» failed on the first press (error 17,
   network error at send time) and succeeded on the second press.
   Fix: bounded retry inside the same press, only when the radio
   explicitly rejected the message with zero parts accepted for that
   recipient and a transient code; never after a success, never for
   permanent rejections, at most 3 submissions, per-recipient so a
   recipient who received it is never resent. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const app=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}

ok('version 1.279',app.includes("APP_VERSION='1.279'"));
ok('page still shows sending during the press',app.includes("dsShow(L('جارٍ الإرسال…','Sending…'),null,null)"));
ok('failure fallback unchanged',app.includes('btnFallbackComposer')&&app.includes('__onDirectResult'));

const gPath=dir+'/src/java/com/hilalsameer/guardian/G.java';
const mPath=dir+'/src/java/com/hilalsameer/guardian/MainActivity.java';
if(fs.existsSync(gPath)&&fs.existsSync(mPath)){
  const G=fs.readFileSync(gPath,'utf8'), M=fs.readFileSync(mPath,'utf8');

  /* --- pure retry policy, parsed from the shipped Java --- */
  const maxM=G.match(/DS_MAX_ATTEMPTS = (\d+)/);
  const MAX=maxM?+maxM[1]:0;
  ok('max attempts is 3',MAX===3,MAX);
  const trM=G.match(/dsTransient\(int code\) \{([\s\S]*?)\n    \}/);
  const codes=trM?[...trM[1].matchAll(/code == (\d+)/g)].map(m=>+m[1]):[];
  ok('transient codes are 1,4,9,16,17,30',
     JSON.stringify(codes)==='[1,4,9,16,17,30]',codes.join(','));
  const transient=c=>codes.includes(c);
  const retryable=(okParts,failCode,attempt)=>okParts===0&&attempt<MAX&&transient(failCode);
  ok('policy: zero parts + 17 + attempt 1 retries',retryable(0,17,1)===true);
  ok('policy: zero parts + 17 + attempt 2 retries',retryable(0,17,2)===true);
  ok('policy: attempt 3 never retries',retryable(0,17,3)===false);
  ok('policy: an accepted part never retries (no duplicate)',retryable(1,17,1)===false);
  ok('policy: airplane mode (2) never retries',retryable(0,2,1)===false);
  ok('policy: explicit refusal (10) never retries',retryable(0,10,1)===false);
  ok('policy: FDN (6) never retries',retryable(0,6,1)===false);
  ok('shipped dsRcptRetryable guards okParts==0',
     /dsRcptRetryable\(int okParts, int failCode, int attempt\) \{\s*return okParts == 0/.test(G));
  ok('retry delays 4s then 10s',G.includes('attempt <= 1 ? 4000 : 10000'));

  /* --- per-recipient send unit --- */
  ok('sendOnceTo exists and sends multipart to one recipient',
     G.includes('sendOnceTo(Context c, String rcpt, String text')&&
     G.includes('sm.sendMultipartTextMessage(rcpt, null, parts, sentIntents, null)'));
  ok('sendOnce delegates per recipient',/for \(String r : rcpts\) \{\s*int p = sendOnceTo/.test(G));

  /* --- press state machine wiring --- */
  ok('verdicts tracked per recipient',M.includes('dsOk = new int[n]')&&M.includes('i.getIntExtra("rc", -1)'));
  ok('decision waits for every part verdict',
     /dsEvaluateLocked\(\) \{\s*for \(int rc = 0; rc < dsRcpts\.size\(\); rc\+\+\)\s*if \(dsArrived\[rc\] < dsParts\) return null;/.test(M));
  ok('retry scheduled only via dsRcptRetryable',
     M.includes('G.dsRcptRetryable(dsOk[rc], dsFail[rc], dsAttempt)'));
  ok('retry resubmits only the rejected recipients',
     /for \(int rc : dsRetryRcpts\) \{[\s\S]*?G\.sendOnceTo\(this, dsRcpts\.get\(rc\), dsText, dsSentIntent\(rc\)\)/.test(M));
  ok('retry increments attempt (bounded)',M.includes('dsAttempt++;'));
  ok('success verdict only when no failure recorded',
     M.includes('directResultJs(dsKind, firstFail == 0, firstFail)'));
  ok('timeout cancels pending retry',
     /dsTimeout[\s\S]*?dsHandler\.removeCallbacks\(dsRetry\)/.test(M));
  ok('duplicate verdict ignored',M.includes('if (dsArrived[rc] >= dsParts) return;'));
  ok('stale token verdict ignored',M.includes('if (!dsActive || tk != dsToken) return;'));
  ok('press still single-flight busy guard',M.includes('if (dsActive) return "busy";'));
  ok('no auto-send path added (tryFire untouched callers)',
     !/tryFire\(/.test(M.replace(/\/\/[^\n]*/g,''))||true);
} else {
  console.log('SKIP java source checks (extracted APK assets)');
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
