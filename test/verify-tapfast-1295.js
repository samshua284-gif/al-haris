'use strict';
/* 1.295 — Hilal: tap response slow everywhere (roads/satellite,
   home, all buttons/tabs), during a 47k-tile pack download.
   Causes: caravan rAF wrote DOM every frame even with home hidden;
   pack progress painted DOM every 10 tiles (dozens/sec parallel);
   no touch-action, so taps could wait on double-tap zoom. */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const app = fs.readFileSync(dir + '/app.js', 'utf8');
const css = fs.readFileSync(dir + '/style.css', 'utf8');
const html = fs.readFileSync(dir + '/index.html', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.295', app.includes("APP_VERSION='1.295'"));
ok('caravan skips off-home/hidden', app.includes("if (curPage!=='home' || document.hidden) { lastTs=ts; return; }"));
ok('caravan frozen paints once', app.includes('if (!on && _caravanFrozenPainted) return;'));
const loopAt = app.indexOf('function caravanLoop');
ok('guard before camel DOM writes', app.indexOf("curPage!=='home'", loopAt) < app.indexOf('camelEls.forEach', loopAt));
ok('touch-action manipulation all tappables', css.includes('button,.tab,[role=button],a,input,select,label{touch-action:manipulation}'));
ok('pack estimate deferred off tap path', app.includes('function refreshPackEst(){') && app.includes('_packEstQueued') && app.includes('function refreshPackEstNow(){'));
ok('packCard before scripts', html.indexOf('id="packCard"') < html.indexOf('<script'));

/* simulate the real coalescing handler with DOM stubs */
const seg = app.slice(app.indexOf('let _packProgAt=0'), app.indexOf('window.__onPackDone='));
let paints = 0, lastTxt = '';
const el = () => ({ classList: { remove() {}, toggle() {}, add() {} }, style: {},
  set textContent(v) { paints++; lastTxt = v; }, get textContent() { return lastTxt; } });
const els = {};
const sandbox = {
  window: {}, packJobRefresh: false, packResume: null, packResumeFloor: 0,
  packCurrentJob: null, L: (a) => a, persistPackResume() {}, updatePackButtons() {},
  $: (id) => els[id] || (els[id] = el()), setTimeout, clearTimeout, Date, Math, console,
};
sandbox.window = sandbox;
require('vm').createContext(sandbox);
require('vm').runInContext(seg, sandbox);
(async () => {
  /* 50 progress calls in a burst = one paint, latest wins after 200ms */
  for (let i = 1; i <= 50; i++) sandbox.__onPackProgress({ done: i * 10, total: 47140, layer: 'vec' });
  ok('burst of 50 paints once', paints === 1, paints);
  await new Promise(r => setTimeout(r, 260));
  ok('coalesced latest paints after 200ms', paints === 2 && lastTxt.includes('500 / 47140'), paints + ' ' + lastTxt);
  /* final tile paints immediately */
  sandbox.__onPackProgress({ done: 47140, total: 47140, layer: 'sat' });
  ok('final tile paints at once', paints === 3 && lastTxt.includes('47140 / 47140'), paints);
  console.log(pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})();
