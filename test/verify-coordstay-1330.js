'use strict';
/* 1.330 — Hilal's order: «تختفي الإحداثية من مركز الحزمة، عدّلها على
   أن تختفي بعد الحذف أو الخروج من التطبيق فقط» + screenshot: the
   «مركز الحزمة» field completely empty while the coordinate still
   showed in the estimate below it.
   Cause: finishing the coordinate pack cleared coordPlace (1.245),
   then fillPackCenters re-assigned the vanished 'coords' selection
   to the rebuilt option list — no matching option, so the select
   value became '' (empty field), and the loc fallback check compared
   against 'coords'/'search' and never fired.
   Fix: coordinate is never cleared on completion/discard — only
   «حذف الإحداثيات» or leaving the app (in-memory only) removes it;
   a vanished selection in fillPackCenters falls back to «موقعي
   الحالي», never empty. Search-result clearing (1.245) unchanged. */
const fs=require('fs'),vm=require('vm');
const dir=process.argv[2]||'/home/hatch/workspace/guardian-app';
const src=fs.readFileSync(dir+'/app.js','utf8');
let pass=0,fail=0;
function ok(n,c,x){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(x!==undefined?' — '+x:''))}}
ok('APP_VERSION 1.330',src.includes("const APP_VERSION='1.330';"));
try{const man=fs.readFileSync(dir+'/src/AndroidManifest.xml','utf8');
  ok('manifest 1.330 vc331',man.includes('versionName="1.330"')&&man.includes('versionCode="331"'));}catch(e){ok('manifest 1.330 vc331',false)}
ok('1.311 phoneHeading rule intact',src.includes('function phoneHeading(){return azNative!=null?azNative:heading}'));

function extract(s,marker){
  const i=s.indexOf(marker);if(i<0)throw new Error(marker);
  let d=0,k=s.indexOf('{',i),st=null;
  while(k<s.length){const c=s[k],n=s[k+1];
    if(st==='line'){if(c==='\n')st=null}
    else if(st==='block'){if(c==='*'&&n==='/'){st=null;k++}}
    else if(st==="'"||st==='"'||st==='`'){if(c==='\\')k++;else if(c===st)st=null}
    else{if(c==='/'&&n==='/'){st='line';k++}else if(c==='/'&&n==='*'){st='block';k++}
      else if(c==="'"||c==='"'||c==='`')st=c;else if(c==='{')d++;
      else if(c==='}'){d--;if(d===0)return s.slice(i,k+1)}}k++}
  throw new Error('body '+marker);
}
/* Fake DOM with real <select> value semantics: assigning a value with
   no matching option leaves value '' (the empty field in his shot). */
function sandbox(){
  const els={};
  function makeEl(tag){
    const e={tagName:(tag||'div').toUpperCase(),textContent:'',value:'',style:{},disabled:false,
      children:[],_innerHTML:'',
      classList:{_s:new Set(),add(c){this._s.add(c)},remove(c){this._s.delete(c)},
        toggle(c,f){f?this._s.add(c):this._s.delete(c)},contains(c){return this._s.has(c)}},
      appendChild(o){this.children.push(o);
        if(this.tagName==='SELECT'&&this.children.length===1)this._value=o.value;
        return o}};
    if(e.tagName==='SELECT'){
      e._value='';
      Object.defineProperty(e,'value',{
        get(){return this._value},
        set(v){this._value=this.children.some(o=>o.value===v)?v:''}});
      Object.defineProperty(e,'innerHTML',{
        get(){return this._innerHTML},
        set(v){this._innerHTML=v;if(v===''){this.children=[];this._value=''}}});
    }
    return e;
  }
  const el=id=>els[id]||(els[id]=makeEl(id==='packCenter'?'select':'div'));
  const sb={console,L:a=>a,setTimeout:()=>0,clearTimeout:()=>{},
    document:{getElementById:el,createElement:t=>makeEl(t)},window:{}};
  sb.$=el;sb.__els=els;vm.createContext(sb);
  vm.runInContext([
    'let searchedPlace=null,coordPlace=null,lastSearchQuery="",packDownloading=false;',
    'let packSearchMsgKind="",packSearchMsgArg="",packCoordMsgKind="",packCoordMsgArg="";',
    'let _packEstPin=null,packResume=null,uiLang="ar";',
    'function fmtCoordsDisp(lat,lng){return lat+", "+lng}',
    'function paintPackSearchMsg(){} function paintPackCoordMsg(){}',
    'function refreshPackEst(){} function clearPackResume(){packResume=null}',
    extract(src,'function coordDisplayName()'),
    extract(src,'function searchedDisplayName()'),
    extract(src,'function fillPackCenters()'),
    extract(src,'function clearPackCentreResult(kind,job)'),
    extract(src,'function doDeleteCoords()')
  ].join('\n'),sb);
  return sb;
}
const LAT=22.524616,LNG=57.535557; // his Adam coordinate pack (screenshot)

/* --- completion of the coordinate pack: coordinate stays --- */
{
  const sb=sandbox(),el=id=>sb.$(id);
  vm.runInContext(`coordPlace={lat:${LAT},lng:${LNG},placeName:'ولاية أدم، عمان',nameLang:'ar'};
    packCoordMsgKind='centre';fillPackCenters();$('packCenter').value='coords';
    $('packCoordInp').value='${LAT}, ${LNG}';`,sb);
  ok('before: centre field shows the coordinate',
     el('packCenter').value==='coords'
     &&el('packCenter').children.some(o=>o.value==='coords'&&o.textContent.includes('ولاية أدم')));
  // download completes (and, separately, discard): both call this
  vm.runInContext(`clearPackCentreResult('coords',{lat:${LAT},lng:${LNG}})`,sb);
  ok('after completion: coordPlace kept',!!vm.runInContext('coordPlace',sb));
  ok('after completion: centre field still shows coordinate, not empty',
     el('packCenter').value==='coords',JSON.stringify(el('packCenter').value));
  ok('after completion: coordinate input kept',el('packCoordInp').value===LAT+', '+LNG);
  ok('after completion: centre message kept',vm.runInContext('packCoordMsgKind',sb)==='centre');
  ok('after completion: delete-coords button visible (his way out)',
     !el('btnDelCoords').classList.contains('hidden'));
  vm.runInContext(`clearPackCentreResult('coords',{lat:${LAT},lng:${LNG}})`,sb);
  ok('after discard too: coordinate still there',
     !!vm.runInContext('coordPlace',sb)&&el('packCenter').value==='coords');
  /* --- his delete button: the one in-app way it disappears --- */
  vm.runInContext('doDeleteCoords()',sb);
  ok('delete button: coordinate gone',vm.runInContext('coordPlace',sb)===null);
  ok('delete button: centre falls back to موقعی الحالي, never empty',
     el('packCenter').value==='loc',JSON.stringify(el('packCenter').value));
  ok('delete button: input cleared + button hidden',
     el('packCoordInp').value===''&&el('btnDelCoords').classList.contains('hidden'));
}
/* --- empty-field guard: vanished selection never leaves '' --- */
{
  const sb=sandbox(),el=id=>sb.$(id);
  vm.runInContext(`coordPlace={lat:${LAT},lng:${LNG},placeName:'',nameLang:''};
    fillPackCenters();$('packCenter').value='coords';coordPlace=null;fillPackCenters();`,sb);
  ok('stale coords selection: falls back to loc, field not empty',
     el('packCenter').value==='loc',JSON.stringify(el('packCenter').value));
}
/* --- search clearing (1.245) unchanged, also never empty --- */
{
  const sb=sandbox(),el=id=>sb.$(id);
  vm.runInContext(`searchedPlace={lat:${LAT},lng:${LNG},name:'أدم',nameLang:'ar'};
    lastSearchQuery='أدم';fillPackCenters();$('packCenter').value='search';
    $('packSearchInp').value='أدم';`,sb);
  vm.runInContext(`clearPackCentreResult('search',{lat:${LAT},lng:${LNG}})`,sb);
  ok('search completion: result cleared as before (1.245)',
     vm.runInContext('searchedPlace',sb)===null&&el('packSearchInp').value==='');
  ok('search completion: centre loc, not empty',el('packCenter').value==='loc',
     JSON.stringify(el('packCenter').value));
}
/* --- static: no other in-app path clears the coordinate --- */
{
  const body=extract(src,'function clearPackCentreResult(kind,job)');
  ok('clearPackCentreResult never nulls coordPlace',!body.includes('coordPlace=null'));
  const nulls=(src.match(/coordPlace=null/g)||[]).length;
  ok('coordPlace=null only at declaration + doDeleteCoords (delete/exit rule)',nulls===2,'count='+nulls);
  ok('coordPlace starts empty on cold open (exit removes it)',
     src.includes('let coordPlace=null;'));
}
console.log(pass+'/'+(pass+fail));
process.exit(fail?1:0);
