'use strict';
/* 1.289 — Hilal's last order: speed the map opening, and white
   building squares stood on the satellite in his video.
   Squares: the 1.285 switch keeps painted roads under the arriving
   raster until its tiles load; the pale opaque fill layers
   (building/building-3d/landuse/…) over the satellite are those
   squares. Fills now hide in the same synchronous block that
   reveals the raster; lines/labels/background stay as underlay.
   Speed: no fixed 60 ms/80 ms/150 ms waits on the open path, engine
   warms at first idle, pack-card native scans leave the opening
   path, pack estimate throttled against location fixes. */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const app = fs.readFileSync(dir + '/app.js', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.289', app.includes("APP_VERSION='1.289'"));
ok('no fixed 60ms wait before initMap', !app.includes('setTimeout(initMap,60)'));
ok('no 120ms engine poll', !app.includes('},120);return}'));
ok('engine warms at idle, capped 2.5s', app.includes('requestIdleCallback(warm,{timeout:2500})'));
ok('initMap defers pack scans off opening path', /healMapSoon\(\);\s*\n\s*renderLocStatus\(\);updatePackButtons\(\);\s*\n\s*deferPackWork\(\);/.test(app));
ok('initMap resize on next frame, not 80ms', app.includes('requestAnimationFrame(kick)') && !app.includes('renderMapUser()},80)'));
ok('pin tap flies same frame, 50ms poll only while loading', app.includes('go();if(!mapObj)iv=setInterval(go,50);'));
ok('loc fixes use throttled pack estimate', app.includes("if(curPage==='map')refreshPackEstThrottled()"));

function extract(name) {
  const i = app.indexOf('function ' + name + '(');
  if (i < 0) return null;
  let d = 0, j = app.indexOf('{', i);
  for (let k = j; k < app.length; k++) {
    if (app[k] === '{') d++;
    else if (app[k] === '}') { d--; if (!d) return app.slice(i, k + 1) }
  }
  return null;
}
const names = ['satLineLayer', 'roadOnlyLayer', 'satFillLayer', 'mapStyleUnified', 'applyMapLayerPaint', 'setMapLayer', 'refreshPackEstThrottled'];
const srcs = names.map(extract);
ok('all functions present', srcs.every(Boolean), names.filter((n, i) => !srcs[i]).join(','));
if (!srcs.every(Boolean)) { console.log(pass + '/' + (pass + fail)); process.exit(1) }

global.window = {};
require(dir + '/style.js');
const base = window.MAP_STYLE_ROADS;
const fills = base.layers.filter(l => l.type === 'fill' || l.type === 'fill-extrusion');
ok('style has building + building-3d fills', fills.some(l => l.id === 'building') && fills.some(l => l.id === 'building-3d'), fills.map(l => l.id).join(','));

global.mapObj = null; global.mapSatMode = false; global.mapLayerSeq = 0;
const btns = { btnLayerRoads: { classList: { toggle() {} } }, btnLayerSat: { classList: { toggle() {} } } };
global.$ = id => btns[id];
global.refreshMapStyle = () => {};
let estCalls = 0;
global.refreshPackEst = () => { estCalls++ };
global.myLoc = { lat: 22.38, lng: 57.83 };
global.hav = (a, b, c, d) => Math.hypot((c - a) * 111320, (d - b) * 102000);
global._packEstAt = 0; global._packEstLoc = null;
(0, eval)(srcs.join('\n'));
const { mapStyleUnified, setMapLayer, refreshPackEstThrottled } = global;

function fakeMap(loaded) {
  const vis = {}, paint = {};
  mapStyleUnified().layers.forEach(l => { vis[l.id] = (l.layout || {}).visibility || 'visible' });
  return {
    vis, paint,
    getLayer: id => vis[id] !== undefined ? { id } : null,
    setLayoutProperty(id, k, v) { if (k === 'visibility') vis[id] = v },
    setPaintProperty(id, k, v) { (paint[id] = paint[id] || {})[k] = v },
    isSourceLoaded: () => loaded,
  };
}

/* switch to satellite, tiles NOT yet loaded: no white squares */
global.mapSatMode = false;
global.mapObj = fakeMap(false);
setMapLayer(true);
ok('satimg revealed immediately', global.mapObj.vis.satimg === 'visible');
ok('building hidden synchronously, before sat tiles load', global.mapObj.vis.building === 'none');
ok('building-3d hidden synchronously', global.mapObj.vis['building-3d'] === 'none');
ok('every pale fill hidden synchronously', fills.every(l => global.mapObj.vis[l.id] === 'none'),
  fills.filter(l => global.mapObj.vis[l.id] !== 'none').map(l => l.id).join(','));
const lines = base.layers.filter(l => l.type === 'line');
ok('road lines stay as underlay during load', lines.every(l => global.mapObj.vis[l.id] !== 'none'));
ok('labels stay during load', base.layers.filter(l => l.type === 'symbol').every(l => global.mapObj.vis[l.id] !== 'none'));
ok('background stays during load', global.mapObj.vis.background !== 'none');

/* rapid toggle back before tiles load: fills restored */
setMapLayer(false);
ok('back to roads restores building', global.mapObj.vis.building === 'visible');
ok('back to roads restores every fill', fills.every(l => global.mapObj.vis[l.id] === 'visible'));
ok('back to roads hides satimg', global.mapObj.vis.satimg === 'none');

/* switch again, tiles loaded: full sat paint, fills still hidden */
global.mapObj = fakeMap(true);
setMapLayer(true);
ok('second switch hides fills again', fills.every(l => global.mapObj.vis[l.id] === 'none'));

/* throttle: first fix estimates, near fixes within 15 s do not,
   a 200 m+ move does */
estCalls = 0; global._packEstAt = 0; global._packEstLoc = null;
global.myLoc = { lat: 22.38, lng: 57.83 };
refreshPackEstThrottled();
refreshPackEstThrottled();
global.myLoc = { lat: 22.3805, lng: 57.83 }; /* ~56 m */
refreshPackEstThrottled();
ok('near fixes throttled to one estimate', estCalls === 1, estCalls);
global.myLoc = { lat: 22.383, lng: 57.83 }; /* ~334 m from last estimate */
refreshPackEstThrottled();
ok('200m+ move re-estimates', estCalls === 2, estCalls);

console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
