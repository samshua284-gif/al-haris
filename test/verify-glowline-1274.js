'use strict';
/* 1.274 — Hilal: «اجعليه أخضر مضي شفاف في مسار الدبوس والسهم
   وعند الانحراف اصفر شفاف كالسهم عند الانحراف». Dashed line:
   luminous transparent green straight, transparent yellow
   deviated, glowing like the arrow (blurred coloured glow under
   a bright transparent core). */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
function extractFn(s,name){const i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name);
 let d=0,k=s.indexOf('{',i),st=null;
 while(k<s.length){const c=s[k],n=s[k+1];
  if(st==='line'){if(c==='\n')st=null}
  else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
  else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
  else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
   else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
   else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
 throw new Error('unbalanced '+name)}
const sb={console,navTarget:{lat:22.94,lng:57.54},myLoc:{lat:22.93,lng:57.53,acc:5},
 dispLoc:{lat:22.93,lng:57.53,acc:5},navTargetHidden:()=>false};
sb.mapObj={sources:{},layers:[],paint:{},
 getSource(id){return this.sources[id]||null},
 addSource(id,o){this.sources[id]={data:o.data,setData(d){this.data=d}}},
 addLayer(o){this.layers.push(o)},
 setPaintProperty(id,k,v){this.paint[id+':'+k]=v}};
vm.createContext(sb);
vm.runInContext(['let ptrGreen=false;',
 extractFn(src,'hav'),extractFn(src,'ensureNavLine'),
 extractFn(src,'navLinePaint'),extractFn(src,'renderNavLine')].join('\n'),sb);
const run=e=>vm.runInContext(e,sb);
const alpha=c=>{const m=/rgba\([\d,]+,([\d.]+)\)/.exec(c||'');return m?parseFloat(m[1]):1};
// deviated first
run('renderNavLine()');
const core=sb.mapObj.layers.find(l=>l.id==='navline');
const glow=sb.mapObj.layers.find(l=>l.id==='navlinecase');
ok('layers exist',!!core&&!!glow);
ok('core dashed',JSON.stringify(core.paint['line-dasharray'])==='[2.2,1.6]');
ok('glow dashed',JSON.stringify(glow.paint['line-dasharray'])==='[2.2,1.6]');
ok('glow blurred wide',glow.paint['line-blur']>=3&&glow.paint['line-width']>core.paint['line-width'],
   glow.paint['line-width']+'/'+glow.paint['line-blur']);
ok('deviated core transparent yellow',sb.mapObj.paint['navline:line-color']==='rgba(255,217,77,.60)',
   sb.mapObj.paint['navline:line-color']);
ok('deviated glow transparent yellow',sb.mapObj.paint['navlinecase:line-color']==='rgba(255,217,77,.30)',
   sb.mapObj.paint['navlinecase:line-color']);
ok('deviated core alpha <1 (map shows through)',alpha(sb.mapObj.paint['navline:line-color'])<1);
ok('geometry arrow->pin',sb.mapObj.sources.navlinesrc.data.geometry.coordinates.length===2);
// straight
run('ptrGreen=true;renderNavLine()');
ok('straight core luminous transparent green',sb.mapObj.paint['navline:line-color']==='rgba(61,255,122,.65)',
   sb.mapObj.paint['navline:line-color']);
ok('straight glow transparent green',sb.mapObj.paint['navlinecase:line-color']==='rgba(61,255,122,.35)',
   sb.mapObj.paint['navlinecase:line-color']);
ok('green alpha <1',alpha(sb.mapObj.paint['navline:line-color'])<1&&alpha(sb.mapObj.paint['navlinecase:line-color'])<1);
// back to deviated, syncs both layers
run('ptrGreen=false;renderNavLine()');
ok('return deviated yellow both layers',
   sb.mapObj.paint['navline:line-color']==='rgba(255,217,77,.60)'&&
   sb.mapObj.paint['navlinecase:line-color']==='rgba(255,217,77,.30)');
// style switch: source wiped, recreates with glow paint defaults, then green syncs
sb.mapObj.sources={};sb.mapObj.layers=[];sb.mapObj.paint={};
run('ptrGreen=true;renderNavLine()');
ok('after style switch recreated + green',
   sb.mapObj.layers.length===2&&sb.mapObj.paint['navline:line-color']==='rgba(61,255,122,.65)'&&
   sb.mapObj.paint['navlinecase:line-color']==='rgba(61,255,122,.35)');
const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
const bsh=fs.readFileSync(dir+'/build.sh','utf8');
ok('APP_VERSION 1.274',src.includes("APP_VERSION='1.274'"));
ok('manifest 1.274 vc275',man.includes('versionName="1.274"')&&man.includes('versionCode="275"'));
ok('build.sh guardian-1.274.apk',bsh.includes('guardian-1.274.apk'));
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
