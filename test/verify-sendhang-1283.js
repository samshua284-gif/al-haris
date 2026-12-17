'use strict';
/* 1.283 — Hilal: SOS and «أنا بخير» hang on «جارٍ الإرسال…».
   Cause: 1.279 waited for EVERY part's verdict before deciding, but
   a radio rejecting a multipart message may verdict only one part —
   decision and retry never came, page hung to the 45 s timeout.
   Fix: 3 s grace after a failure verdict settles that recipient,
   15 s silence settles everyone, one hard 45 s whole-press deadline
   never reset by a retry, retry only with zero parts accepted (no
   duplicate), shorter retry delays, and a 50 s page watchdog so
   «جارٍ الإرسال…» always ends in a clear success or failure. */
const fs=require('fs');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const app=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}

ok('version 1.283',app.includes("APP_VERSION='1.283'"));
ok('page watchdog 50s armed on sending',app.includes('DS_WATCHDOG_MS=50*1000')&&app.includes('dsArmWatchdog(kind)'));
ok('watchdog ends sending with clear failure + fallback',
   /dsWatchdog=setTimeout\(\(\)=>\{[\s\S]*?if\(!dsBusy\)return;[\s\S]*?dsSetBusy\(false\);[\s\S]*?dsShow\(L\('لم تُرسَل: لم يصل ردّ من الراديو/.test(app));
ok('verdict clears watchdog',/window\.__onDirectResult=function\(kind,ok,code\)\{\s*dsClearWatchdog\(\);/.test(app));
ok('busy press rejoins sending state, no second submission',
   /st==='busy'[\s\S]*?dsSetBusy\(true\);dsArmWatchdog\(kind\)/.test(app));

const gPath=dir+'/src/java/com/hilalsameer/guardian/G.java';
const mPath=dir+'/src/java/com/hilalsameer/guardian/MainActivity.java';
if(fs.existsSync(gPath)&&fs.existsSync(mPath)){
  const G=fs.readFileSync(gPath,'utf8'), M=fs.readFileSync(mPath,'utf8');
  const num=(re,s)=>{const m=s.match(re);return m?+m[1]:0};
  const DEADLINE=num(/DS_DEADLINE_MS = (\d+)/,M);
  const SILENCE=num(/DS_SILENCE_MS = (\d+)/,M);
  const GRACE=num(/DS_GRACE_MS = (\d+)/,M);
  ok('whole-press deadline 45s',DEADLINE===45000,DEADLINE);
  ok('silence clock 15s',SILENCE===15000,SILENCE);
  ok('failure grace 3s',GRACE===3000,GRACE);
  ok('retry delays 2s then 5s',G.includes('attempt <= 1 ? 2000 : 5000'));
  ok('deadline armed once at press',M.includes('dsDeadlineAt = android.os.SystemClock.elapsedRealtime() + DS_DEADLINE_MS'));
  const retryBody=(M.match(/dsRetry = \(\) -> \{([\s\S]*?)\n    \};/)||[])[1]||'';
  ok('retry does not reset deadline',retryBody.length>0&&!retryBody.includes('dsTimeout'));
  ok('evaluate does not reset deadline',!/dsEvaluateLocked\(\) \{[\s\S]*?removeCallbacks\(dsTimeout\);\s*dsHandler\.postDelayed\(dsRetry/.test(M));
  ok('grace settles failed recipient',/dsGrace = \(\) -> \{[\s\S]*?dsFail\[rc\] != 0 && dsArrived\[rc\] < dsParts[\s\S]*?dsArrived\[rc\] = dsParts;/.test(M));
  ok('failure verdict opens grace',/dsFail\[rc\] != 0 && dsArrived\[rc\] < dsParts\) \{\s*dsHandler\.removeCallbacks\(dsGrace\);\s*dsHandler\.postDelayed\(dsGrace, DS_GRACE_MS\);/.test(M));
  ok('silence settles everyone as no-answer',/dsSilence = \(\) -> \{[\s\S]*?dsFail\[rc\] = -1;/.test(M));
  ok('retry only inside deadline room',M.includes('remainMs > G.dsRetryDelayMs(dsAttempt) + 6000'));
  ok('retry still zero-parts-accepted only',/dsRcptRetryable\(int okParts, int failCode, int attempt\) \{\s*return okParts == 0/.test(G));
  ok('terminal verdict cancels all timers',M.includes('dsCancelTimersLocked();\n        return directResultJs'));
  ok('timeout verdicts first failure or no-answer',M.includes('directResultJs(dsKind, false, dsFirstFailLocked())'));
  ok('single-flight busy guard kept',M.includes('if (dsActive) return "busy";'));

  /* --- state-machine simulation with the shipped constants --- */
  const MAX=3, transient=c=>[1,4,9,16,17,30].includes(c);
  const delay=a=>a<=1?2000:5000;
  // events: [tMs, rc, code] code 0=OK; submissions counted per rc.
  function simulate(parts,rcpts,events){
    let t=0,attempt=1,subs=rcpts.map(()=>1),verdict=null,verdictAt=null;
    let okP=rcpts.map(()=>0),arr=rcpts.map(()=>0),failC=rcpts.map(()=>0);
    let queue=events.map(e=>({t:e[0],type:'verdict',rc:e[1],code:e[2]}));
    queue.push({t:DEADLINE,type:'deadline'});
    queue.push({t:SILENCE,type:'silence'});
    const push=(tt,type)=>queue.push({t:tt,type});
    function evaluate(now){
      if(arr.some(a=>a<parts))return;
      const retry=[];
      rcpts.forEach((_,rc)=>{if(failC[rc]!==0&&okP[rc]===0&&attempt<MAX&&transient(failC[rc]))retry.push(rc)});
      if(retry.length&&DEADLINE-now>delay(attempt)+6000){
        push(now+delay(attempt),'retry:'+retry.join(','));
      }else{
        verdict=failC.every(f=>f===0);verdictAt=now;
      }
    }
    while(queue.length&&verdict===null){
      queue.sort((a,b)=>a.t-b.t);
      const ev=queue.shift();t=ev.t;
      if(ev.type==='deadline'){verdict=false;verdictAt=t;break}
      if(ev.type==='silence'){
        rcpts.forEach((_,rc)=>{if(arr[rc]<parts){arr[rc]=parts;if(failC[rc]===0&&okP[rc]<parts)failC[rc]=-1}});
        evaluate(t);continue;
      }
      if(ev.type==='grace'){
        rcpts.forEach((_,rc)=>{if(failC[rc]!==0&&arr[rc]<parts)arr[rc]=parts});
        evaluate(t);continue;
      }
      if(ev.type.startsWith('retry:')){
        attempt++;
        ev.type.slice(6).split(',').forEach(s=>{const rc=+s;subs[rc]++;okP[rc]=0;arr[rc]=0;failC[rc]=0});
        push(t+SILENCE,'silence');
        // the retried submission answers OK 1s later, all parts
        ev.type.slice(6).split(',').forEach(s=>{for(let i=0;i<parts;i++)queue.push({t:t+1000,type:'verdict',rc:+s,code:0})});
        continue;
      }
      // verdict
      const rc=ev.rc;
      if(arr[rc]>=parts)continue;
      arr[rc]++;
      if(ev.code===0)okP[rc]++;else if(failC[rc]===0)failC[rc]=ev.code;
      queue=queue.filter(q=>q.type!=='silence');push(t+SILENCE,'silence');
      if(failC[rc]!==0&&arr[rc]<parts){queue=queue.filter(q=>q.type!=='grace');push(t+GRACE,'grace')}
      evaluate(t);
    }
    return {verdict,verdictAt,subs,attempt};
  }
  // Hilal's hang: multipart 3 parts, ONE failure verdict (17), rest never speak.
  let r=simulate(3,[0],[[500,0,17]]);
  ok('single failure verdict: retry fires, success, no hang',r.verdict===true&&r.subs[0]===2,r.verdictAt);
  ok('single failure verdict: answered in seconds',r.verdictAt<=500+GRACE+2000+1000,r.verdictAt);
  // All parts fail at once.
  r=simulate(3,[0],[[500,0,17],[600,0,17],[700,0,17]]);
  ok('all-parts failure: retry succeeds fast',r.verdict===true&&r.verdictAt<=700+2000+1000,r.verdictAt);
  // Partial acceptance then failure: never resent (no duplicate), clear failure.
  r=simulate(3,[0],[[500,0,0],[600,0,17]]);
  ok('partial accepted: no resend, clear failure',r.verdict===false&&r.subs[0]===1&&r.verdictAt<=600+GRACE,r.verdictAt);
  // Accepted part arrives inside grace after failure: retry cancelled.
  r=simulate(3,[0],[[500,0,17],[1500,0,0]]);
  ok('OK inside grace cancels retry (no duplicate)',r.subs[0]===1&&r.verdict===false,r.subs[0]);
  // Total radio silence: silence clock settles, clear failure, bounded.
  r=simulate(3,[0],[]);
  ok('silence: clear failure by silence clock',r.verdict===false&&r.verdictAt===SILENCE,r.verdictAt);
  // Permanent rejection: no retry, immediate clear failure after grace.
  r=simulate(3,[0],[[500,0,2]]);
  ok('airplane mode: no retry, clear failure',r.verdict===false&&r.subs[0]===1&&r.verdictAt<=500+GRACE,r.verdictAt);
  // Two recipients: one OK all parts, one single failure verdict.
  r=simulate(2,[0,1],[[500,0,0],[600,0,0],[500,1,17]]);
  ok('two recipients: only rejected one resent',r.verdict===true&&r.subs[0]===1&&r.subs[1]===2,r.subs.join(','));
  // Success all parts: immediate success, one submission.
  r=simulate(3,[0],[[500,0,0],[600,0,0],[700,0,0]]);
  ok('clean success immediate',r.verdict===true&&r.verdictAt===700&&r.subs[0]===1,r.verdictAt);
  ok('watchdog after native deadline',50000>DEADLINE);
} else {
  console.log('SKIP java source checks (extracted APK assets)');
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
