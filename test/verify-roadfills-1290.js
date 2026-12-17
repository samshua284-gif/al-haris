'use strict';
/* 1.290 — Hilal: slight delay in the squares appearing on roads
   after they disappeared from the satellite. Cause: 1.289 hid
   fills with layout visibility 'none', dropping their prepared
   tile buckets; returning to roads waited for bucket rebuild.
   Fills now hide by opacity 0 with 0 ms transitions, buckets
   stay prepared, and returning restores original opacity in the
   same synchronous block — no white squares on satellite, no
   delay on roads. */
const fs = require('fs');
const dir = process.argv[2] || '/home/hatch/workspace/guardian-app';
const app = fs.readFileSync(dir + '/app.js', 'utf8');
let pass = 0, fail = 0;
function ok(n, c, x) { if (c) { pass++; console.log('PASS ' + n) } else { fail++; console.log('FAIL ' + n + (x !== undefined ? ' — ' + x : '')) } }

ok('version 1.290', app.includes("APP_VERSION='1.290'"));
ok('fills no longer hidden by visibility', !/satFillLayer\(l\)\)\{try\{mapObj\.setLayoutProperty/.test(app));
ok('roadOnly no longer visibility-toggled in paint apply', !app.includes("mapObj.setLayoutProperty(l.id,'visibility',sat?'none':'visible')"));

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
const names = ['satLineLayer', 'roadOnlyLayer', 'satFillLayer', 'roadOpacityProp', 'roadOpacityValue', 'mapStyleUnified', 'applyMapLayerPaint', 'setMapLayer'];
const srcs = names.map(extract);
ok('all functions present', srcs.every(Boolean), names.filter((n, i) => !srcs[i]).join(','));
if (!srcs.every(Boolean)) { console.log(pass + '/' + (pass + fail)); process.exit(1) }

global.window = {};
require(dir + '/style.js');
const base = window.MAP_STYLE_ROADS;
const fills = base.layers.filter(l => l.type === 'fill' || l.type === 'fill-extrusion');
const origOpacity = l => {
  const p = l.type === 'fill-extrusion' ? 'fill-extrusion-opacity' : 'fill-opacity';
  return (l.paint && l.paint[p] !== undefined) ? l.paint[p] : 1;
};

global.mapObj = null; global.mapSatMode = false; global.mapLayerSeq = 0;
const btns = { btnLayerRoads: { classList: { toggle() {} } }, btnLayerSat: { classList: { toggle() {} } } };
global.$ = id => btns[id];
global.refreshMapStyle = () => {};
(0, eval)(srcs.join('\n'));
const { mapStyleUnified, setMapLayer } = global;

/* unified style: 0 ms transitions, sat mode fills opacity 0 but visible */
global.mapSatMode = true;
const satStyle = mapStyleUnified();
const satBuilding = satStyle.layers.find(l => l.id === 'building');
ok('sat style building visible (bucket kept)', !satBuilding.layout || satBuilding.layout.visibility !== 'none');
ok('sat style building opacity 0', satBuilding.paint['fill-opacity'] === 0);
ok('sat style building-3d opacity 0', satStyle.layers.find(l => l.id === 'building-3d').paint['fill-extrusion-opacity'] === 0);
ok('fill transition pinned 0ms', satBuilding.paint['fill-opacity-transition'].duration === 0);
ok('line transition pinned 0ms', satStyle.layers.filter(l => l.type === 'line').every(l => !l.paint || !l.paint['line-opacity-transition'] || l.paint['line-opacity-transition'].duration === 0));
ok('background transition pinned 0ms', satStyle.layers[0].paint['background-color-transition'].duration === 0);
global.mapSatMode = false;
const roadStyle = mapStyleUnified();
ok('roads style building opacity untouched', roadStyle.layers.find(l => l.id === 'building').paint['fill-opacity'] === undefined);
ok('roads style park opacity kept 0.7', roadStyle.layers.find(l => l.id === 'park').paint['fill-opacity'] === 0.7);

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
const opOf = (m, l) => {
  const p = l.type === 'fill-extrusion' ? 'fill-extrusion-opacity' : l.type === 'fill' ? 'fill-opacity' : 'line-opacity';
  return m.paint[l.id] ? m.paint[l.id][p] : undefined;
};

/* roads -> satellite, tiles not loaded: squares gone by opacity, still visible layers */
global.mapSatMode = false;
global.mapObj = fakeMap(false);
setMapLayer(true);
ok('satimg revealed immediately', global.mapObj.vis.satimg === 'visible');
ok('building opacity 0 synchronously', opOf(global.mapObj, fills.find(l => l.id === 'building')) === 0);
ok('building layer stays visible (no bucket drop)', global.mapObj.vis.building !== 'none');
ok('every fill opacity 0 synchronously', fills.every(l => opOf(global.mapObj, l) === 0),
  fills.filter(l => opOf(global.mapObj, l) !== 0).map(l => l.id).join(','));
ok('no fill visibility none', fills.every(l => global.mapObj.vis[l.id] !== 'none'));

/* back to roads: original opacity restored in same synchronous block */
setMapLayer(false);
ok('back to roads building opacity restored 1', opOf(global.mapObj, fills.find(l => l.id === 'building')) === 1);
ok('back to roads park opacity restored 0.7', opOf(global.mapObj, fills.find(l => l.id === 'park')) === 0.7);
ok('back to roads building-3d opacity restored 0.8', opOf(global.mapObj, fills.find(l => l.id === 'building-3d')) === 0.8);
ok('back to roads every fill original opacity', fills.every(l => opOf(global.mapObj, l) === origOpacity(l)),
  fills.filter(l => opOf(global.mapObj, l) !== origOpacity(l)).map(l => l.id).join(','));
ok('back to roads hides satimg', global.mapObj.vis.satimg === 'none');

/* full cycle with tiles loaded: sat paint keeps fills opacity 0, return instant */
global.mapObj = fakeMap(true);
setMapLayer(true);
const { applyMapLayerPaint } = global;
applyMapLayerPaint(true);
ok('loaded sat: every fill opacity 0', fills.every(l => opOf(global.mapObj, l) === 0));
ok('loaded sat: fills still not visibility none', fills.every(l => global.mapObj.vis[l.id] !== 'none'));
setMapLayer(false);
ok('loaded sat -> roads: fills restored synchronously', fills.every(l => opOf(global.mapObj, l) === origOpacity(l)));

console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
