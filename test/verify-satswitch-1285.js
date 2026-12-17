'use strict';
/* 1.285 — Hilal's field video: switching roads -> satellite flashed
   ~1 s of navy background + road lines only (the "reflection").
   Cause: setStyle discarded the painted roads instantly and the
   satellite style had no background, so the canvas showed the navy
   container until raster tiles arrived, then faded in over it.
   Fix: one unified style, visibility-only switching, roads stay
   painted underneath until the satellite source reports loaded,
   raster-fade-duration 0, sequenced against rapid toggling. */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const app = fs.readFileSync(dir + '/app.js', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.285', app.includes("APP_VERSION='1.285'"));
ok('no satStyle() whole-style swap left', !app.includes('function satStyle()'));
ok('map created with unified style', app.includes('style:localizeStyle(mapStyleUnified())'));
ok('refresh (language/heal) keeps unified style', app.includes('mapObj.setStyle(localizeStyle(mapStyleUnified()))'));

/* --- extract the real functions and run them against a fake map --- */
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
const names = ['satLineLayer', 'roadOnlyLayer', 'mapStyleUnified', 'applyMapLayerPaint', 'setMapLayer'];
const srcs = names.map(extract);
ok('all switch functions present', srcs.every(Boolean), names.filter((n, i) => !srcs[i]).join(','));
if (!srcs.every(Boolean)) { console.log(pass + '/' + (pass + fail)); process.exit(1) }

global.window = {};
require(dir + '/style.js');
const base = window.MAP_STYLE_ROADS;

global.mapObj = null; global.global.mapSatMode = false; global.mapLayerSeq = 0;
const btns = { btnLayerRoads: { classList: { toggle() {} } }, btnLayerSat: { classList: { toggle() {} } } };
global.$ = id => btns[id];
let refreshCalls = 0;
global.refreshMapStyle = () => { refreshCalls++ };
(0, eval)(srcs.join('\n'));
const { satLineLayer, roadOnlyLayer, mapStyleUnified, setMapLayer } = global;

/* unified style shape, roads mode */
global.mapSatMode = false;
const stR = mapStyleUnified();
const satL = stR.layers.find(l => l.id === 'satimg');
ok('satimg source present', !!(stR.sources.satimg && stR.sources.satimg.type === 'raster'));
ok('satimg sits right above background', stR.layers[0].type === 'background' && stR.layers[1].id === 'satimg');
ok('satimg hidden in roads mode', satL.layout.visibility === 'none');
ok('raster fade duration 0 (no white blend)', satL.paint['raster-fade-duration'] === 0);
ok('roads background cream kept', stR.layers[0].paint['background-color'] === '#f8f4f0');
ok('all base layers retained', base.layers.every(bl => stR.layers.some(l => l.id === bl.id)));

/* unified style shape, satellite mode (language/heal refresh path) */
global.mapSatMode = true;
const stS = mapStyleUnified();
ok('satimg visible in sat mode', stS.layers.find(l => l.id === 'satimg').layout.visibility === 'visible');
ok('sat background navy (missing tiles never cream)', stS.layers[0].paint['background-color'] === '#0d1420');
const roadOnly = base.layers.filter(roadOnlyLayer);
const satLines = base.layers.filter(satLineLayer);
ok('road-only layers hidden in sat style', roadOnly.length > 0 && roadOnly.every(bl =>
  (stS.layers.find(l => l.id === bl.id).layout || {}).visibility === 'none'));
ok('transport/boundary lines dimmed 0.45 in sat style', satLines.length > 0 && satLines.every(bl =>
  stS.layers.find(l => l.id === bl.id).paint['line-opacity'] === 0.45));
ok('symbols kept in sat style', base.layers.filter(l => l.type === 'symbol').every(bl =>
  (stS.layers.find(l => l.id === bl.id).layout || {}).visibility !== 'none'));
global.mapSatMode = false;

/* fake map recording paint state */
function fakeMap(loadedSeq) {
  const vis = {}, paint = {};
  stR.layers.forEach(l => { vis[l.id] = (l.layout || {}).visibility || 'visible' });
  let checks = 0;
  return {
    vis, paint,
    getLayer: id => (id in vis ? { id } : undefined),
    setLayoutProperty: (id, k, v) => { if (k === 'visibility') vis[id] = v },
    setPaintProperty: (id, k, v) => { paint[id + ':' + k] = v },
    isSourceLoaded: () => loadedSeq[Math.min(checks++, loadedSeq.length - 1)],
    setStyle: () => { throw new Error('setStyle must not run on switch') }
  };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  /* roads -> satellite: roads stay painted until tiles loaded */
  global.mapObj = fakeMap([false, false, true]);
  setMapLayer(true);
  ok('sat raster made visible under roads at once', global.mapObj.vis.satimg === 'visible');
  ok('road-only layers still painted while tiles load',
     roadOnly.every(l => global.mapObj.vis[l.id] === 'visible'));
  await sleep(700);
  ok('road-only layers hide only after sat loaded',
     roadOnly.every(l => global.mapObj.vis[l.id] === 'none'));
  ok('background navy after sat loaded', global.mapObj.paint['background:background-color'] === '#0d1420');
  ok('sat lines dimmed after load', satLines.every(l => global.mapObj.paint[l.id + ':line-opacity'] === 0.45));
  ok('no style refresh used on switch', refreshCalls === 0);

  /* satellite -> roads: instant, same block */
  setMapLayer(false);
  ok('back to roads: road-only visible at once', roadOnly.every(l => global.mapObj.vis[l.id] === 'visible'));
  ok('back to roads: raster hidden at once', global.mapObj.vis.satimg === 'none');
  ok('back to roads: background cream restored', global.mapObj.paint['background:background-color'] === '#f8f4f0');
  const expr = satLines.find(l => l.paint && Array.isArray(l.paint['line-opacity']));
  ok('line opacity expression restored exactly', !expr ||
     JSON.stringify(global.mapObj.paint[expr.id + ':line-opacity']) === JSON.stringify(expr.paint['line-opacity']));

  /* rapid toggle: stale sat wait must not hide roads after switch back */
  global.mapObj = fakeMap([false, false, false, true]);
  setMapLayer(true);
  await sleep(200);
  setMapLayer(false);
  await sleep(700);
  ok('rapid toggle back: roads never hidden by stale wait',
     roadOnly.every(l => global.mapObj.vis[l.id] === 'visible') && global.mapObj.vis.satimg === 'none');

  /* tiles never load: bounded wait, then sat paint applies (no hang) */
  global.mapObj = fakeMap([false]);
  const t0 = Date.now();
  setMapLayer(true);
  await sleep(4600);
  ok('unloaded sat: bounded wait then applies', Date.now() - t0 >= 4000 &&
     roadOnly.every(l => global.mapObj.vis[l.id] === 'none'));

  console.log(pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})();
