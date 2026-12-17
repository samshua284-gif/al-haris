'use strict';
/* 1.297 — Hilal: map opening takes seconds (video: navy, then
   white, then roads); roads/satellite tap feels slow.
   Causes: heal reloaded the whole style ~1.5 s after EVERY open
   because areTilesLoaded() is false forever (hidden satellite
   source / offline-missing tiles); deferPackWork re-ran the
   ~47k-tile pack scans on every open; layer switch re-walked 110
   layers with ~70 redundant layout writes and polled 150+100 ms
   after tiles were ready; satellite tiles only loaded on first
   satellite tap; RTL plugin loaded at map creation. */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const app = fs.readFileSync(dir + '/app.js', 'utf8');
const html = fs.readFileSync(dir + '/index.html', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.297', app.includes("APP_VERSION='1.297'"));
ok('heal never reloads for unloaded tiles', !app.includes('mapObj.areTilesLoaded') && app.includes('styleLoaded=mapObj.loaded()'));
ok('pack work once per session', app.includes('_packWorkDone') && app.includes('if(_packWorkQueued||_packWorkDone)return'));
ok('layer lists cached', app.includes('function layerLists()') && app.includes('_layerLists'));
ok('no redundant visibility writes in apply', !/applyMapLayerPaint[\s\S]{0,900}setLayoutProperty\(l\.id,'visibility'/.test(app));
ok('satellite warmed at idle opacity 0', app.includes('function warmSatTiles()') && app.includes("mapObj.once('idle'"));
ok('warmed raster stays loaded under roads', app.includes("if(sat||_satWarmed)mapObj.setLayoutProperty('satimg','visibility','visible')"));
ok('switch finishes on sourcedata event', app.includes("mapObj.on('sourcedata',onData)") && app.includes('satReady'));
ok('no 150ms first-check poll', !app.includes('setTimeout(wait,150)'));
ok('RTL plugin registered when engine lands', app.indexOf('setRTLTextPlugin') < app.indexOf('function initMap()'));
ok('pin markers not rebuilt when unchanged', app.includes('_placesSig'));
ok('packCard before scripts', html.indexOf('id="packCard"') < html.indexOf('<script'));

/* simulate healMapSoon with fake timers */
function healSim(styleLoaded) {
  const seg = app.slice(app.indexOf('let mapHealT=null'), app.indexOf('let navLine=null'));
  const timers = [];
  let reloads = 0;
  const sandbox = {
    mapObj: { resize() {}, triggerRepaint() {}, loaded: () => styleLoaded, areTilesLoaded: () => false },
    curPage: 'map', refreshMapStyle() { reloads++ },
    setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length },
    clearTimeout() {}, console,
  };
  require('vm').createContext(sandbox);
  require('vm').runInContext(seg, sandbox);
  sandbox.healMapSoon();
  /* run timers in delay order, including nested ones */
  for (let guard = 0; guard < 10 && timers.length; guard++) {
    timers.sort((a, b) => a[1] - b[1]);
    timers.shift()[0]();
  }
  return reloads;
}
ok('heal: style loaded + tiles missing = no reload', healSim(true) === 0);
ok('heal: style never loaded = one reload', healSim(false) === 1);

/* simulate deferPackWork: three calls, one run */
(function () {
  const seg = app.slice(app.indexOf('let _booted=false'), app.indexOf('function setLang(l)'));
  let renders = 0;
  const sandbox = {
    renderPacks() { renders++ }, fillPackCenters() {}, refreshPackEst() {}, paintPackResume() {},
    requestAnimationFrame: f => f(), setTimeout, console,
  };
  require('vm').createContext(sandbox);
  require('vm').runInContext(seg, sandbox);
  sandbox.deferPackWork(); sandbox.deferPackWork(); sandbox.deferPackWork();
  ok('pack scans run once, not per map open', renders === 1, renders);
})();

/* simulate applyMapLayerPaint + warmSatTiles with a fake map */
(function () {
  const seg = app.slice(app.indexOf('let mapLayerSeq=0'), app.indexOf('function refreshMapStyle()'));
  const calls = [];
  const layers = [
    { id: 'background', type: 'background', paint: { 'background-color': '#f8f4f0' } },
    { id: 'building', type: 'fill', 'source-layer': 'building', paint: { 'fill-opacity': 1 } },
    { id: 'road', type: 'line', 'source-layer': 'transportation', paint: { 'line-opacity': 1 } },
    { id: 'water', type: 'fill', 'source-layer': 'water', paint: { 'fill-opacity': 0.8 } },
  ];
  const sandbox = {
    window: { MAP_STYLE_ROADS: { layers } },
    mapObj: {
      getLayer: () => ({}),
      setPaintProperty: (id, p, v) => calls.push(['paint', id, p, v]),
      setLayoutProperty: (id, p, v) => calls.push(['layout', id, p, v]),
    },
    mapSatMode: false, console,
  };
  sandbox.window.window = sandbox.window;
  require('vm').createContext(sandbox);
  require('vm').runInContext(seg, sandbox);
  sandbox.applyMapLayerPaint(true);
  const layoutRoad = calls.filter(c => c[0] === 'layout' && c[1] !== 'satimg');
  ok('sat switch: no layout writes on road layers', layoutRoad.length === 0, JSON.stringify(layoutRoad));
  ok('sat switch: fills opacity 0', calls.some(c => c[1] === 'building' && c[3] === 0));
  ok('sat switch: raster opacity 1', calls.some(c => c[1] === 'satimg' && c[2] === 'raster-opacity' && c[3] === 1));
  calls.length = 0;
  if (sandbox.warmSatTiles) sandbox.warmSatTiles(); /* mapSatMode false in sandbox */
  ok('warm: raster visible opacity 0', calls.some(c => c[0] === 'layout' && c[1] === 'satimg' && c[3] === 'visible')
    && calls.some(c => c[1] === 'satimg' && c[2] === 'raster-opacity' && c[3] === 0));
  calls.length = 0;
  sandbox.applyMapLayerPaint(false);
  ok('roads return: fills restored, raster stays loaded opacity 0',
    calls.some(c => c[1] === 'building' && c[3] === 1)
    && calls.some(c => c[1] === 'satimg' && c[2] === 'raster-opacity' && c[3] === 0)
    && !calls.some(c => c[1] === 'satimg' && c[3] === 'none'));
})();

console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
