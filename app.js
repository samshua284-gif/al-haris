'use strict';
const $=id=>document.getElementById(id);
/* 1.344 (Hilal: open like Lawhati, but no word at the start): the
   inline navy veil in index.html paints with the first frame — no
   text on it — and leaves after the home page has painted. */
requestAnimationFrame(()=>requestAnimationFrame(()=>{const v=$('bootVeil');if(v)v.remove()}));
const GN=window.GN||null;
let ART=window.ART||null; // 1.280: loaded after first paint (see loadArtSoon)
const J=(s,d)=>{try{return JSON.parse(s)}catch(e){return d}};
let state={},sig={},myLoc=null,heading=null,beaconOn=false,setupFilled=false;
let startupPinsHidden=false; // 1.278: hide saved pins once per fresh open

/* ---------- i18n (1.138, Hilal's order): Arabic + English ----------
   uiLang persists on the phone; L(ar,en) picks per call site; static
   HTML texts swap through the AR2EN table by exact text-node match;
   the frozen prayer sentence is never translated (data-nolang). */
let uiLang='ar';try{uiLang=localStorage.getItem('uiLang')||'ar'}catch(e){}
function L(ar,en){return uiLang==='en'?en:ar}
const AR2EN={
'الحارس':'The Guardian','سلامة صحراوية — يعمل بلا إنترنت':'Desert safety — works with no internet',
'قافلتك تمشي…':'Your caravan is walking…','إيقاف الحركة':'Stop motion',
'عدّاد قوة إشارة':'Signal strength meter','🔄 تحديث القياس الآن':'🔄 Measure now',
'📍 قوة الإشارة تنتظر تشغيل الموقع — أندرويد يحجب قراءات الأبراج والموقع مغلق.':'📍 Signal strength needs Location on — Android hides tower readings while Location is off.',
'افتح إعدادات الموقع في الهاتف':"Open the phone's Location settings",'فتح إعدادات الموقع':'Open Location settings',
'سجّل إشارة هنا':'Log a signal here','فتح إعدادات الشبكة (فرض 2G)':'Open network settings (force 2G)','فتح إعدادات الشبكة':'Open network settings',
'🎯 صيد الإشارة':'🎯 Signal hunt','دلّني إلى أقرب إشارة معروفة':'Guide me to the nearest known signal','الأقرب مسافة':'Nearest by distance',
'سهم اتجاه العودة':'Return direction arrow','المكان المثبّت الجديد':'Newest pinned place',
'اضغط السهم لعرض الهدف على الخريطة، واتبع إشارة السهم إلى مكانك.':'Tap the arrow to show the target on the map, and follow the arrow back to your place.',
'🔄 البدء من جديد':'🔄 Start over','↩ العودة إلى مكان مثبّت':'↩ Return to a pinned place',
'«العودة إلى مكان مثبّت» تفتح أماكنك المحفوظة بأسمائها الحالية — اختر واحدًا فيشير السهم إليه، واضغط السهم نفسه لعرضه على الخريطة.':'"Return to a pinned place" opens your saved places under their current names — pick one and the arrow points to it; tap the arrow itself to show it on the map.',
'🆘 استغاثة SOS':'🆘 SOS',
'زرّ الاستغاثة يرسل رسالتك بنفسه عند ضغط الزر — رسالة واحدة مبنية كاملة بموقعك الحي. لا يُرسل شيء أبدًا بدون إذنك.':'The SOS button sends your message itself when the button is pressed — one message, fully built with your live location. Nothing is ever sent without your permission.',
'📩 افتحها في تطبيق الرسائل':'📩 Open it in the Messages app',
'📩 افتحها في تطبيق الرسائل — إرسال مضمون من هاتفك':'📩 Open it in Messages — sending guaranteed from your phone',
'إلغاء الاستغاثة (اضغط مطوّلًا)':'Cancel SOS (press and hold)','أنا بخير — ألغِ الاستغاثة (اضغط مطوّلًا)':"I'm fine — cancel the SOS (press and hold)",
'اضغط زر «أنا بخير» في الأعلى متى أردت إرسال رسالة الطمأنينة بنفسك — لا تُرسَل إلا بإذنك.':'Press the "I am fine" button above whenever you want to send the all-clear yourself — it is sent only with your permission.',
'🔴 مُسلَّحة — أراقب الشبكة… ستطير رسالتك عند أول إشارة تغطية.':'🔴 Armed — watching the network… your message will fly at the first signal of coverage.',
'الضغطة المطوّلة مقصودة — حماية من اللمس العارض في الجيب.':'The long press is intentional — protection against accidental touches in your pocket.',
'الخريطة — تعمل بلا إنترنت':'The map — works with no internet','افتح الخريطة':'Open the map',
'الرئيسية':'Home','الأماكن':'Places','المنارة':'Beacon','الإعداد':'Settings',
'أماكن محفوظة':'Saved places','اضغط أي مكان محفوظ لعرضه على الخريطة.':'Tap any saved place to show it on the map.',
'📌 ثبّت مكاني':'📌 Pin my location','الخريطة دون اتصال':'The offline map',
'أماكنك المحفوظة وموقعك على خريطة منزّلة تعمل في قلب الصحراء.':'Your saved places and your position on a downloaded map that works in the heart of the desert.',
'تظهر فقط المناطق التي نزّلتها. النقطة الزرقاء موقعك، والدبابيس أماكنك المحفوظة. الأسماء بالعربية من بيانات © OpenStreetMap contributors عبر OpenFreeMap · صور الأقمار © Esri':'Only areas you downloaded appear. The blue dot is you; the pins are your saved places. Names from © OpenStreetMap contributors data via OpenFreeMap · Satellite imagery © Esri',
'طرق':'Roads','أقمار':'Satellite','🧭 اتجاهي':'🧭 My heading','◎ موقعي':'◎ My location','⛶ ملء الشاشة':'⛶ Fullscreen','→ عودة إلى الرئيسية':'→ Back to home',
'تنزيل حزمة خرائط':'Download a map pack',
'نزّل وأنت متصل بالإنترنت. إذن الإنترنت في هذا التطبيق للتنزيل وحده — الخريطة نفسها تعمل بلا اتصال.':'Download while you are online. Internet permission in this app is for downloading only — the map itself works offline.',
'مركز الحزمة':'Pack centre','موقعي الحالي':'My current location','النطاق':'Range',
'ابحث عن موقع بالاسم (أي بلد في العالم)':'Search a place by name (any country in the world)','ابحث':'Search',
'أو أدخل إحداثيات أي موقع في العالم (خط العرض، خط الطول)':'Or enter coordinates of any place in the world (latitude, longitude)','استخدم الإحداثيات':'Use coordinates','حذف الإحداثيات':'Delete coordinates','حذف نتائج البحث':'Delete search results',
'٢٥ كم':'25 km','٥٠ كم':'50 km','٥٠٠ كم':'500 km',
'تفاصيل جودة الحزم':'Pack quality details',
'حزمة ٢٥ كم: جودة عالية جدًا في كامل نطاقها، وحجمها نحو ٥٤–٥٩ ميغا.':'The 25 km pack: very high quality across its whole range, about 54–59 MB.',
'حزمة ٥٠ كم: جودة عالية حتى ٥٠ كم، وحجمها نحو ١٦٩–١٨٣ ميغا.':'The 50 km pack: high quality to 50 km, about 169–183 MB.',
'حزمة ٥٠٠ كم: جودة عالية حتى ٥٠ كم، ومتوسطة حتى ٣٠٠ كم، وعامة حتى ٥٠٠ كم، وحجمها نحو ١٩٠–٢٥٩ ميغا.':'The 500 km pack: high quality to 50 km, medium to 300 km, general to 500 km, about 190–259 MB.',
'نزّل الحزمة (طرق متجهية + أقمار — أسماء الأماكن بلغة التطبيق)':'Download the pack (vector roads + satellite — place names in the app language)',
'إيقاف التنزيل (يبقى ما نزل)':'Stop download (keep what arrived)','إلغاء التنزيل (حذف ما نزل)':'Cancel download (delete what arrived)',
'حزمي المنزّلة':'My downloaded packs','اضغط الحزمة لمعاينة موقعها على الخريطة — معاينة فقط، لا يتغيّر موقعك ولا هدفك.':'Tap a pack to preview its place on the map — preview only; your location and target do not change.','إيقاف التحديث':'Stop update',
'مسح كل الخرائط المنزّلة':'Erase all downloaded maps','منارة وبطاقة هوية':'Beacon & ID card',
'المنارة: صوت إنذار ووميض شاشة يدلّ المنقذين عليك في الظلام. وبطاقة الهوية تحمل اسمك وآخر موقع معروف لمن يجد هاتفك.':'The beacon: an alarm sound and a flashing screen to guide rescuers to you in the dark. The ID card carries your name and last known location for whoever finds your phone.',
'تشغيل المنارة':'Start the beacon','إيقاف المنارة':'Stop the beacon',
'اسمك':'Your name','أرقام الاستغاثة (حتى ٣، واحد في كل سطر)':'SOS numbers (up to 3, one per line)',
'نص الرسالة — المتغيرات: {name} {loc} {bat} {time}':'Message text — variables: {name} {loc} {bat} {time}',
'نص رسالة الطمأنينة':'The "I am fine" message text',
'اكتب اسمك ورقم الهاتف فقط، والباقي — موقعك وبطاريتك والوقت — يُكتب تلقائيًا عند ضغط زر الاستغاثة.':'Write only your name and the phone number; the rest — your location, battery and the time — is written automatically when you press the SOS button.',
'✅ تأكّد وصول رسالة الاستغاثة إلى هاتف المستقبِل (تقرير تسليم من الشبكة).':"✅ Confirm the SOS message reached the recipient's phone (a delivery report from the network).",
'حفظ الإعداد':'Save settings','مستودع المشروع على GitHub':'Project repository on GitHub','📋 نسخ الرابط':'📋 Copy link','إعادة الضبط — مسح ما كتبتُه بيدي':'Reset — erase what I wrote by hand',
'كل شيء يُحفَظ على هاتفك فقط. لا حسابات ولا خوادم ولا إنترنت.':'Everything is stored on your phone only. No accounts, no servers, no internet.',
'عند حذف التطبيق: فعّل «الاحتفاظ ببيانات التطبيق» في نافذة الحذف، فتبقى حزمك المنزّلة وأماكنك المحفوظة وإعدادك كما هي عند إعادة التنزيل.':'When uninstalling the app: turn on “Keep app data” in the uninstall dialog, and your downloaded packs, saved places and settings will be exactly as they were when you reinstall.',
'✅ أنا بخير — ألغِ الاستغاثة':'✅ I am fine — cancel the SOS',
'🎯 وضع صيد الإشارة — امشِ واتبع القوة':'🎯 Signal hunt mode — walk and follow the strength',
'2G — شبكة الاستغاثة':'2G — the SOS network',
'الصيد يحتاج حركة: امشِ ١٠–٢٠ مترًا في اتجاه، وراقب المؤشّر، ثم جرّب اتجاهًا آخر وقارن.':'Hunting needs movement: walk 10–20 metres in one direction, watch the indicator, then try another direction and compare.',
'أفضل نقطة في هذا الصيد: —':'Best point in this hunt: —','أرني الأفضل على الخريطة':'Show me the best on the map','✕ إنهاء الصيد':'✕ End the hunt',
'خريطة الإشارات':'Signal map','خرائط طرق + صور أقمار — تُنزَّل مرة واحدة ثم تعمل بلا إنترنت أبدًا.':'Road maps + satellite imagery — downloaded once, then they work with no internet, ever.',
'لا خرائط منزّلة بعد.':'No downloaded maps yet.','تنزيل حزمة':'Download a pack',
'ابدأ المشي…':'Start walking…','ثبّت مكاني':'Pin my location','حزمة خرائط للتحميل':'A map pack to download',
'٥ د':'5 min','١٠ د':'10 min','١٥ د':'15 min','٣٠ د':'30 min','٥ د ▾':'5 min ▾',
'المؤشّر يقارن قوة آخر ثوانٍ بما قبلها على الشبكة المختارة وحدها. يقودك إلى نقطة تعمل فيها الإشارة — لا إلى البرج نفسه. القوة تتذبذب ±٥ dBm طبيعيًا، فاعتمد اتجاه المؤشّر عبر خطوات، لا قراءة واحدة.':'The indicator compares the last few seconds with what came before, on the chosen network only. It leads you to a point where the signal works — not to the tower itself. Strength naturally fluctuates ±5 dBm, so trust the indicator across steps, not a single reading.',
'حين يعمل، يهتزّ هاتفك ويصلك إشعار عند عودة الإشارة بعد انقطاع — وعند ظهور خلية لم يرها هاتفك من قبل تُسجَّل «خلية جديدة» في الإشارات — على أن يكون التطبيق نشطًا في الخلفية.':'When on, your phone vibrates and a notification reaches you when signal returns after an outage — and when a cell your phone has never seen before appears, it is recorded as a \'new cell\' in the signals — as long as the app is active in the background.'
};
function applyStaticLang(){
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>{
    const p=n.parentElement;if(!p)return NodeFilter.FILTER_REJECT;
    if(p.closest('[data-nolang]'))return NodeFilter.FILTER_REJECT;
    if(p.closest('#appFooter'))return NodeFilter.FILTER_REJECT;
    if(p.tagName==='SCRIPT'||p.tagName==='STYLE')return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT;}});
  const nodes=[];while(w.nextNode())nodes.push(w.currentNode);
  nodes.forEach(n=>{
    if(n.__ar===undefined)n.__ar=n.nodeValue;
    const ar=n.__ar,t=ar.trim();
    if(uiLang==='en'){if(AR2EN[t])n.nodeValue=ar.replace(t,AR2EN[t])}
    else n.nodeValue=ar;
  });
  document.querySelectorAll('[data-ph-ar]').forEach(el=>{el.placeholder=uiLang==='en'?el.dataset.phEn:el.dataset.phAr});
  document.title=uiLang==='en'?'The Guardian':'الحارس';
}
/* 1.210: the footer is painted from parts (name + APP_VERSION + slogan)
   instead of one whole-string dict key — the key had been stale since
   1.143, so the exact-match walker missed it at every version bump and
   the footer never translated. The walker skips #appFooter (above) and
   footerPaint owns its text in both languages. */
const APP_VERSION='1.360';
function footerPaint(){const f=$('appFooter');if(f)f.textContent=L('الحارس ','The Guardian ')+APP_VERSION+L(' — مشروع مجاني لكل إنسان، في كل بلد.',' — a free project for every human, in every country.')}
function localizeStyle(st){
  if(uiLang!=='en'||!st)return st;
  const c=JSON.parse(JSON.stringify(st));
  (c.layers||[]).forEach(ly=>{const tf=ly.layout&&ly.layout['text-field'];
    if(Array.isArray(tf)&&tf[0]==='coalesce')ly.layout['text-field']=['coalesce',['get','name_en'],['get','name'],['get','name:nonlatin'],['get','name:ar']];});
  return c;
}
/* 1.212 (Hilal's field report, 2026-11-29): a place pinned with no typed
   name gets the auto-name L('مكاني — ','My place — ')+HH:MM at BOTH pin
   sites (btnAddPlace, btnPinHere — the pad there is padStart(2,'0'), so
   the stored form is always «مكاني — 10:15» / "My place — 09:05"). That
   generated name was then STORED as a literal, so switching the UI
   language never revisited it: a place pinned in Arabic kept its Arabic
   name in the English UI (his screenshot: «مكاني — 10:15» on the newest-
   pinned card). On every language switch, rewrite stored names that
   match the auto-default pattern EXACTLY (nothing else — a name he typed
   or renamed, even one merely starting with «مكاني», is his own words
   and is never touched), preserving the HH:MM suffix byte-for-byte.
   Idempotent, and AR→EN→AR returns the original string exactly.
   Every name display reads state.places live (renderHome, renderJourney,
   renderPlaces' target menu, arrowTargetObj, renderMapPlaces popups),
   and neither journeyPin nor navTarget caches a name (coords only), so
   persisting the rewrite here re-names the place everywhere at once. */
const AUTO_PLACE_NAME_RE=/^(?:مكاني|My place) — (\d{2}:\d{2})$/;
/* 1.239 (Hilal's order, 2026-12-16): every saved place carries its
   save date+time fixed beside it, and renaming touches the place name
   ONLY — never the date/time. New pins store savedAt (epoch ms) at
   both pin sites. Old places have no stored date: show honestly what
   exists — an auto-named pin's HH:MM is its save time (date not
   stored), a typed-name pin has neither. Renaming an old auto-named
   pin first preserves its HH:MM as savedTimeOnly so the time survives
   the new name. */
function placeSavedLabel(p){
  if(p&&isFinite(p.savedAt)&&p.savedAt>0){
    const d=new Date(p.savedAt),pad=n=>(''+n).padStart(2,'0');
    return '\u2066'+d.getFullYear()+'/'+pad(d.getMonth()+1)+'/'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes())+'\u2069';
  }
  const t=p&&(p.savedTimeOnly||((p.name||'').match(AUTO_PLACE_NAME_RE)||[])[1]);
  if(t)return '\u2066'+t+'\u2069'+L(' — التاريخ غير مخزن',' — date not stored');
  return L('التاريخ غير مخزن','Date not stored');
}
function preservePlaceTime(p){
  if(!p||p.savedAt||p.savedTimeOnly)return;
  const m=(p.name||'').match(AUTO_PLACE_NAME_RE);
  if(m)p.savedTimeOnly=m[1];
}
function relocalizePlaceNames(){
  /* 1.240 (Hilal's order): the auto name is «مكاني» ONLY — no time in
     the name; the time lives once, fixed with the date, in the saved
     line. Old auto names «مكاني — HH:MM» are migrated: HH:MM moves to
     savedTimeOnly when no savedAt exists, name becomes plain. */
  const pl=state.places||[];let changed=false;
  pl.forEach(p=>{if(!p||typeof p.name!=='string')return;
    const m=p.name.match(AUTO_PLACE_NAME_RE);
    if(m){if(!p.savedAt&&!p.savedTimeOnly)p.savedTimeOnly=m[1];
      const nn=L('مكاني','My place');if(nn!==p.name){p.name=nn;changed=true}}
    else if(p.name==='مكاني'||p.name==='My place'){
      const nn=L('مكاني','My place');if(nn!==p.name){p.name=nn;changed=true}}});
  if(changed){GN&&GN.savePlaces(JSON.stringify(pl));state.places=pl}
  return changed;
}
/* 1.288 (Hilal's choice: speed the home page opening): the pack work
   setLang used to run synchronously at boot — renderPacks (native
   listPacks walks the whole tiles tree for its size) and
   refreshPackEst (native packInfo stat-checks every tile of the
   default 500 km pack, ~8.6k files) — sat on the first-paint path
   for a hidden map page. On the boot call only, that work is deferred
   to just after the first painted frame; every later language switch
   runs it immediately as before. Guarded so boot + a restored paused
   download queue it once, not twice. */
let _booted=false,_booting=false,_packWorkQueued=false,_packWorkDone=false;
function deferPackWork(){
  /* 1.297 (Hilal: map opening takes seconds): this ran on EVERY map
     open — renderPacks walks the whole tiles tree and packInfo
     stat-checks ~47k tile files, on the JS thread, double-rAF after
     the tap, exactly while the map tiles were trying to paint.
     Boot already queues it once; later changes (download done,
     language switch) repaint packs directly at their own sites.
     Once per session is enough. */
  if(_packWorkQueued||_packWorkDone)return;_packWorkQueued=true;
  const run=()=>{_packWorkQueued=false;_packWorkDone=true;try{renderPacks()}catch(e){}try{fillPackCenters();refreshPackEst()}catch(e){}try{paintPackResume()}catch(e){}};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>requestAnimationFrame(run));
  else setTimeout(run,0);
}
function setLang(l){
  uiLang=l;try{localStorage.setItem('uiLang',l)}catch(e){}
  document.documentElement.lang=l;document.documentElement.dir=(l==='en'?'ltr':'rtl');
  if(GN&&GN.setUiLang)GN.setUiLang(l);
  const bl=$('btnLang');if(bl)bl.textContent=(l==='en'?'🌐 عربي':'🌐 English');
  const ta=$('tickAr'),te=$('tickEn');
  if(ta)ta.style.visibility=l==='ar'?'visible':'hidden';
  if(te)te.style.visibility=l==='en'?'visible':'hidden';
  applyStaticLang();
  // 1.140: refill the setup fields too — fillSetup runs only once per
  // session, so after a language switch the template fields kept
  // showing the previous language's default (Hilal's report). The
  // native side already returns the current language's template;
  // a custom text is returned unchanged in both languages, so
  // refilling never loses his own words.
  setupFilled=false;
  const boot=!_booted;_booted=true;_booting=boot;
  // 1.288: boot already ran refresh() once before this initial call
  // (Arabic, the static language); setLang('ar') no longer repeats the
  // whole bridge+render pass. English boot still refreshes to repaint
  // dynamic texts in English. Setup fields were filled by that first
  // refresh, so keep setupFilled true instead of refilling at 2.5 s.
  if(boot&&l==='ar'){if(state.name!==undefined||state.template!==undefined)setupFilled=true}
  else try{refresh()}catch(e){}
  // 1.212: refresh() has just reloaded the authoritative places from the
  // native store — re-name auto-default pins into the new language,
  // persist, and repaint the name-bearing views refresh() already drew
  // with the old names (the target menu's change-signature includes the
  // names, so renderPlaces rebuilds it; map popups are rebuilt too).
  try{if(relocalizePlaceNames()){renderPlaces();renderHome();renderJourney();try{renderMapPlaces()}catch(_){}try{renderArrow();renderHomeArrow()}catch(_){}}}catch(e){}
  if(boot)deferPackWork();else try{renderPacks()}catch(e){}
  try{paintPackToggle()}catch(e){}
  try{paintPlacesToggle()}catch(e){}
  try{paintReturnToggle()}catch(e){} // 1.250
  try{salawatPaint()}catch(e){}
  try{discoveryPaint()}catch(e){}
  try{footerPaint()}catch(e){}
  try{renderLocStatus()}catch(e){}
  if(!boot)try{fillPackCenters();refreshPackEst()}catch(e){}
  // 1.229 (Hilal's report): search/coords/name/delete texts are dynamic
  // state, not static nodes — repaint their messages in the new language
  // and re-fetch place names in it (interim display is coordinates only,
  // never the previous language's name).
  try{relocalizePackFeature()}catch(e){}
  try{paintPackResume()}catch(e){} // 1.245
  if(typeof mapObj!=='undefined'&&mapObj)try{refreshMapStyle()}catch(e){}
  _booting=false;
}


/* ---------- gauges ---------- */
function buildBars(el){el.innerHTML='';for(let i=0;i<5;i++){const b=document.createElement('i');b.style.height=(7+i*5.5)+'px';el.appendChild(b)}}
buildBars($('bars4'));buildBars($('bars2'));
function words(level,has){if(!has)return L('لا قياس الآن','No reading yet');return[L('شبه معدوم','Almost none'),L('ضعيف','Weak'),L('متوسط','Medium'),L('جيد','Good'),L('ممتاز','Excellent')][level]||'—'}
// 1.84: the age label tells the truth — «فوري» only while the snapshot is
// genuinely fresh (<=30s); after that it is «آخر قياس» with minutes.
function freshTxt(sec){
  if(typeof sec!=='number'||sec<0)return'';
  if(uiLang==='en'){
    if(sec<=30)return' • live reading '+sec+'s ago';
    if(sec<120)return' • last reading '+sec+'s ago';
    return' • last reading '+Math.round(sec/60)+' min ago';
  }
  if(sec<=30)return' • قياس فوري قبل '+sec+' ث';
  if(sec<120)return' • آخر قياس قبل '+sec+' ث';
  return' • آخر قياس قبل '+Math.round(sec/60)+' د';
}
/* 1.83 (Hilal: bars that mirror the phone + honest words): the level is no
   longer Samsung's getLevel() — at -123 dBm it reported 0 while the phone
   showed bars and service worked, so the meter showed all-dim bars and the
   word «شبه معدوم». Our own ladder from the dBm number now drives the green
   bars and the word together, per technology. */
function lvlFor(tech,dbm){
  if(tech==='gsm')return dbm>=-77?4:dbm>=-87?3:dbm>=-97?2:dbm>=-107?1:0;
  if(tech==='wcdma')return dbm>=-85?4:dbm>=-95?3:dbm>=-105?2:dbm>=-115?1:0;
  return dbm>=-95?4:dbm>=-105?3:dbm>=-115?2:dbm>=-127?1:0; // lte + nr (RSRP scale)
}
function gauge(net,obj,otherHas,otherName,tech){
  const bars=$(net==='lte'?'bars4':'bars2'),dbm=$(net==='lte'?'dbm4':'dbm2'),lab=$(net==='lte'?'lab4':'lab2');
  const has=obj&&typeof obj.dbm==='number';
  const lvl=has?lvlFor(tech||(net==='lte'?'lte':'gsm'),obj.dbm):-1;
  [...bars.children].forEach((b,i)=>b.className=has&&i<lvl+1?'on':'');
  dbm.textContent=has?(obj.dbm+' dBm'):'—';
  // One SIM camps on one generation at a time: when the other generation is the
  // camped one, say so instead of a bare "no measurement" (1.35).
  lab.textContent=has?words(lvl,true):(otherHas?L('هاتفك على '+otherName+' الآن','Your phone is on '+otherName+' now'):L('لا قياس الآن','No reading yet'));
}

/* ---------- geo helpers ---------- */
function hav(a,b,c,d){const R=6371000,t=Math.PI/180;const x=(c-a)*t,y=(d-b)*t;const h=Math.sin(x/2)**2+Math.cos(a*t)*Math.cos(c*t)*Math.sin(y/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function brg(a,b,c,d){const t=Math.PI/180;const y=Math.sin((d-b)*t)*Math.cos(c*t);const x=Math.cos(a*t)*Math.sin(c*t)-Math.sin(a*t)*Math.cos(c*t)*Math.cos((d-b)*t);return (Math.atan2(y,x)/t+360)%360}
function fmtDist(m){if(m==null||!isFinite(m))return '—';return m>=1000?(m/1000).toFixed(1)+L(' كم',' km'):Math.round(m)+L(' م',' m')}
/* 1.253 (Hilal's field report): the chip rounded metres to the nearest
   5, so while deviating sideways — where the direct distance grows only
   quadratically — «المتبقّي» sat on one value for a minute. It now counts
   single metres, as he asked («حساب المتر»). */
function chipDist(m){return m<1000?Math.round(m)+L(' م',' m'):(m<10000?(m/1000).toFixed(2)+L(' كم',' km'):fmtDist(m))}
/* 1.217: a saved place's coordinates as paste-ready plain text —
   decimal degrees at 6dp, "lat, lng" (WhatsApp / any maps app).
   Formats the STORED values; nothing is re-measured. */
function fmtCoords(lat,lng){return Number(lat).toFixed(6)+', '+Number(lng).toFixed(6)}
/* 1.235 (Hilal's report): copied pack coordinates looked reversed
   against the pack list. The stored/copied order was always
   "lat, lng", but inside Arabic (RTL) text the two number groups
   render right-to-left, so the pair READ as "lng, lat" — and the
   list showed 5 decimals while the copy carried 6. Display now
   wraps the pair in a left-to-right isolate (U+2066..U+2069) at
   the same 6 decimals as the copy, so what he reads is exactly
   what he copies: latitude first, then longitude. The clipboard
   text itself stays plain "lat, lng" for pasting anywhere. */
function fmtCoordsDisp(lat,lng){return '\u2066'+fmtCoords(lat,lng)+'\u2069'}
/* 1.217: the toast helper the repo-link copy (1.144) already calls —
   it was never defined, so that feedback silently threw. Defined
   once here: a single pill that shows, then fades. The element is
   created at call time, so nothing new sits in index.html. */
let _toastTimer=null;
function toast(msg,ms,variant){
  let t=$('toast');
  if(!t){t=document.createElement('div');t.id='toast';document.body.appendChild(t)}
  /* 1.319 (Hilal's order): the saved-places notice alone keeps the
     same frame, but in transparent white with yellow text inside;
     every other toast resets to the previous dark frame. */
  t.style.cssText='position:fixed;left:50%;bottom:86px;transform:translateX(-50%);'
    +(variant==='savedPlace'
      ?'background:rgba(255,255,255,.18);color:#ffd400;border:1px solid rgba(255,255,255,.65);'
      :'background:rgba(10,15,26,.96);color:#f2e9d8;border:1px solid rgba(232,184,75,.45);')
    +'border-radius:999px;padding:9px 18px;font-size:14px;z-index:999;max-width:88vw;text-align:center;opacity:0;transition:opacity .25s ease;pointer-events:none';
  t.textContent=msg;t.style.opacity='1';
  if(_toastTimer)clearTimeout(_toastTimer);
  /* 1.317: ms is the FULL visible life including the .25 s fade, so a
     2000 ms notice has fully disappeared within two seconds. */
  _toastTimer=setTimeout(()=>{t.style.opacity='0'},ms?Math.max(0,ms-250):2200);
}

/* 1.317 (Hilal's order): deleting a pack must never delete a saved
   place that belongs to it, nor remove it from «العودة إلى مكان
   مثبّت» — the place stays in both lists until this place's pack is
   downloaded again. Pressing such a place in either list (saved
   places, return to a pinned place) shows the notice «نزّل حزمة هذا
   المكان», gone within two seconds, instead of opening a map with
   no tiles for it. A place counts as covered when ANY downloaded
   pack reaches it (centre within its radius), so a 500 km pack
   still covers the place after a 25 km pack is deleted. Pack
   deletion itself never touches places (1.316 identity deletion
   removes only the pack record and its own tiles). */
let _packsCache=null;
function placePackCovered(p){
  if(!p||!isFinite(p.lat)||!isFinite(p.lng))return true;
  if(_packsCache==null){
    if(!GN||!GN.listPacks)return true; // no native bridge: never block
    try{_packsCache=JSON.parse(GN.listPacks()).packs||[]}catch(e){return true}
  }
  return _packsCache.some(pk=>pk&&isFinite(pk.lat)&&isFinite(pk.lng)&&isFinite(pk.radiusKm)
    &&hav(p.lat,p.lng,pk.lat,pk.lng)<=pk.radiusKm*1000);
}
function openPlaceOrNotice(p,fromSavedPlaces){
  if(placePackCovered(p)){unhidePlace(p);openMapAt(p.lat,p.lng);return true}
  /* 1.319: saved places alone say «انسخ الإحداثية ونزّل الحزمة» in
     the transparent-white/yellow frame; the return list keeps the
     previous «نزّل حزمة هذا المكان» notice exactly as it was. */
  if(fromSavedPlaces)toast(L('انسخ الإحداثية ونزّل الحزمة','Copy the coordinate and download the pack'),2000,'savedPlace');
  else toast(L('نزّل حزمة هذا المكان','Download this place’s pack'),2000);
  return false;
}

/* ---------- places & arrow ---------- */
/* 1.242 (Hilal): the saved-places hide box keeps the LAST TWO saved
   places visible and hides only those before them; «إظهار» restores
   all. Declared here so renderHome re-applies it on every rebuild
   (location fixes rebuild the rows). */
let placesHidden=false;
function renderHome(){
  const pl=state.places||[];const hp=$('homePlaces');
  if(hp&&!placeEditOpen){
    if(!pl.length)hp.innerHTML='<p class="dim">'+L('لا أماكن بعد — ثبّت أماكنك من تبويب «الأماكن» فتظهر هنا.','No places yet — pin your places from the Places tab and they will appear here.')+'</p>';
    else{hp.innerHTML='';pl.forEach((p,i)=>{const d=document.createElement('div');d.className='placeRow'+((placesHidden&&i<pl.length-2)?' hidden':'');const dist=myLoc?fmtDist(hav(myLoc.lat,myLoc.lng,p.lat,p.lng)):'';d.innerHTML='<span>📍 <b>'+p.name+'</b> <span class="dim">'+dist+'</span><br><span class="dim">'+placeSavedLabel(p)+'</span></span>';
    d.onclick=e=>{if(e.target.tagName==='BUTTON'||e.target.tagName==='INPUT')return;openPlaceOrNotice(p,true)}; // 1.319: saved places => «انسخ الإحداثية ونزّل الحزمة», transparent-white frame, yellow text
    /* 1.189 (Hilal): Saved Places on the Home page is the one home of
       renaming and deletion — every place is managed here, the newest
       pin included. The map itself can only hide (see renderMapPlaces). */
    const ren=document.createElement('button');ren.textContent=L('تسمية','Rename');ren.className='ren';
    ren.onclick=()=>{placeEditOpen=true;
      const inp=document.createElement('input');inp.className='inp';inp.value=p.name;
      const save=document.createElement('button');save.textContent=L('حفظ','Save');save.className='ren';
      d.innerHTML='';d.appendChild(inp);d.appendChild(save);inp.focus();inp.select();
      save.onclick=()=>{placeEditOpen=false;const nn=inp.value.trim();if(nn&&nn!==p.name){preservePlaceTime(p);p.name=nn;GN&&GN.savePlaces(JSON.stringify(pl));state.places=pl;try{renderMapPlaces()}catch(_){}}renderPlaces();renderArrow()};
    };
    const del=document.createElement('button');del.textContent=L('حذف','Delete');
    del.onclick=()=>{pl.splice(i,1);GN&&GN.savePlaces(JSON.stringify(pl));state.places=pl;renderPlaces();renderArrow()};
    /* 1.217 (Hilal): copy this place's pin coordinates, paste-ready. */
    const cpy=document.createElement('button');cpy.textContent=L('نسخ الإحداثيات','Copy coordinates');cpy.className='ren';
    cpy.onclick=()=>{if(GN&&GN.copyText)GN.copyText(fmtCoords(p.lat,p.lng));toast(L('نُسخت إحداثيات {name}','Coordinates of {name} copied').replace('{name}',p.name))};
    d.appendChild(ren);d.appendChild(del);d.appendChild(cpy);hp.appendChild(d)})}
  }
  renderHomeArrow();
}
function renderHomeArrow(){
  const g=$('homeArrowGlyph'),tEl=$('homeArrowText');if(!g||!tEl)return;
  const pl=state.places||[];
  let t=null;try{t=arrowTargetObj()}catch(_){}
  if(!t&&!pl.length){g.style.opacity=.3;tEl.textContent=L('أضف مكانًا محفوظًا أولًا','Add a saved place first');return}
  if(startedOver){g.style.opacity=.3;tEl.textContent=L('بدأت من جديد — اختر مكانًا للعودة إليه','Started over — choose a place to return to');return}
  if(!myLoc){g.style.opacity=.3;tEl.textContent=L('بانتظار موقعك…','Waiting for your location…');return}
  let name,bd,b;
  if(t){name=t.label;bd=hav(myLoc.lat,myLoc.lng,t.lat,t.lng);b=brg(myLoc.lat,myLoc.lng,t.lat,t.lng)}
  else{/* 1.156 (Hilal's field discovery, 2026-11-24): skip the pin he is
     standing on (<=30 m) when another place exists. He would pin a
     destination, walk back to his start pin, and the auto arrow kept
     pointing at the START pin under his feet while nothing pointed at the
     destination pin. The signal picker already had this "you are here"
     skip; places now have it too. */
    let best=null,near=pl[0],nd2=1e18;bd=1e18;pl.forEach(p=>{const d=hav(myLoc.lat,myLoc.lng,p.lat,p.lng);if(d<nd2){nd2=d;near=p}if(d>30&&d<bd){bd=d;best=p}});if(!best){best=near;bd=nd2}name=best.name;b=brg(myLoc.lat,myLoc.lng,best.lat,best.lng)}
  const _ph=phoneHeading();const rel=_ph==null?b:b-_ph;
  g.style.opacity=1;g.style.transform='rotate('+(rel-90)+'deg)';
  tEl.textContent=L('العودة إلى: ','Back to: ')+name+' • '+fmtDist(bd);
}
let _selSig='';let placeEditOpen=false;
function renderPlaces(){
  renderHome();renderJourney();
  if(placeEditOpen)return;
  const pl=state.places||[];
  const sel=$('arrowTarget');
  // 1.96: rebuild the target menu ONLY when its options truly change, and
  // never while it is open — rebuilding it every refresh/location fix made
  // the open menu flicker (Hilal's report, 2026-11-23).
  const sig=pl.map(p=>p.name).join('|')+'#'+((state.whispers||[]).length?1:0)+'#'+uiLang;
  if(sig!==_selSig&&document.activeElement!==sel){
    _selSig=sig;
    const cur=sel.value;
    sel.innerHTML='<option value="">'+L('— اختر هدف العودة —','— Choose a return target —')+'</option>';
    pl.forEach((p,i)=>{const o=document.createElement('option');o.value='p'+i;o.textContent='📍 '+p.name;sel.appendChild(o)});
    if((state.whispers||[]).length){const o=document.createElement('option');o.value='w';o.textContent=L('📶 أقرب إشارة معروفة','📶 Nearest known signal');sel.appendChild(o)}
    if(cur)sel.value=cur;
  }
  /* 1.190 (Hilal, correcting 1.189): NO places list on this page at
     all — nothing may sit above the pin box. The newest pin lives
     in its card below («المكان المثبّت الجديد», renderJourney);
     every earlier pin is an ordinary saved place: it shows on the
     map and in Saved Places on the Home page, where renaming and
     deletion live. This function now only keeps the hidden
     return-target menu in sync and re-renders Home + Journey. */
}
function arrowTargetObj(){
  const v=$('arrowTarget').value;
  if(v==='w'){
    if(!myLoc||!(state.whispers||[]).length)return null;
    let best=null,bd=1e18,near=null,nd=1e18;
    state.whispers.forEach(w=>{const d=hav(myLoc.lat,myLoc.lng,w.lat,w.lng);
      if(d<nd){nd=d;near=w}
      if(d>=30&&d<bd){bd=d;best=w}});
    const pick=best||near;
    return pick?{lat:pick.lat,lng:pick.lng,kind:'w',here:!best,
      label:L('أقرب إشارة (','Nearest signal (')+(pick.net||'')+' '+(pick.dbm||'')+'dBm)'}:null;
  }
  if(v&&v[0]==='p'){const p=(state.places||[])[+v.slice(1)];if(p)return{lat:p.lat,lng:p.lng,label:p.name}}
  return null;
}
function renderArrow(){
  const t=arrowTargetObj(),g=$('arrowGlyph'),dEl=$('arrowDist');
  if(!g||!dEl)return; // 1.154: the places-page arrow card no longer exists
  if(!t){g.style.opacity=.3;dEl.textContent='—';return}
  if(!myLoc){g.style.opacity=.3;dEl.textContent=L('بانتظار موقعك…','Waiting for your location…');return}
  const d=hav(myLoc.lat,myLoc.lng,t.lat,t.lng),b=brg(myLoc.lat,myLoc.lng,t.lat,t.lng);
  const _ph=phoneHeading();const rel=_ph==null?b:b-_ph;
  g.style.opacity=1;g.style.transform='rotate('+(rel-90)+'deg)';
  dEl.textContent=t.label+' • '+(t.here?L('أنت عندها الآن — على بُعد '+fmtDist(d)+' فقط','You are there now — only '+fmtDist(d)+' away'):fmtDist(d));
}
$('arrowTarget').addEventListener('change',()=>{startedOver=false;renderArrow();renderHomeArrow()});
/* Return-target two windows (1.116, Hilal's design): «البدء من جديد»
   wipes the current target and stops guidance entirely; «العودة إلى
   مكان مثبّت» unfolds the saved places — rendered live from state, so
   renamed places appear under their NEW names — and a tap makes one
   the target. The old <select> stays hidden as the value store. */
let returnListOpen=false,_retSig='',startedOver=false;
/* 1.250 (Hilal): same foggy-yellow hide/show box in «العودة إلى مكان
   مثبّت» as in packs/saved places — hiding keeps the LAST TWO places
   visible (the signal chip is not a place and stays), «إظهار» restores
   all. Display only; places themselves untouched. */
let returnHidden=false;
function paintReturnToggle(){
  const b=$('btnToggleReturn');if(!b)return;
  b.textContent=returnHidden?L('إظهار','Show'):L('إخفاء','Hide');
}
function toggleReturnHidden(){returnHidden=!returnHidden;paintReturnToggle();renderReturnLists();return returnHidden}
function renderReturnLists(){
  const pl=state.places||[],sel=$('arrowTarget');
  const sig=(returnListOpen?'1':'0')+(returnHidden?'H':'')+'#'+(sel?sel.value:'')+'#'+pl.map(p=>p.name+'@'+(myLoc?fmtDist(hav(myLoc.lat,myLoc.lng,p.lat,p.lng)):'')).join('|')+'#'+((state.whispers||[]).length?1:0)+'#'+uiLang;
  if(sig===_retSig)return;_retSig=sig;
  [$('returnList'),$('homeReturnList')].forEach(box=>{
    if(!box)return;
    box.style.display=returnListOpen?'block':'none';
    box.innerHTML='';
    if(!returnListOpen)return;
    if(!pl.length&&!(state.whispers||[]).length){box.innerHTML='<p class="dim">'+L('لا أماكن مثبّتة بعد — ثبّت مكانك أولًا من تبويب «الأماكن».','No pinned places yet — pin your place first from the Places tab.')+'</p>';return}
    const mk=(label,dist,val,hideRow)=>{
      const d=document.createElement('div');d.className='placeRow retChip'+(sel&&sel.value===val?' sel':'')+(hideRow?' hidden':'');
      d.innerHTML='<span>'+label+' <span class="dim">'+dist+'</span></span>';
      d.onclick=()=>{if(sel)sel.value=val;startedOver=false;renderArrow();renderHomeArrow();
        if(val==='w'){const t=arrowTargetObj();if(t)openMapAt(t.lat,t.lng,'w');else openMap()}
        else{const p=pl[+val.slice(1)];if(p)openPlaceOrNotice(p)} // 1.317: same notice in «العودة إلى مكان مثبّت»
        renderReturnLists()};
      box.appendChild(d);
    };
    pl.forEach((p,i)=>mk('📍 <b>'+p.name+'</b>',myLoc?fmtDist(hav(myLoc.lat,myLoc.lng,p.lat,p.lng)):'','p'+i,returnHidden&&i<pl.length-2)); // 1.250: last two places never hidden
    if((state.whispers||[]).length)mk(L('📶 <b>أقرب إشارة معروفة</b>','📶 <b>Nearest known signal</b>'),'','w');
  });
}
/* 1.189 (Hilal): the «البدء من جديد» button is deleted — it only threw
   him to the map without the zero counter, so it earned nothing. The
   startedOver flag remains declared (always false now) for the arrow
   renderers that read it. */
[['btnReturnPickH',()=>{returnListOpen=!returnListOpen;renderReturnLists()}],
 ['btnToggleReturn',()=>{toggleReturnHidden()}]
].forEach(([id,fn])=>{const b=$(id);if(b)b.onclick=fn});
/* 1.318 (Hilal's order): the newest pinned place («المكان المثبّت
   الجديد») shows the same «نزّل حزمة هذا المكان» notice, gone within
   two seconds, when no downloaded pack covers it — like saved places
   and the return list (1.317). The journey starts only when covered. */
const jpEl=$('journeyPlace');if(jpEl)jpEl.onclick=()=>{const pl=state.places||[];if(!pl.length)return;const p=pl[pl.length-1];if(!placePackCovered(p)){toast(L('نزّل حزمة هذا المكان','Download this place’s pack'),2000);return}journeyPin={lat:p.lat,lng:p.lng};unhidePlace(p);openMapAt(p.lat,p.lng)};
$('homeArrowGlyph').onclick=()=>{if(startedOver){returnListOpen=true;renderReturnLists();return}const t=arrowTargetObj();if(t){openMapAt(t.lat,t.lng,t.kind);return}const p=nearestPlace();if(p)openMapAt(p.lat,p.lng);else openMap()};
$('homeArrowText').onclick=()=>{if(startedOver){returnListOpen=true;renderReturnLists();return}const t=arrowTargetObj();if(t){openMapAt(t.lat,t.lng,t.kind);return}const p=nearestPlace();if(p)openMapAt(p.lat,p.lng);else openMap()};
let headingUp=false,lastBearingApplied=null,courseFix=null,gpsCourse=null,gpsCourseTs=0;
let mapGesturing=false; // 1.265: user pinch/pan/rotate in progress
/* 1.255 (Hilal's correction: the fault is not the arrow, it is the
   MAP's slow response turning with it). The map judged by the GPS
   course for up to 25 s, ignoring his front meanwhile — after he
   turned or deviated the map kept the old direction until the course
   refreshed (>=6 m walked) or expired. Now, as with the arrow colour
   in 1.254: the course rules only while fresh (2.5 s), and a front
   turned >=30 deg away from the course wins at once (a real turn). */
function effHeading(){const ph=phoneHeading();
  if(gpsCourse!=null&&Date.now()-gpsCourseTs<2500){
    if(ph!=null&&Math.abs(((ph-gpsCourse+540)%360)-180)>=30)return ph;
    return gpsCourse}
  return ph}
let azNative=null,azNativeTs=0;
/* 1.265 (Hilal: the map hangs in zoom in/out). The azimuth sensor
   pushes many times a second and every push ran five renderers plus
   applyHeadingUp's setBearing — and setBearing (jumpTo) cancels any
   camera animation in flight, so the +/- zoom ease and pinch zoom
   kept being killed mid-gesture while the renderers saturated the
   frame. Azimuth renders now coalesce into one rAF, and
   applyHeadingUp never touches the bearing while the user is
   gesturing or the map is zooming (below). */
let azRenderPending=false,azDeferred=false;
function scheduleAzRender(){
  /* 1.267 (Hilal: the map is somewhat heavy in zoom in/out). Every
     azimuth push still ran five DOM renderers every frame DURING a
     pinch/button zoom (1.265 only stopped the bearing write), and
     two of them paint pages that are not even visible. While the
     user gestures or the map zooms, azimuth renders defer entirely
     (the latest heading is kept; one render runs at gesture end);
     on the map page only the compass/bearing/pointer paint, off it
     only the home arrow. */
  /* 1.350 (Hilal: map zoom levels are the cause of arrow/line
     instability sometimes; fix it). Proven in code: 1.267 deferred
     EVERY azimuth paint while gesturing/zooming, so at any zoom
     level change (pinch, +/- buttons, flyTo zoom) the judge, arrow
     colour/aim and line froze for the whole zoom, then jumped in
     one frame at zoomend — and a pinch-rotate changed the map
     bearing under a frozen arrow. Now the map page paints live
     during zoom (judge -> arrow -> line against the ACTUAL map
     bearing); only the bearing WRITE still waits (1.265: setBearing
     cancels the zoom). Off the map page paints still defer. */
  const _zoomingNow=()=>(typeof mapGesturing!=='undefined'&&mapGesturing)||(typeof mapObj!=='undefined'&&mapObj&&mapObj.isZooming&&mapObj.isZooming());
  if(_zoomingNow()&&!(typeof curPage!=='undefined'&&curPage==='map')){azDeferred=true;return}
  if(azRenderPending)return;
  const paint=()=>{azRenderPending=false;
    /* 1.277 (Hilal's addition: the dashed line does not appear in
       sitting mode either). renderNavLine only ran on location
       fixes (renderMapUser/updateNav) — sitting, fixes throttle to
       a standstill (1 m min-distance), so a line armed or wiped by
       a style switch while sitting was never uploaded until he
       walked. The azimuth paint runs sitting or walking, so the
       line renders here too; renderNavLine itself is signature-
       gated and uploads geometry only on a real change, so this
       costs nothing per frame. */
    if(typeof curPage!=='undefined'&&curPage==='map'){renderCompass();updatePtr();if(!_zoomingNow())applyHeadingUp();updatePtr();renderNavLine()} /* 1.347: judge first, then map, then arrow re-aims same frame — colour/desired never a frame stale; 1.350: during zoom the bearing write alone waits, judge/arrow/line stay live */
    else{renderArrow();renderHomeArrow()}};
  if(typeof requestAnimationFrame!=='function'){paint();return}
  azRenderPending=true;
  requestAnimationFrame(paint);
}
/* 1.307 (Hilal's video: sitting, phone not moving, the map
   rotates by itself — compass slews 80 -> 216 -> 86 -> 216 deg
   over seconds, ~55-75 deg/s, then settles; magnetic disturbance
   in the rotation-vector fusion, not a real turn, and no
   smoothing can tell it from one). Witness: the game rotation
   vector (gyro+accelerometer, NO magnetometer) pushed natively
   as __onGameAz. It only ever proves RELATIVE rotation. The
   accepted heading may move only as far as the phone truly
   rotated since the anchor (anchor compass + game delta),
   plus a 6 deg tolerance for sensor disagreement; a magnetic
   slew with the phone still is capped at that 6 deg and returns
   when the compass does. A real turn sitting or walking moves
   the game azimuth with the compass, so Hilal's rule stands
   untouched: map with the phone front, arrow to the pin counter
   to it. Re-anchor only on a compass stable 1.5 s within 3 deg
   of allowed (legitimate drift). GPS course is NOT a re-anchor
   witness: a noisy 6 m chord can momentarily agree with the
   disturbed compass and would re-anchor onto the disturbance
   (measured in simulation). No game sensor: old raw
   behaviour, nothing worse. */
/*1307 gate start*/
let gameAz=null,gameAzTs=0,headAnchor=null,gameAnchor=null,gatedHeading=null,headStableVal=null,headStableSince=0,gameStableVal=null,gameStableSince=0;
function signedDiff(a,b){return ((a-b+540)%360)-180}
window.__onGameAz=g=>{if(!isFinite(g))return;const now=Date.now();
  if(gameAzTs&&now-gameAzTs>3000&&gatedHeading!=null){headAnchor=gatedHeading;gameAnchor=+g;headStableVal=null}
  if(gameStableVal==null||Math.abs(signedDiff(+g,gameStableVal))>2){gameStableVal=+g;gameStableSince=now}
  gameAz=+g;gameAzTs=now;
  if(headAnchor==null&&gatedHeading!=null){headAnchor=gatedHeading;gameAnchor=gameAz}};
window.__onAz=a=>{if(!isFinite(a))return;const now=Date.now();let use=+a;
  if(gameAz!=null&&now-gameAzTs<3000){
    if(headAnchor==null||gatedHeading==null){headAnchor=use;gameAnchor=gameAz;gatedHeading=use}
    else{
      const allowed=headAnchor+signedDiff(gameAz,gameAnchor);
      const diff=signedDiff(use,allowed);
      if(headStableVal==null||Math.abs(signedDiff(use,headStableVal))>2){headStableVal=use;headStableSince=now}
      if(Math.abs(diff)<=4){gatedHeading=use; /* 1.347: magnetic slew cap 6->4 deg */
        if(Math.abs(diff)<=3&&now-headStableSince>=1500){headAnchor=use;gameAnchor=gameAz}}
      /* 1.308 (Hilal: sitting/walking lost, map does not head
         with the pin — yellow slanted line at 505 m). If the
         anchor itself was taken during a magnetic disturbance,
         the cap held the heading offset forever: compass back
         to true, diff >6 for good, map slanted, arrow yellow
         facing the pin. A compass AND game azimuth both stable
         4.5 s (phone truly still, compass settled — longer than
         any stable stretch in his still-phone video, ~3 s at
         the disturbed value) re-anchors to the settled compass,
         so the map heads with the pin again. A slewing compass
         or a turning phone resets a stability clock and the
         1.307 cap rules exactly as before. */
      else if(now-headStableSince>=4500&&now-gameStableSince>=4500){headAnchor=use;gameAnchor=gameAz;gatedHeading=use}
      else gatedHeading=(allowed+4*Math.sign(diff)+360)%360;
      use=gatedHeading;
    }
  }else gatedHeading=use;
  azNative=use;azNativeTs=now;scheduleAzRender()};
/*1307 gate end*/
/* 1.311 (Hilal's field verdict on 1.310: sitting, return and the
   newest pinned place rotate the map 90 deg, walking is good for
   both, saved places fail sitting AND walking, signals succeed).
   Cause, with the 90 deg as its fingerprint: native azimuth is
   pushed only when it changes by >=1 deg (MainActivity), so a
   phone held still sitting — or walking straight with a steady
   front — sends nothing for seconds, and after 3 s phoneHeading
   fell back to the WebView deviceorientation heading, which sits
   a constant ~90 deg off his phone's true front (proven in the
   field 2026-11-24, see MainActivity 1.155). The judge then read
   a 90 deg deviation: yellow, map turned to the false front.
   Walking with swing kept native pushes fresh, so it succeeded;
   a steady-front walk starved them, so saved places failed
   walking too; signals succeeded on timing. Fix: once the native
   azimuth has arrived it is NEVER replaced — a stale native value
   means the phone has not turned, which is the truth, and on
   resume the sensor re-pushes any real turn. deviceorientation
   remains only for a phone where native never arrives. */
function phoneHeading(){return azNative!=null?azNative:heading}
let calmBeyondSince=0,calmBeyondDir=0,bearingAnim=false,bearingAnimN=0,bearingStepTs=0;
let smHeading=null,smHeadingTs=0;
function bearingRetry(){if(bearingAnim||typeof requestAnimationFrame!=='function')return;
  if(++bearingAnimN>300)return; /* ~5 s of frames, then wait for the next sensor call */
  bearingAnim=true;requestAnimationFrame(()=>{bearingAnim=false;applyHeadingUp();if(typeof updatePtr==='function')updatePtr()})} /* 1.306: arrow re-aims after every bearing frame, sitting or walking */
/* 1.257 (Hilal: another fix first, no revert yet — and his clarification:
   pointing the phone at the pin does not freeze the green arrow, it
   moves and comes back and does not line up with the map). The 1.256
   green lock held the map wherever it happened to be and released
   whenever the heading source alternated (GPS course fresh 2.5 s vs
   course renewed every 6 m walked, then the swinging phone azimuth),
   so map and arrow kept parting. Measured in simulation (walking
   azimuth swing +-28/+-40 deg, GPS course every 6 m): 1.256 map
   travelled 203/1111 deg in 60 s straight at the pin; this travels 0.
   Now the heading is smoothed (circular EMA, tau 1 s, on the 1.255
   effHeading rule) and alignment is judged on the smoothed heading
   with the arrow's own 21/25 deg hysteresis, release only after
   600 ms sustained deviation. While aligned (green) the map's desired
   bearing is the PIN bearing itself: the pin sits up, the green arrow
   points up with it, both fixed together — if the map was left rotated
   it glides back to pin-up in one sweep instead of locking sideways.
   Deadband scales with range/accuracy so pin-bearing noise near the
   pin moves nothing; inside the arrival zone the bearing holds
   exactly. On a sustained real deviation the map turns with him
   toward his smoothed heading, damped (10 deg band, 500 ms proof,
   <=45 deg/s) — one sweep, no oscillation; returning to alignment
   glides it back to pin-up. No target / hidden pin: damped
   smoothed-heading follow, no lock (1.252 rule carries over). */
function applyHeadingUp(){if(!headingUp||!mapObj)return;
  /* 1.305 (Hilal defined the solution himself, literal):
     «الخريطة تدور مع مقدمة الهاتف والسهم يشير إلى اتجاه
     الدبوس عكس دوران الخريطة — هذا هو الحل». So with a
     target armed the map bearing IS the phone front,
     immediately — no travel-witness lag, no corridor lock,
     no sitting freeze, no deviation-number mediation. The
     arrow (updatePtr) aims at the pin bearing against the
     live map bearing in the same frame, counter-rotating
     exactly as the map turns. A light tau 0.12 s smoothing
     only removes sensor jitter; it is not a lag. */
  const phoneFront=!!(navTarget&&typeof navTargetHidden==='function'&&!navTargetHidden()&&phoneHeading()!=null);
  const raw=phoneFront?phoneHeading():effHeading();if(raw==null)return;
  const now=Date.now();
  if(smHeading==null){smHeading=raw;smHeadingTs=now}
  const dtSm=Math.min(0.5,Math.max(0.001,(now-smHeadingTs)/1000));smHeadingTs=now;
  /* 1.301 (Hilal: map rotation lags on deviation, especially to
     the right). Measured on 1.299 walking far: yellow at ~1.7 s
     but the bearing then stopped a full 10 deg short of his
     heading (the far band) and sat there seconds — dev +30
     settled at bearing 20, dev -20 at -8 — so rotation felt
     delayed and unfinished, worse on the side his compass
     reads low. Three lags stacked: this EMA tau 1.0 s, a
     further 500 ms proof, and the 10 deg stop band. While
     deviated (yellow) and truly walking the yellow itself is
     already the sustained proof (1.286), so the heading EMA
     quickens to tau 0.4 s here and, below, proof drops to 0
     and the band to 3 deg, symmetric right/left. Straight
     (green), sitting (1.276 freeze) and no-target follow keep
     tau 1.0 exactly as before. */
  let tauSm=phoneFront?((typeof dispWalking!=='undefined'&&dispWalking)?0.6:0.22):1.0 /* 1.353: sitting tau 0.07->0.22, compass jitter no longer drives map/arrow */ /* 1.349 (Hilal: map rotation response slow heading to pin and deviating; make it coordinated with phone front): sitting front tau 0.15->0.07, walking front tau stays 0.6 (swing input) — desired follows his front at once; swing still cannot rotate map (blend+gate below) */; /* 1.347: walking front tau 0.9->0.6 (desired walking is true travel deviation below, so swing cannot chase) */ /* 1.323: sitting tau 0.35->0.2 (see judge note in updatePtr); walking 0.9 untouched */ /* 1.306: ONE stable phone-front rule, no sitting restriction: tau 0.9 damps compass swing (54-96 deg in his walking video) while a sustained turn still rotates the map. 1.322 (Hilal sitting: direction good, but deviating right the map response/rotation is a little slow): sitting there is no walking swing to damp, so the front smoothing quickens to tau 0.35 only while not walking; walking keeps tau 0.9 exactly as the good 1.312. Same rule, same desired bearing, only the lag differs. Measured: sitting 30 deg turn reaches 90% in 0.48 s (was: never, stopping at 26.9), walking swing travel identical. */
  if(!phoneFront&&navTarget&&typeof ptrGreen!=='undefined'&&!ptrGreen&&
    typeof dispWalking!=='undefined'&&dispWalking){
    /* Fast only while the turn continues the same way; a
       reversal (walking phone swing) is smoothed at tau 2.0
       so the map does not chase the swing — measured deviated
       swing travel 327 deg/35 s with this + the err-dependent
       step below, vs 1290 for plain tau 0.4 (control 114;
       1.286 swing harness 645 vs its 600 bound, mean on heading). */
    const eR=((raw-smHeading+540)%360)-180;
    if(Math.abs(eR)>5){
      if(applyHeadingUp._smDir&&Math.sign(eR)!==applyHeadingUp._smDir){
        /* sustained reversal only: brief course-noise sign
           flips on a shallow deviation must not slow the EMA */
        if(!applyHeadingUp._smRevSince)applyHeadingUp._smRevSince=now;
        tauSm=(now-applyHeadingUp._smRevSince>=400)?2.0:0.4;
      }else{tauSm=0.4;applyHeadingUp._smDir=Math.sign(eR);applyHeadingUp._smRevSince=0}
    }else tauSm=0.4;
  }
  smHeading=(smHeading+(((raw-smHeading+540)%360)-180)*(1-Math.exp(-dtSm/tauSm))+360)%360;
  /* 1.265: never setBearing during a user gesture or a zoom — it
     cancels the zoom animation/gesture (the zoom hang). Retry on
     the next frame; the gesture-end handlers also re-apply. */
  if((typeof mapGesturing!=='undefined'&&mapGesturing)||(mapObj.isZooming&&mapObj.isZooming())){
    /* 1.350: no bearingRetry spin during zoom — it re-ran this whole
       function every frame against the zoom animation (frame
       starvation, the zoom hang returning as a snap at the end).
       The move/zoom/rotate-end handler resyncs once, in order. */
    applyHeadingUp._ts=now;bearingAnimN=0;azDeferred=true;return}
  if(lastBearingApplied==null){lastBearingApplied=raw;applyHeadingUp._tbSm=null;applyHeadingUp._tbKey='';applyHeadingUp._ts=0;try{if(mapObj.setBearing)mapObj.setBearing(raw);else mapObj.easeTo({bearing:raw,duration:150})}catch(e){}if(typeof updatePtr==='function')updatePtr();return} /* 1.306: no ease lag leaving arrow on a stale bearing */
  /* 1.262 (Hilal's field report): near the pin the map did not rotate
     with the arrow to the arrow/pin direction smoothly. Causes: the
     arrival hold below returned for the WHOLE of R=max(20 m,acc), so
     inside ~20 m the bearing never moved at all (the same freeze
     1.260 lifted for the arrow, still holding the map); and under
     100 m the pin-up glide stopped up to 12 deg short at only
     15 deg/s. Now only <=12 m holds exactly (direction meaningless
     on the pin, as 1.260). Near (<100 m) the desired bearing is a
     SMOOTHED pin bearing (circular EMA, tau by range — raw pin
     bearing near the pin is GPS wander and would sway the map), the
     stop band is a few degrees, and the glide is time-based
     (tau 0.35 s, <=45 deg/s) so it sweeps in one smooth motion to
     pin-up — aligned, and also while deviated <45 deg, where the
     arrow still points pinward and the map turning to the pin is
     what he asked for. A hard deviation (>=45 deg) near still turns
     with his smoothed heading, damped. Far behaviour is untouched:
     1.257 straight-at-pin stability and the 21/25 lock judgement
     stand, as do the 1.260/1.261 arrow thresholds. */
  let desired=smHeading,band=10,proof=500,rate=45,near=false;
  if(navTarget&&myLoc&&!navTargetHidden()){
    const ploc=(typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc;
    const dd=hav(ploc.lat,ploc.lng,navTarget.lat,navTarget.lng);
    const acc=(isFinite(+myLoc.acc)&&+myLoc.acc>0)?+myLoc.acc:0;
    /* 1.267 (Hilal's audit order + his own discovery): the <=12 m
       hold meant the map NEVER rotated in the near distance — at
       11 m, zero bearing writes while he walked around the pin
       (simulation: quarter circle at 11 m, map stayed 0 deg while
       the pin bearing swept to 270). The arrow already reflects to
       the pin at <=12 m (1.264); the map now turns with it. Only
       truly on the pin (<=2.5 m, direction meaningless) holds. */
    /* 1.331 (Hilal screenshot, remaining 1 m, compass جنوب غرب
       244 deg: «عندما يكون اتجاه الهاتف للغرب مباشره في وضع
       الدبوس السهم يشير الى جنوب غرب» + his clarification «في
       السابق قمنا بالتعديل بدون وضع دبوس» — the earlier front
       adjustment was without pin mode). Without a pin the map
       rotates with the phone front, so the front arrow sits up;
       in pin mode this <=2.5 m hold froze the map north-up on
       the pin while the 1.327 arrow aimed at the front, so the
       arrow lay south-west across the frozen map instead of
       matching his front. The hold now applies only while
       straight/green (map fixed on the pin path, 1.328);
       deviated/yellow on the pin, the map rotates with the
       (corrected) front exactly as without a pin, and the
       front arrow sits up with it. */
    if(dd<=2.5&&(typeof ptrGreen==='undefined'||ptrGreen)){calmBeyondSince=0;calmBeyondDir=0;bearingAnimN=0;applyHeadingUp._ts=now;return}
    const tb=brg(ploc.lat,ploc.lng,navTarget.lat,navTarget.lng);
    /* 1.273 (Hilal's choice 22:14: «الأخضر بالزاوية فقط بلا
       مترين» — he judged the 2 m rule a failure: far from the pin
       2 m is a tiny angle, so green stayed while he drifted off
       the pin's path). The 2 m rule is DELETED, colour and map
       alike. One angle judge now rules both: straight at the pin
       (ptrGreen, the one deviation number in updatePtr) the map
       holds pin-up fixed; deviated (yellow) the map rotates with
       his smoothed heading, near and far, opposite walk included
       (pin behind him, arrow pointing back). Returning to
       straightness re-earns green and glides the map back pin-up.
       The colour's 10/19 deg hysteresis is the map mode's
       hysteresis too, so the boundary cannot flip-flop. */
    near=dd<100;
    /* 1.276 (Hilal: all works, but sitting with the map directed
       at a pin it moves by itself; he chose the careful fix).
       Cause: sitting, compass wander flips the judge yellow, so
       the desired bearing became the wandering phone heading and
       the map crept after it. Careful fix, stationary only: while
       NOT walking (the proven 1.275 raw-fix detector) and a target
       is armed, the desired bearing is the PIN bearing whether
       green or yellow — the pin sits up and stays, because the
       displayed dot is already frozen sitting (1.275), so the pin
       bearing itself does not wander. The moment real walking is
       detected the 1.275 logic resumes untouched: deviated, the
       map rotates with him; straight, pin-up fixed. No new
       detector, no extra delay beyond the walking detection he
       already approved in 1.275. */
    /* 1.306: no stationary variable — sitting restriction deleted whole. */
    { /* 1.353: pin-base bearing smoothed at every range, so green desired never chases displayed-dot wander far from the pin */
      const key=navTarget.lat+','+navTarget.lng;
      if(applyHeadingUp._tbSm==null||applyHeadingUp._tbKey!==key||
         Math.abs(((tb-applyHeadingUp._tbSm+540)%360)-180)>60){
        applyHeadingUp._tbSm=tb;applyHeadingUp._tbKey=key;applyHeadingUp._tbTs=now}
      const dtTb=Math.min(0.5,Math.max(0.001,(now-(applyHeadingUp._tbTs||now))/1000));
      applyHeadingUp._tbTs=now;
      const tauTb=dd<12?0.9:(dd<25?0.5:(dd<60?0.4:(dd<150?0.5:0.8))); /* 1.267 near; 1.353 far 0.8 */
      applyHeadingUp._tbSm=(applyHeadingUp._tbSm+
        (((tb-applyHeadingUp._tbSm+540)%360)-180)*(1-Math.exp(-dtTb/tauTb))+360)%360;
      band=dd<12?Math.min(6,Math.max(3,Math.atan2(Math.max(acc,4),dd)*180/Math.PI/4))
                :Math.min(3.5,Math.max(1.5,Math.atan2(Math.max(acc,4),dd)*180/Math.PI/6));
      if(typeof ptrGreen!=='undefined'&&ptrGreen){ /* 1.306: sitting restriction removed (Hilal's diagnosis checked: stationary branch froze desired pin-up sitting; phone-front rule below now governs sitting exactly as walking) */
        /* 1.302: corridor lock active — the map holds the anchored
           green line's bearing exactly (band 2 deg), so map, arrow
           and line stay fixed together inside the 1.5 m range. */
        if(typeof ptrLockBrg!=='undefined'&&ptrLockBrg!=null){desired=ptrLockBrg;band=2}
        else desired=applyHeadingUp._tbSm;
        proof=0;rate=60}
      else{desired=applyHeadingUp._tbSm+(typeof ptrDevSigned==='undefined'?(((smHeading-applyHeadingUp._tbSm+540)%360)-180):(ptrDevSigned||0));band=3;proof=0;rate=60}
    }
    if(near){/* desired set above */}
    else if(typeof ptrGreen!=='undefined'&&ptrGreen){ /* 1.306: sitting restriction removed (Hilal's diagnosis checked: stationary branch froze desired pin-up sitting; phone-front rule below now governs sitting exactly as walking) */
      if(typeof ptrLockBrg!=='undefined'&&ptrLockBrg!=null){desired=ptrLockBrg;band=2}
      else{desired=tb;
        band=Math.min(12,Math.max(2.5,Math.atan2(Math.max(acc,4),dd)*180/Math.PI));}
      proof=0;rate=60}
    else{desired=tb+(typeof ptrDevSigned==='undefined'?(((smHeading-tb+540)%360)-180):(ptrDevSigned||0));band=3;proof=0;rate=60}
  }
  if(phoneFront&&navTarget&&myLoc&&!navTargetHidden()){
    /* 1.308 (Hilal: the map does not head with the pin; fix it
       with the green stability — the map heads with the pin
       when straight, sitting and walking). Straight (green,
       the one colour judge) the desired bearing is the PIN
       bearing itself — corridor line if locked, smoothed pin
       bearing near, pin bearing far — so map, arrow and line
       sit up together and phone swing/compass offset cannot
       slant them (walking straight swing: map range 6.7 -> 0
       deg in simulation). Deviated (yellow) his 1.305 rule
       stands untouched: map with the phone front, arrow to
       the pin counter to it, 3 deg band + 600 ms proof. */
    /* 1.347: blended deviation updates green AND yellow while
       walking, so at a real deviation it is already tracking —
       no stale seed, no jump. Front w1 + travel w1, EMA tau
       2.0 s: slow swing (+-35, period ~4.5 s) attenuates to
       ~7 deg, chord noise likewise; constant deviation passes
       whole. Rotation gate below (16/8) keeps swing off the map. */
    {const _mp0=document.getElementById('mePtr');
     const _walk0=(typeof dispWalking!=='undefined'&&dispWalking)||(_mp0&&(_mp0._movingJudge||_mp0._walkEvidence||(_mp0._corrWalkTs&&now-_mp0._corrWalkTs<4000))); /* 1.353 blend keeps tracking through detector dropout */
     if(_walk0){
       const _pb0=(typeof ptrLockBrg!=='undefined'&&ptrLockBrg!=null)?ptrLockBrg
         :(near&&applyHeadingUp._tbSm!=null?applyHeadingUp._tbSm
         :brg(((typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc).lat,((typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc).lng,navTarget.lat,navTarget.lng));
       let _md0=null;
       if(_mp0&&_mp0._mapVec)_md0=Math.atan2(_mp0._mapVec.x,_mp0._mapVec.y)*180/Math.PI;
       if(_mp0&&_mp0._travelLarge&&_mp0._travelDevRaw!=null)_md0=_mp0._travelDevRaw;
       const _fd0=(((smHeading-_pb0+540)%360)-180)*Math.PI/180;
       let _vx0=Math.sin(_fd0),_vy0=Math.cos(_fd0);
       if(_md0!=null){const _mr0=_md0*Math.PI/180;_vx0+=Math.sin(_mr0);_vy0+=Math.cos(_mr0)}
       const _key0=navTarget.lat+','+navTarget.lng;
       if(!applyHeadingUp._devSm||applyHeadingUp._devKey!==_key0){applyHeadingUp._devSm={x:_vx0,y:_vy0};applyHeadingUp._devKey=_key0;applyHeadingUp._devTs=now;applyHeadingUp._rotOn=false}
       const _dt0=Math.min(0.5,Math.max(0.001,(now-(applyHeadingUp._devTs||now))/1000));applyHeadingUp._devTs=now;
       const _a0=1-Math.exp(-_dt0/2.0); /* 1.354 blend tau stays 2.0 (1.354 trial 1.2 let swing in: range 18.9->22.2, slower t90 — reverted; speed from gate/target/glide) */
       applyHeadingUp._devSm.x+=(_vx0-applyHeadingUp._devSm.x)*_a0;
       applyHeadingUp._devSm.y+=(_vy0-applyHeadingUp._devSm.y)*_a0;
     }}
    if(typeof ptrGreen!=='undefined'&&ptrGreen){
      const gloc=(typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc;
      desired=(typeof ptrLockBrg!=='undefined'&&ptrLockBrg!=null)?ptrLockBrg
        :(near&&applyHeadingUp._tbSm!=null?applyHeadingUp._tbSm
        :brg(gloc.lat,gloc.lng,navTarget.lat,navTarget.lng));
      band=near?band:((typeof dispWalking!=='undefined'&&dispWalking)?0.4:0.25);proof=0;rate=90 /* 1.348 green stop band walking 0.8->0.4, sitting 0.6->0.25: map/arrow/line settle closer to true pin-up */; /* 1.347 walking green band 1.2->0.8 */ /* 1.323 (Hilal: more arrow/line accuracy toward the pin): sitting green stop band 1.2->0.6 deg so map/arrow/line settle closer to true pin-up; walking band untouched */
    }else{const _mp=document.getElementById('mePtr');
      /* 1.323 accuracy: sitting, correct the desired bearing by
         the aligned baseline (compass offset learned while
         straight/green) so the map settles on his TRUE front
         and arrow+line sit at the true deviation from it —
         measured final error with an 8 deg offset: 8.6 -> 0.6
         deg. Arrow aim and line endpoints were already exact
         geographically (pin bearing / displayed dot -> pin);
         this fixes their screen angle against his front.
         Walking: no correction, exactly as 1.312. */
      /* 1.328: map rotation proportional to the phone's deviation
         strength, sitting and walking alike: desired bearing =
         pin-path bearing + the signed deviation of the (corrected)
         phone front from that path. Deviation 10 deg rotates the
         map 10 deg off pin-up, 30 -> 30, opposite -> 180; green
         above is deviation 0, map fixed on the pin path. */
      const _walkingNow=(typeof dispWalking!=='undefined'&&dispWalking)||(_mp&&_mp._corrWalkTs&&now-_mp._corrWalkTs<4000);
      const _front=smHeading-((!_walkingNow&&_mp&&_mp._fyBase!=null)?_mp._fyBase:0);
      const _pinBase=(typeof ptrLockBrg!=='undefined'&&ptrLockBrg!=null)?ptrLockBrg
        :(near&&applyHeadingUp._tbSm!=null?applyHeadingUp._tbSm
        :brg(((typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc).lat,((typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc).lng,navTarget.lat,navTarget.lng));
      /* 1.347 (Hilal: direction to the pin unstable, deviates
         right/left then returns, maybe map rotation; sometimes
         not true; green slow). Measured 1.346: slow phone swing
         +-35 on a straight walk travelled the map 198 deg in
         40 s — every yellow flip switched desired to the phone
         FRONT, so the map chased the swing and the arrow swung
         opposite, then both returned. Walking, desired is now
         pin bearing + the TRUE travel deviation (mapVec,
         travel witnesses only, no fast-yellow floor): swing
         moves nothing, a real deviation rotates the map by
         exactly his ground deviation, arrow opposite it, both
         stable. Sitting, desired stays his corrected front
         (1.323/1.328: turning the phone is the deviation).
         Yellow is already sustained proof, so walking proof
         600->0 and band 3->1.5: no second wait. */
      if(_walkingNow){
        const _blend=applyHeadingUp._devSm?Math.atan2(applyHeadingUp._devSm.x,applyHeadingUp._devSm.y)*180/Math.PI:0;
        /* Rotation gate with hysteresis: enter at |blend|>=16,
           leave at <=8 — swing blend peaks ~7 deg and never
           rotates the map; a real deviation rotates by its full
           true angle and returns pin-up on correction. */
        /* 1.349 gate: blend>=12 AND travel witness agrees same-sign
           >=10 — phone swing alone (travel straight) can never open
           it however fast the front smoothing is, while a real
           deviation (front+ground together) opens it in ~1 s. */
        if(Math.abs(_blend)>=14)applyHeadingUp._rotOn=true; /* 1.349 gate 16->14 (swing blend peak ~7, margin kept) */
        else if(Math.abs(_blend)<=10)applyHeadingUp._rotOn=false;
        /* 1.348 final coordination (Hilal: final improvement to
           map rotation with arrow+line in all directions).
           Measured 1.347 all-direction matrix (8 pin bearings x
           deviations, sitting+walking): final bearing/arrow/line
           agreed, but walking rotation reached 90% of a true
           deviation in median 10.7 s — the tau-2.0 blend asymptote
           lagged the travel witness (ptrDevSigned, tau 0.85) that
           already knew the deviation. Once the rotation gate has
           proven a real deviation (rotOn, swing never opens it:
           swing map travel 0 in the matrix), desired moves halfway
           from the blend toward the travel witness when it agrees
           in sign and is ahead — never past it, never on swing.
           Median t90 held 10.6 s with target smoothing + blend>=20 guard (raw target oscillated late and borrowed swing), swing unchanged, arrow=line
           exact same frame as before. */
        /* 1.349 (Hilal: coordinated with phone front): once the
           blend gate has proven a real deviation (swing never
           opens it), desired IS the phone-front deviation from
           the pin path — map turns with his front at once, arrow
           +line counter-rotate to the pin same frame. Travel
           chords (6-12 m windows) no longer pace the rotation. */
        let _devT=(((_front-_pinBase+540)%360)-180);
        /* Smooth the rotation target itself (tau 1.4 s): the raw
           witness-ahead target oscillated late in a dev-20 cell
           (map range 23.7 deg in 10 s); smoothed, the map sweeps
           once and settles, arrow+line counter-rotating with it. */
        if(!applyHeadingUp._rotOn){applyHeadingUp._rotDevSm=null;desired=_pinBase}
        else{
          if(applyHeadingUp._rotDevSm==null||Math.sign(applyHeadingUp._rotDevSm)!==Math.sign(_devT)){applyHeadingUp._rotDevSm=_devT;applyHeadingUp._rotDevTs=now} /* 1.349 seed at proven target, not lagging blend */
          const _dtR=Math.min(0.5,Math.max(0.001,(now-(applyHeadingUp._rotDevTs||now))/1000));applyHeadingUp._rotDevTs=now;
          applyHeadingUp._rotDevSm+=(_devT-applyHeadingUp._rotDevSm)*(1-Math.exp(-_dtR/0.35)); /* 1.349 rotation target tau 1.4->0.35 */
          desired=_pinBase+applyHeadingUp._rotDevSm;
        }
      }else desired=_pinBase+(((_front-_pinBase+540)%360)-180);
      band=_walkingNow?0.75:0.25;proof=0;rate=90 /* 1.348 yellow stop band walking 1.5->0.75, sitting 0.6->0.25 */} /* 1.323: sitting deviated band 1.5->0.6 deg (arrow/line settle on the true deviation, not 1.5 deg short) and no second proof sitting — the colour judge already proved the deviation, a further 250 ms only delayed the map; walking band 3 + proof 600 exactly as 1.312 */ /* 1.308: fast-yellow hold is already sustained proof — map rotates at once, no second 600 ms wait */ /* 1.322: sitting deviated, stop band 3 -> 1.5 deg (the glide stopped a full 3 deg short, the unfinished tail he felt) and proof 600 -> 250 ms; walking keeps band 3 + proof 600 exactly as 1.312, symmetric right/left */ /* 1.306 stable literal phone front, deviated only since 1.308 */
    /* 1.353 (Hilal urgent: arrow, line and map rotation unstable,
       direction not parallel to the pin). Measured on 1.352 trace
       replay: deviated walking WITH phone swing, map range
       51-62 deg and travel ~500 deg/15 s — once the rotation gate
       opened, desired became the phone FRONT deviation (1.349),
       so swing and compass offset drove the map and the arrow
       counter-swung; offset+deviated settled at 47.9 deg for a
       true 30 deg travel deviation. Straight swing with worse
       GPS opened the gate too (map range 53 deg, green 0.81).
       Sitting, tau 0.07 + glide 0.06 chased compass jitter
       (map travel 308 deg/15 s). ONE continuous deviation state
       now drives the bearing, never switching source abruptly:
       green target deviation 0 (pin-up on the smoothed pin
       bearing); yellow walking target is the TRUE travel
       deviation (ptrDevSigned, travel witnesses only — swing
       and compass offset cannot enter); yellow sitting target
       is the baseline-corrected front deviation (turning the
       phone is the deviation sitting, 1.323/1.328 kept). The
       state slews to its target (tau 0.45 walking, 0.3 sitting)
       across green/yellow flips, so a colour flip moves the
       map by the true deviation only, gradually. Arrow aim is
       pin bearing minus live map bearing same frame (1.305),
       exactly parallel to the dashed line; line, arrow and
       pin stay one direction. */
    {const _mp2=document.getElementById('mePtr');
     const _walk2=(typeof dispWalking!=='undefined'&&dispWalking)||(_mp2&&(_mp2._movingJudge||_mp2._walkEvidence||(_mp2._corrWalkTs&&now-_mp2._corrWalkTs<4000))); /* 1.353: detector dropout must not switch map to sitting front rule mid-walk */
     const _pinBase2=(typeof ptrLockBrg!=='undefined'&&ptrLockBrg!=null)?ptrLockBrg
       :(applyHeadingUp._tbSm!=null?applyHeadingUp._tbSm
       :brg(((typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc).lat,((typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc).lng,navTarget.lat,navTarget.lng));
     const _key2=navTarget.lat+','+navTarget.lng;
     if(applyHeadingUp._devBKey!==_key2){applyHeadingUp._devBKey=_key2;applyHeadingUp._devB=0;applyHeadingUp._devBTs=now}
     let _tgtDev=0;
     /* 1.354 trial: rotating while green delayed yellow 3.5->6.4 s and
        moved straight-noise map 0->6.7 deg — reverted; green target 0. */
     if(typeof ptrGreen!=='undefined'&&ptrGreen&&Math.abs(((smHeading-_pinBase2+540)%360)-180)<=65){applyHeadingUp._revLatch=false;applyHeadingUp._revSince=0} /* 1.359 green clears reverse latch only when front truly back; a green flicker mid-reverse cannot drop the latch (rebound) */
     if(!(typeof ptrGreen!=='undefined'&&ptrGreen)){
       if(_walk2){/* gate: blend (front+travel, tau 2) proves a real
           deviation and travel agrees same-sign; swing/noise alone
           never rotates the map, proven deviation rotates by the
           true travel angle only */
         const _blend2=applyHeadingUp._devSm?Math.atan2(applyHeadingUp._devSm.x,applyHeadingUp._devSm.y)*180/Math.PI:0;
         const _blendMag=applyHeadingUp._devSm?Math.hypot(applyHeadingUp._devSm.x,applyHeadingUp._devSm.y):0; /* 1.358 dance guard: front+travel vectors cancelling leave a near-zero blend whose angle spins meaningless (Hilal video: compass steady, map full rotations; trace 507deg/25s) */
         const _frontDev2=((smHeading-_pinBase2+540)%360)-180;
         /* 1.359 (Hilal: reversing so the pin is behind, map/arrow/line
            response delayed with rebound in arrow/line). Measured 1.358
            walking reverse: 11.0 s to 90 deg, 13.2 s to 170 — the
            front+travel blend vector cancels through the turn (tau 2.0),
            its magnitude gate stays shut and the travel chords lag, so
            the target crawled; gate close/reopen then retreated the
            target toward pin-up and back (arrow/line rebound). A front
            deviation past 95 deg sustained 400 ms walking is a real
            turn away (swing peaks ~35, dance case front faces the pin
            so never triggers): latch reverse mode, target is the
            vector-smoothed front deviation (tau 0.55, swing attenuated,
            seam-safe), corrected to the blend once it is reliable and
            agrees. Latch holds until the front truly returns (<=65)
            or green, so the target never retreats mid-reverse. */
         {const _fr=_frontDev2*Math.PI/180;
          if(!applyHeadingUp._frontSm||now-applyHeadingUp._frontSm.ts>1000)applyHeadingUp._frontSm={x:Math.sin(_fr),y:Math.cos(_fr),ts:now}; /* 1.359 stale front seed (green period) reseeds at current front, no lag/rebound */
          const _dtF=Math.min(0.5,Math.max(0,(now-applyHeadingUp._frontSm.ts)/1000));applyHeadingUp._frontSm.ts=now;
          const _aF=1-Math.exp(-_dtF/1.0); /* 1.359 tau 0.55 let hand swing rebound the settled reverse target 16.8 deg; 1.0 attenuates swing, latch+state slew keep promptness */
          applyHeadingUp._frontSm.x+=(Math.sin(_fr)-applyHeadingUp._frontSm.x)*_aF;
          applyHeadingUp._frontSm.y+=(Math.cos(_fr)-applyHeadingUp._frontSm.y)*_aF;
          if(Math.abs(_frontDev2)>=95){if(!applyHeadingUp._revSince)applyHeadingUp._revSince=now;
            if(now-applyHeadingUp._revSince>=400)applyHeadingUp._revLatch=true}
          else applyHeadingUp._revSince=0;
          if(Math.abs(_frontDev2)<=65)applyHeadingUp._revLatch=false;
          if(applyHeadingUp._revLatch&&Math.abs(_frontDev2)<140){if(!applyHeadingUp._revDropSince)applyHeadingUp._revDropSince=now;
            if(now-applyHeadingUp._revDropSince>=1000)applyHeadingUp._revLatch=false} /* 1.359 sustained move away from reverse unlatches; swing around 180 (min ~160) never does */
          else applyHeadingUp._revDropSince=0}
         const _trav2=(_mp2&&_mp2._travelLarge&&typeof ptrDevSigned!=='undefined'&&ptrDevSigned!=null)?ptrDevSigned:((_mp2&&_mp2._mapVec)?Math.atan2(_mp2._mapVec.x,_mp2._mapVec.y)*180/Math.PI:0); /* 1.353 travel-only: fast-yellow floor cannot satisfy its own gate */
         /* 1.354: agreement is circular, not sign equality — at the
            pin-behind seam blend +179 and travel -179 are the SAME
            direction; sign equality flickered the gate there. Gate
            sustain stays 1500 ms (trial 800 opened on straight noise), gate stays 14 deg (trial 11/400 opened on straight noise) (Hilal: rotation heavy/slow deviating
            and returning); blend tau 2.0 still keeps swing/noise out. */
         if(_blendMag>=0.75&&Math.abs(_blend2)>=14&&Math.abs(((_trav2-_blend2+540)%360)-180)<75&&Math.abs(((_frontDev2-_blend2+540)%360)-180)<80 /* 1.358: blend magnitude + front agreement required — contradictory witnesses (facing pin, travel opposite) can never open rotation; map stays pin-up with his front, arrow to pin */){
           if(!applyHeadingUp._devGateSince)applyHeadingUp._devGateSince=now;
           if(now-applyHeadingUp._devGateSince>=1500)applyHeadingUp._devGate=true;
         }else{applyHeadingUp._devGateSince=0;
           if(Math.abs(_blend2)<=9||_blendMag<0.55)applyHeadingUp._devGate=false} /* 1.358 unreliable blend closes gate, target returns pin-up, no dance */
         {const _tr=_trav2*Math.PI/180;
           if(!applyHeadingUp._travSm)applyHeadingUp._travSm={x:Math.sin(_tr),y:Math.cos(_tr),ts:now}; /* 1.358 travSm seeded unit; updates below only from reliable travel */
           const _dtT=Math.min(0.5,Math.max(0,(now-applyHeadingUp._travSm.ts)/1000));applyHeadingUp._travSm.ts=now;
           const _aT=1-Math.exp(-_dtT/2.5);
           applyHeadingUp._travSm.x+=(Math.sin(_tr)-applyHeadingUp._travSm.x)*_aT;
           applyHeadingUp._travSm.y+=(Math.cos(_tr)-applyHeadingUp._travSm.y)*_aT;
           const _travSm=Math.atan2(applyHeadingUp._travSm.x,applyHeadingUp._travSm.y)*180/Math.PI;
           _tgtDev=applyHeadingUp._devGate?(Math.abs(_blend2)>=55?_blend2:Math.sign(_blend2)*Math.min(Math.abs(_blend2),Math.max(Math.abs(_travSm)+6,Math.abs(_blend2)-3))):0;
           if(applyHeadingUp._revLatch){const _frontSmDev=Math.atan2(applyHeadingUp._frontSm.x,applyHeadingUp._frontSm.y)*180/Math.PI;
             _tgtDev=(_blendMag>=0.75&&Math.abs(((_blend2-_frontSmDev+540)%360)-180)<45)?_blend2:_frontSmDev;
             if(Math.abs(_tgtDev)<Math.min(Math.abs(applyHeadingUp._devB),180))_tgtDev=Math.sign(_tgtDev||applyHeadingUp._devB)*Math.min(Math.abs(applyHeadingUp._devB),180)} /* 1.359 latched target magnitude never retreats below state reached (blend lag switching back was the rebound: peak 180, retreat 20, return); unlatch above releases it */ /* 1.359 latched reverse: prompt front target, blend-corrected settle, no gate-close retreat/rebound */}} /* 1.354 gate-proven target is blend capped by long-smoothed travel+6: instant trav cap waited on chord spikes (first80 9.7s), raw blend settled 38.8 on true 30 with compass offset */ /* 1.353 walking away: map turns heading-up, arrow back */
       else{const _front2=smHeading-((_mp2&&_mp2._fyBase!=null)?_mp2._fyBase:0);
         _tgtDev=(((_front2-_pinBase2+540)%360)-180)}
     }
     if(_tgtDev>180)_tgtDev=180;else if(_tgtDev<-180)_tgtDev=-180;
     /* 1.360: stopped facing the pin, stale walk evidence must not
        hold an old deviation/bearing (screenshot: east/east yet
        north-up). Target pin-up at once; state slew below remains
        smooth and capped, so no snap/dance/rebound. */
     if(!(typeof dispWalking!=='undefined'&&dispWalking)&&!(_mp2&&_mp2._movingJudge)&&
        Math.abs(((smHeading-_pinBase2+540)%360)-180)<=10){
       _tgtDev=0;applyHeadingUp._revLatch=false;applyHeadingUp._devGate=false}
     /* 1.354 (Hilal video: after reversing so the pin is behind him,
        arrow and indicator flip automatically). Verified cause: the
        deviation state was a SCALAR EMA across the +/-180 seam —
        target +179 flipping to -179 (same direction, compass jitter
        at exactly opposite) slewed the state back through 0, so map
        and arrow spun/flipped pin-up by themselves (trace replay:
        sitting reverse map travel 579 deg, walking away 816 deg).
        The target is now unwrapped to the equivalent angle nearest
        the current state, so +179 -> -179 continues to 181 and the
        pin stays behind, arrow back, stable; returning to green
        target 0 still slews home. Tau lightened (Hilal: rotation
        heavy/slow both ways): walking 1.4->0.7, sitting 0.18->0.12. */
     const _tgtU=applyHeadingUp._devB+(((_tgtDev-applyHeadingUp._devB+540)%360)-180);
     const _dtB=Math.min(0.5,Math.max(0,(now-(applyHeadingUp._devBTs||now))/1000));applyHeadingUp._devBTs=now; /* 1.353 no dt floor */
     const _bigDev=Math.abs(_tgtU)>=90||Math.abs(applyHeadingUp._devB)>=90; /* 1.359 reverse-scale deviation slews promptly, small deviation unchanged */
     let _stepB=(_tgtU-applyHeadingUp._devB)*(1-Math.exp(-_dtB/(_walk2?(_bigDev?0.4:(Math.abs(_tgtU)<Math.abs(applyHeadingUp._devB)?0.45:0.7)):0.12))); /* 1.354 return slew a little faster than deviation slew */
     const _capB=(_walk2?(_bigDev?90:55):130)*_dtB; /* 1.358 spin cap: state can never whirl faster than a real turn, sitting stays responsive; 1.359 reverse cap 90 (a real 180 turn in ~2 s), dance guard unchanged */
     if(_stepB>_capB)_stepB=_capB;else if(_stepB<-_capB)_stepB=-_capB;
     applyHeadingUp._devB+=_stepB;
     applyHeadingUp._devB=((applyHeadingUp._devB+540)%360)-180; /* 1.358 normalize: unwrapped state can never accumulate full turns */
     applyHeadingUp._walk2=_walk2;
     desired=_pinBase2+applyHeadingUp._devB;
     band=0.6;proof=0;rate=90;}
  }
  if(mapObj.getBearing)lastBearingApplied=mapObj.getBearing(); /* 1.306: judge from the map's ACTUAL bearing, never a stale/frozen applied value */
  const err=((desired-lastBearingApplied+540)%360)-180;
  if(Math.abs(err)<=band){calmBeyondSince=0;calmBeyondDir=0;bearingAnimN=0;applyHeadingUp._ts=now;return}
  const dir=err>0?1:-1;
  if(proof&&Math.abs(err)<(phoneFront?25:35)){
    if(dir!==calmBeyondDir){calmBeyondDir=dir;calmBeyondSince=now;applyHeadingUp._ts=now;bearingRetry();return}
    if(now-calmBeyondSince<proof){applyHeadingUp._ts=now;bearingRetry();return}}
  bearingStepTs=now;
  let step,cap;
  /* 1.301 (Hilal, refined: rotation comes every two seconds
     left and right, and two more seconds accumulate with
     every deviation). The accumulating state was bearingAnimN:
     bearingRetry counted its frames and stopped after 300,
     resetting only inside the band — while deviated the error
     stays outside the band, so after the first deviation the
     rAF glide died and rotation advanced only on sparse
     sensor/fix calls, in steps seconds apart, worse each
     deviation. A real applied step now resets the counter, so
     the glide runs frame by frame until the band, every
     deviation alike, with nothing carried over. The far step
     is also time-based now (was err*0.25 per CALL, capped
     2 deg per call — call-rate dependent, so sparse calls
     meant slow rotation): tau 0.25 s, cap rate*dt, dt up to
     0.25 s so a call after a pause catches up at once.
     Near (<100 m) keeps its proven 1.262 step exactly. */
  if(phoneFront){const dtSt=Math.min(0.05,Math.max(0,applyHeadingUp._ts?(now-applyHeadingUp._ts)/1000:0.016)); /* 1.353: dt cap 0.25->0.05, no catch-up snap after zoom/pause; rAF retry carries the glide */
    step=err*(1-Math.exp(-dtSt/(applyHeadingUp._walk2?0.12:0.07)));cap=140*dtSt /* 1.354 lighter glide both ways, still one smooth sweep */ /* 1.353 glide tau 0.06->0.18, cap 180->90 deg/s: one smooth sweep, no jitter chase, no zoom-end snap; arrow counter-rotates same frame */} /* 1.347 walking glide tau 0.25->0.15 */ /* 1.306 stable glide to phone front, no swing chase; 1.323 sitting glide tau 0.25->0.15, walking untouched */
  else if(near){const dtSt=Math.min(0.05,Math.max(0.001,applyHeadingUp._ts?(now-applyHeadingUp._ts)/1000:0.016));
    step=err*(1-Math.exp(-dtSt/0.2));cap=2.5}
  else{const dtSt=Math.min(0.25,Math.max(0.001,applyHeadingUp._ts?(now-applyHeadingUp._ts)/1000:0.016));
    step=err*(1-Math.exp(-dtSt/(Math.abs(err)>12?0.25:1.4)));cap=rate*dtSt}
  applyHeadingUp._ts=now;
  if(step>cap)step=cap;else if(step<-cap)step=-cap;
  lastBearingApplied=(lastBearingApplied+step+360)%360;
  try{if(mapObj.setBearing)mapObj.setBearing(lastBearingApplied);
      else mapObj.easeTo({bearing:lastBearingApplied,duration:120})}catch(e){}
  bearingAnimN=0; /* 1.301: applied step resets the retry budget — no accumulation across deviations */
  if(typeof updatePtr==='function')updatePtr();if(typeof keepNavArrowVisible==='function')keepNavArrowVisible(); /* 1.306: arrow counter-rotates to the pin in the same frame the map turns, sitting or walking; 1.360: bearing rotation cannot push it to the edge */
  if(Math.abs(((desired-lastBearingApplied+540)%360)-180)>band)bearingRetry()}
window.addEventListener('deviceorientation',e=>{if(e.alpha!=null){heading=360-e.alpha;scheduleAzRender()}});

/* ---------- SOS panels ---------- */
let sosWasArmed=false;
function renderSos(){
  const armed=!!state.armed,del=!!state.delivered,sp=!!state.safePending,sent=!!state.sent;
  // Bring him home only at the moment of arming — not on every refresh, which
  // trapped him on the home tab for as long as the SOS stayed armed (1.50).
  if(armed&&!sosWasArmed&&curPage!=='home')showPage('home');
  sosWasArmed=armed;
  $('sosIdle').classList.toggle('hidden',armed);
  $('sosArmed').classList.toggle('hidden',!(armed&&!del));
  $('sosSent').classList.toggle('hidden',!(armed&&del));
  $('sosPanel').classList.toggle('dangerCard',armed&&!del);
  if(!armed){
    $('sosReadyState').textContent=sp?L('أُلغيت الاستغاثة — اضغط زر «أنا بخير» متى أردت إرسال رسالة الطمأنينة بنفسك؛ لا تُرسَل إلا بإذنك.','The SOS was cancelled — press the "I am fine" button whenever you want to send the all-clear yourself; it is sent only with your permission.'):
      (state.name&&state.recipients?L('رسالتك مبنية وموقعك يُحدَّث — رسالة واحدة فقط.','Your message is built and your location updates — one message only.'):L('أكمل «الإعداد» أسفل الصفحة أولًا: اسمك ورقم مستقبِل واحد على الأقل.','Complete "Settings" at the bottom of the page first: your name and at least one recipient number.'));
  }
  if(armed&&!del){
    // 1.54: the rejection reason must show in BOTH armed branches — after a
    // radio rejection sent_at clears, so 1.52/1.53 (error line only in the
    // "sent" branch) never displayed the very code they captured.
    const errSuffix=(state.sendError>0)?(()=>{const errs={1:L('خطأ عام من الشبكة','General network error'),2:L('الراديو مغلق (وضع طيران؟)','Radio off (airplane mode?)'),3:L('بنية رسالة فارغة','Empty message body'),4:L('لا خدمة خلوية في تلك اللحظة','No cellular service at that moment'),5:L('تجاوز حدّ إرسال الرسائل','Message sending limit exceeded'),6:L('قيود أرقام ثابتة (FDN)','Fixed dialling number (FDN) restrictions'),7:L('الرقم القصير محظور','Short code blocked'),8:L('الرقم القصير محظور دائمًا','Short code permanently blocked'),9:L('الراديو غير متاح','Radio not available'),10:L('رفض صريح من الشبكة','Explicit network rejection'),15:L('خطأ في النظام','System error'),16:L('خطأ في المودم','Modem error'),17:L('خطأ شبكة لحظة الإرسال — كثيرًا ما يرتبط بمكالمات الواي فاي؛ جرّب إطفاء الواي فاي','Network error at send time — often linked to Wi-Fi calling; try turning Wi-Fi off'),18:L('خطأ في ترميز الرسالة','Message encoding error'),30:L('فشلت إعادة محاولة الإرسال','The send retry failed')};return L(' ⚠ آخر محاولة رفضها الهاتف: ',' ⚠ The phone rejected the last attempt: ')+(errs[state.sendError]||(L('رمز ','code ')+state.sendError))+L(' — تُعاد المحاولة تلقائيًا كل دقيقة.',' — it retries automatically every minute.');})():'';
    if(sent){
      $('sosArmHead').textContent=L('🔴 أُطلقت الرسالة — أراقب تأكيد الوصول من الشبكة…','🔴 Message launched — watching for the network delivery confirmation…');
      $('sosArmInfo').textContent=L('أُطلقت ','Launched at ')+new Date(state.sentAt||Date.now()).toLocaleTimeString()+L(' إلى ',' to ')+(state.recipients||'').replace(/\s*\n\s*/g,L('، ', ', '))+L(' — إن لم يتأكد الوصول خلال ٣ دقائق تُعاد تلقائيًا عند أول إشارة.',' — if delivery is not confirmed within 3 minutes, it retries automatically at the first signal.')+errSuffix;
    }else{
      $('sosArmHead').textContent=L('🔴 مُسلَّحة — أراقب الشبكة… ستطير رسالتك عند أول إشارة تغطية.','🔴 Armed — watching the network… your message will fly at the first signal of coverage.');
      $('sosArmInfo').textContent=L('سُلّحت ','Armed at ')+new Date(state.armedAt||Date.now()).toLocaleTimeString()+' — '+(sig.service?L('توجد إشارة الآن، القوس يُطلِق…','There is signal now — the bow is loosing…'):L('لا إشارة الآن؛ ستنطلق عند أول إشارة.','No signal now; it will launch at the first signal.'))+errSuffix;
    }
  }
  $('idCard').innerHTML='<b>'+(state.name||'—')+'</b><br>'+(myLoc?(L('آخر موقع معروف: ','Last known location: ')+fmtCoordsDisp(myLoc.lat,myLoc.lng)):L('الموقع: بانتظار GPS','Location: waiting for GPS'))+'<br><span class="dim">'+L('للمنقذين: هذا هاتف صاحبه؛ أرقام الاستغاثة محفوظة في التطبيق.',"For rescuers: this is the owner's phone; the SOS numbers are saved in the app.")+'</span>';
}

/* ---------- signals ---------- */
let _flickSig='';
function renderFlickers(){
  const list=$('flickerList');const ws=state.whispers||[];
  // 1.96: same anti-flicker guard — redraw only when the log truly changes.
  const fsig=ws.length+'|'+(ws.length?ws[ws.length-1].at:'')+'|'+uiLang;
  if(fsig===_flickSig)return; _flickSig=fsig;
  if(!ws.length){list.innerHTML='<p class="dim">'+L('لا إشارات مسجلة بعد — كل موضع تظهر فيه إشارة شبكة يُحفَظ هنا بصمت، وزرّ «سجّل إشارة هنا» يحفظ موضعك الحالي يدويًا.','No signals recorded yet — every spot where a network signal appears is saved here silently, and the Log-a-signal button saves your current spot manually.')+'</p>';return}
  list.innerHTML='';
  ws.slice(-8).reverse().forEach(w=>{
    const d=document.createElement('div');d.className='flickRow';
    d.innerHTML='<span>📶 '+(w.kind==='خلية جديدة'?L('خلية جديدة! ','New cell! '):'')+(w.net||L('شبكة','network'))+' '+(w.dbm||'')+'dBm</span><span class="dim">'+new Date(w.at).toLocaleString()+'</span>';
    // 1.99 (Hilal): a signal row was display-only — now, like a saved
    // place, tapping it opens the map at the signal and guides to it.
    d.onclick=()=>{if(w.lat&&w.lng)openMapAt(w.lat,w.lng,'w')};
    list.appendChild(d);
  });
}

/* ---------- refresh ---------- */
function refresh(){
  if(GN){
    sig=J(GN.getSignal(),{});state=J(GN.getState(),{});
    hidePinsOnStartup(); // 1.278: a pin left visible at close stays hidden on reopen
    const loc=J(GN.getLocation(),{});if(loc.lat)myLoc=loc;
    if(!setupFilled&&(state.name!==undefined||state.template!==undefined)){fillSetup();setupFilled=true}
    try{relocalizePlaceNames()}catch(e){}
  }
  // 1.57: the "modern" tile shows the best modern reading — 4G, else 5G,
  // else 3G — and the camp line names the actual generation, so a phone
  // camped on 5G no longer looks like a dead meter.
  const modern=(sig.lte&&typeof sig.lte.level==='number')?sig.lte:((sig.nr&&typeof sig.nr.level==='number')?sig.nr:((sig.wcdma&&typeof sig.wcdma.level==='number')?sig.wcdma:{}));
  if($('gnameModern'))$('gnameModern').textContent=(sig.nr&&typeof sig.nr.level==='number')?'5G':((sig.lte&&typeof sig.lte.level==='number')?'4G':((sig.wcdma&&typeof sig.wcdma.level==='number')?'3G':'4G/5G'));
  const modernTech=(sig.lte&&typeof sig.lte.level==='number')?'lte':((sig.nr&&typeof sig.nr.level==='number')?'nr':((sig.wcdma&&typeof sig.wcdma.level==='number')?'wcdma':'lte'));
  gauge('lte',modern,!!(sig.gsm&&typeof sig.gsm.level==='number'),'2G',modernTech);
  gauge('gsm',sig.gsm,!!(modern&&typeof modern.level==='number'),L('شبكة حديثة','a modern network'));
  // 1.173: airplane mode gets its own truthful line — no service claim,
  // no camp, and no «fresh measurement» stamp on a frozen snapshot.
  $('netState').textContent=sig.airplane
    ?(L('✈ وضع الطيران مفعّل — الإشارات مطفأة الآن','✈ Airplane mode is on — the radios are off now')+(typeof sig.battery==='number'&&sig.battery>=0?(L(' • البطارية ',' • battery ')+sig.battery+'%'):''))
    :(sig.carrier?(L('المشغّل: ','Carrier: ')+sig.carrier+' • '):'')+(sig.service?L('الخدمة متاحة الآن ✓','Service available now ✓'):L('لا خدمة الآن — الحارس يراقب','No service now — the Guardian is watching'))+(sig.camp?(L(' • مخيّم الآن على ',' • camped now on ')+sig.camp):'')+(typeof sig.battery==='number'&&sig.battery>=0?(L(' • البطارية ',' • battery ')+sig.battery+'%'):'')+freshTxt(sig.freshSec);
  const _lo=$('sigLocOff');if(_lo)_lo.classList.toggle('hidden',sig.locOn!==false);
  try{renderLocStatus()}catch(e){} // 1.278: loc-settings button follows real locOn
  renderSos();renderFlickers();renderPlaces();renderArrow();renderHome();updateMotion();renderReturnLists();
  if(uiLang==='en')applyStaticLang();
}
/* 1.157 (Hilal's field report, 2026-11-24): "large metre numbers appear
   then disappear, and the arrow is unstable". Root cause: this phone also
   delivers NETWORK fixes, which in open desert can land hundreds of metres
   away; each one teleported his dot, swung every arrow and made the
   counter leap. fixSane refuses a reading that is far coarser than the one
   already held, or that jumps farther in under 10 s than its own accuracy
   allows. releaseArrivedTarget closes the first/second pin file at the
   root: when he ARRIVES at the explicitly chosen return pin (<=30 m) the
   choice is released, so the home arrow rolls on to the next pin instead
   of clinging to the one under his feet. */
const sessionStartTs=Date.now();
function fixSane(l){
  if(!myLoc)return true;
  const la=+l.acc, ma=+myLoc.acc;
  /* 1.255 (Hilal's own diagnosis, proven in code: the arrow jumps with
     the blue circle to the signal-strength place). Both providers feed
     the same dot: GPS every 1 s and NETWORK (the cell/signal place,
     displaced toward the tower) every 2 s, pushed with no provider
     name, and this gate let a network fix through whenever its
     accuracy was <=150 m and its jump fit 120+accuracies — so the dot,
     halo and arrow rushed to the signal place and back on the next GPS
     fix. Now the provider travels with the fix: a network fix never
     overrides a fresh GPS fix (<=15 s, <=60 m); it serves only when GPS
     is stale/absent. And a GPS fix returning from a network-planted dot
     is never imprisoned by the jump gate. */
  if(l.prov==='network'&&myLoc.prov==='gps'){
    const age=(l.at&&myLoc.at)?l.at-myLoc.at:0;
    if(age<15000&&(!isFinite(ma)||ma<=60))return false;
  }
  if(l.prov==='gps'&&myLoc.prov==='network'&&!(isFinite(la)&&la>150))return true;
  if(isFinite(la)&&la>150&&(!isFinite(ma)||ma<=150))return false;
  if(l.at&&myLoc.at&&l.at>myLoc.at&&l.at-myLoc.at<10000){
    // 1.168: cold-start correction — in the first 15 s of a session a fix
    // at least 3x more accurate than the planted one may jump freely to
    // the truth (a coarse first fix after reopening must not imprison
    // the dot hundreds of metres away until the jump window passes).
    if(Date.now()-sessionStartTs<15000&&isFinite(la)&&isFinite(ma)&&la*3<=ma)return true;
    const jump=hav(myLoc.lat,myLoc.lng,l.lat,l.lng);
    if(jump>120+(isFinite(la)?la:0)+(isFinite(ma)?ma:0))return false;
  }
  return true;
}
/* ONE ARRIVAL LOGIC FOR ALL THREE SURFACES (1.183, Hilal's order,
   2026-11-25 19:06): the map chip's green tag, the pin bell, and the
   return arrow's release must obey a single rule — nothing fires at
   departure, nothing fires while sitting; an arrival counts only as
   a RETURN: the target must first have been left by a real margin
   during this guidance, and then re-entered. Before 1.183 each
   surface had its own logic: the bell (1.158/1.162) watched every
   saved place and could ring for a place he merely passed or sat
   beside, and releaseArrivedTarget cleared the arrow's selection
   whenever he stood within 30 m of it — including the moment he
   chose it while standing on it.
   arrivTick(key, d, fireDist, armDist) is the single machine:
   a fresh key starts unarmed and unarrived; d > armDist arms it;
   entering d <= fireDist while armed FIRES once and latches
   'arrived' until he leaves fireDist again. Each surface keeps its
   own distances: chip tag 10/25, bell zone/zone+25, arrow
   release 30/55. */
let arrivState={};
function arrivTick(key,d,fireDist,armDist){
  let s=arrivState[key];
  if(!s){arrivState[key]={armed:false,arrived:false};return{fired:false,arrived:false}}
  let fired=false;
  if(d>armDist){s.armed=true;s.arrived=false}
  else if(d<=fireDist){
    if(s.armed&&!s.arrived){s.arrived=true;s.armed=false;fired=true}
  }else{s.arrived=false}
  return{fired:fired,arrived:s.arrived};
}
let lastBellTs=0;
function checkPinBells(){
  if(!myLoc)return;
  // 1.183: the bell watches ONLY the points he is being guided back
  // to — the nav target, the journey pin, the return arrow's chosen
  // place (deduped by coordinates) — never every saved place, and
  // it rings only on the shared machine's return-entry.
  const zone=Math.min(50,Math.max(15,(+myLoc.acc)||0));
  const seen={},targets=[];
  const add=(lat,lng)=>{const k=lat.toFixed(5)+','+lng.toFixed(5);if(!seen[k]){seen[k]=1;targets.push({k:'bell:'+k,lat:lat,lng:lng})}};
  if(navTarget)add(navTarget.lat,navTarget.lng);
  if(journeyPin)add(journeyPin.lat,journeyPin.lng);
  try{const at=arrowTargetObj();if(at)add(at.lat,at.lng)}catch(_){}
  targets.forEach(t=>{
    const d=hav(myLoc.lat,myLoc.lng,t.lat,t.lng);
    const r=arrivTick(t.k,d,zone,zone+25);
    if(r.fired&&Date.now()-lastBellTs>=3000){lastBellTs=Date.now();try{GN&&GN.playBell&&GN.playBell()}catch(_){}}
  });
}
function releaseArrivedTarget(){
  const sel=$('arrowTarget');
  if(!sel||!sel.value||sel.value[0]!=='p'||!myLoc)return;
  const t=arrowTargetObj();
  if(!t)return;
  // 1.183: release only on a genuine RETURN (the shared machine) —
  // choosing a place while standing on it no longer self-clears.
  const d=hav(myLoc.lat,myLoc.lng,t.lat,t.lng);
  const r=arrivTick('rel:'+t.lat.toFixed(5)+','+t.lng.toFixed(5),d,30,55);
  if(r.fired){sel.value='';startedOver=false}
}
window.__onLoc=l=>{if(l&&l.lat){if(!fixSane(l))return;if(courseFix&&hav(courseFix.lat,courseFix.lng,l.lat,l.lng)>=6){gpsCourse=brg(courseFix.lat,courseFix.lng,l.lat,l.lng);gpsCourseTs=Date.now();courseFix=l}else if(!courseFix)courseFix=l}myLoc=l;noteDispLoc(l);releaseArrivedTarget();renderArrow();renderPlaces();renderJourney();renderMapUser();renderLocStatus();updateNav();checkPinBells();renderCompass();applyHeadingUp();if(curPage==='map')refreshPackEstThrottled()}

/* ---------- actions ---------- */
$('btnAddPlace').onclick=()=>{
  let nm=$('placeName').value.trim();
  if(!nm)nm=L('مكاني','My place'); // 1.240: name only, time fixed with date below
  if(!myLoc){alert(L('بانتظار إشارة GPS… جرّب قرب نافذة أو في الخارج','Waiting for a GPS signal… try near a window or outdoors'));return}
  const pl=state.places||[];pl.push({name:nm,lat:myLoc.lat,lng:myLoc.lng,savedAt:Date.now()});
  GN&&GN.savePlaces(JSON.stringify(pl));state.places=pl;$('placeName').value='';renderPlaces();
};
/* 1.193 (Hilal's field report, 2026-11-27 12:43): «سجّل إشارة هنا» on the
   home page "did not work" — the press logged (or deduped, or refused)
   in total silence, and the list it feeds lives on another page, so the
   tap showed nothing at all. The bridge now returns a code and the press
   ALWAYS answers on the button itself: what was logged, or the exact
   reason it was not. One shared path for both log buttons. */
function logFlickerNow(btn){
  if(!GN||!GN.addWhisper)return;
  let code=-1;try{code=parseInt(GN.addWhisper(),10)}catch(e){}
  const old=btn?btn.textContent:'';
  setTimeout(()=>{refresh();
    if(!btn)return;
    if(code===0){const ws=state.whispers||[];const w=ws[ws.length-1];btn.textContent='✓ '+L('سُجّلت','Logged')+(w?(' — '+(w.net||'')+(w.dbm!=null?' '+w.dbm+'dBm':'')):'');}
    else if(code===1){btn.textContent=L('محفوظة من قبل — نفس الموضع قبل أقل من دقيقة','Already saved — same spot less than a minute ago');}
    else if(code===2){alert(L('لا موقع بعد — فعّل GPS وانتظر ثوانٍ حتى تظهر نقطتك، ثم اضغط من جديد','No location yet — turn on GPS and wait a few seconds for your dot, then press again'));return;}
    else{alert(L('تعذّر التسجيل على هذا الهاتف','Could not log on this phone'));return;}
    setTimeout(()=>{btn.textContent=old},2800);
  },450);
}
$('btnLogFlicker').onclick=e=>logFlickerNow(e.currentTarget);
/* 1.194 (Hilal, 2026-11-27 12:48): the signal-card copy of this button
   (1.193) was removed at his order the same hour — the card carries
   «الأقرب مسافة» alone; logging stays on the home page, with feedback. */
/* ---------- signal hunt (1.46) ---------- */
let huntTimer=null,huntNet='gsm',huntSamples=[],huntBest=null;
function huntTick(){
  if(!GN)return;
  const s=J(GN.getSignal(),{});
  const o=huntNet==='gsm'?s.gsm:s.lte;
  const dbm=(o&&typeof o.dbm==='number')?o.dbm:null;
  const now=Date.now();
  if(dbm!==null&&myLoc){
    const smp={t:now,dbm,lat:myLoc.lat,lng:myLoc.lng};
    huntSamples.push(smp);
    if(!huntBest||dbm>huntBest.dbm)huntBest=smp;
  }
  huntSamples=huntSamples.filter(x=>now-x.t<=90000);
  $('huntDbm').textContent=dbm===null?L('لا إشارة','No signal'):(dbm+' dBm');
  const recent=huntSamples.filter(x=>now-x.t<=12000),prior=huntSamples.filter(x=>now-x.t>12000&&now-x.t<=24000);
  const mean=a=>a.reduce((x,y)=>x+y.dbm,0)/a.length;
  const tr=$('huntTrend');
  if(dbm===null){tr.className='flat';tr.textContent=L('لا إشارة الآن على ','No signal now on ')+(huntNet==='gsm'?'2G':'4G')+L(' — تحرّك، أو بدّل الشبكة، أو افرضها من الإعدادات.',' — move, switch network, or force it in Settings.')}
  else if(recent.length>=3&&prior.length>=3){
    const d=mean(recent)-mean(prior);
    if(d>=2){tr.className='up';tr.textContent=L('▲ الإشارة تقوى — واصل بهذا الاتجاه','▲ Signal strengthening — keep going this way')}
    else if(d<=-2){tr.className='down';tr.textContent=L('▼ الإشارة تضعف — ارجع أو غيّر اتجاهك','▼ Signal weakening — go back or change direction')}
    else{tr.className='flat';tr.textContent=L('● ثابتة تقريبًا — جرّب اتجاهًا آخر','● Roughly steady — try another direction')}
  }else{tr.className='flat';tr.textContent=L('أجمع القراءات… واصل المشي','Collecting readings… keep walking')}
  if(huntBest){
    const bd=myLoc?fmtDist(hav(myLoc.lat,myLoc.lng,huntBest.lat,huntBest.lng)):'';
    $('huntBest').textContent=L('أفضل نقطة في هذا الصيد: ','Best point in this hunt: ')+huntBest.dbm+' dBm'+(bd?L(' — على بُعد ',' — ')+bd+L(' منك الآن',' from you now'):'');
    $('btnHuntBestMap').disabled=false;
  }
}
function openHunt(){
  huntSamples=[];huntBest=null;
  $('huntBest').textContent=L('أفضل نقطة في هذا الصيد: —','Best point in this hunt: —');$('btnHuntBestMap').disabled=true;
  showPage('hunt');
  huntTick();if(huntTimer)clearInterval(huntTimer);huntTimer=setInterval(huntTick,2000);
}
function closeHunt(){
  if(huntTimer)clearInterval(huntTimer);huntTimer=null;
  showPage('home');
}
$('btnHunt').onclick=openHunt;
$('btnHuntClose').onclick=closeHunt;
$('huntNet2').onclick=()=>{huntNet='gsm';huntSamples=[];huntBest=null;$('huntNet2').classList.add('sel');$('huntNet4').classList.remove('sel');huntTick()};
$('huntNet4').onclick=()=>{huntNet='lte';huntSamples=[];huntBest=null;$('huntNet4').classList.add('sel');$('huntNet2').classList.remove('sel');huntTick()};
$('btnHuntBestMap').onclick=()=>{if(huntBest){closeHunt();openMapAt(huntBest.lat,huntBest.lng,'w')}};
$('btnHuntForce').onclick=()=>{GN&&GN.openNetworkSettings()};
/* 1.209: background first-signal / new-cell discovery toggle — the
   watcher does the work; this button only silences or arms it. */
let discoveryOn=true;
function discoveryPaint(){const b=$('btnDiscovery');if(b)b.textContent=discoveryOn?L('📶 تنبيه أول إشارة في الخلفية: يعمل','📶 Background first-signal alert: on'):L('🔕 تنبيه أول إشارة في الخلفية: صامت','🔕 Background first-signal alert: muted')}
try{if(window.GN&&GN.getDiscoveryOn)discoveryOn=!!GN.getDiscoveryOn()}catch(e){}
$('btnDiscovery').onclick=()=>{discoveryOn=!discoveryOn;try{if(window.GN&&GN.setDiscoveryOn)GN.setDiscoveryOn(discoveryOn)}catch(e){}discoveryPaint()};
discoveryPaint();
$('btnNetSettings').onclick=()=>{GN&&GN.openNetworkSettings()};
$('btnNearestFlicker').onclick=()=>{
  // 1.191: the button stopped being silent (it had scrolled to an element
  // removed in 1.154) and flew to arrowTargetObj's pick.
  // 1.195 (Hilal's field report, 2026-11-27 12:53): that pick flew him to
  // a two-day-old camp 1.14 km away while he was standing on today's
  // signals — arrowTargetObj prefers the closest signal at least 30 m
  // away (a return-target rule: never navigate to where you stand), so
  // every signal at his feet was invisible to it. This button's promise
  // («الأقرب مسافة», his wording) is the LITERAL nearest: its own pick,
  // and if the nearest signal is under his feet it says so and stays.
  if(!myLoc){alert(L('موقعك لم يصل بعد — فعّل GPS وانتظر ثوانٍ حتى تظهر نقطتك، ثم اضغط من جديد','Your location has not arrived yet — turn on GPS and wait a few seconds for your dot, then press again'));return}
  const ws=state.whispers||[];
  if(!ws.length){alert(L('لا إشارات مسجلة بعد — سجّل إشارة من الرئيسية أو امشِ حتى تظهر إشارة','No signals recorded yet — log one from Home or walk until a signal appears'));return}
  let near=null,nd=1e18;
  ws.forEach(w=>{const d=hav(myLoc.lat,myLoc.lng,w.lat,w.lng);if(d<nd){nd=d;near=w}});
  if(!near)return;
  if(nd<30){alert(L('أنت واقف على إشارة الآن — الإشارة هنا: ','You are standing on a signal right now — the signal is here: ')+(near.net||'')+(near.dbm!=null?' '+near.dbm+'dBm':''));return}
  $('arrowTarget').value='w';renderArrow();
  openMapAt(near.lat,near.lng,'w');
};
/* ---------- 1.204 direct send (Hilal's reopened SOS spec) ----------
   «رسالة واحدة تذهب عند الضغط فقط لا تلقائيًا» — one message, at the
   press only, never automatically. The press asks the native side to
   send ONCE (GN.pressSos / GN.pressSafe); the verdict returns through
   __onDirectResult and is rendered honestly below the buttons: «أُرسلت»
   only on the radio's OK, otherwise the reason in words plus the
   composer fallback one tap away — the message is never silently lost.
   Permission flow (documented, press-again): a press without the
   SEND_SMS grant only EXPLAINS; the next press on the same button asks
   the system; after the grant he presses once more to send — a grant
   never sends by itself. Single-shot: while a send is in flight both
   buttons are disabled here and the native side refuses a second
   submission, so one press can never produce two sends. */
let dsBusy=false,dsPermFor=null,dsLastKind='sos';
/* 1.283 (Hilal: the message hangs on «جارٍ الإرسال…»): the native
   side now bounds the whole press to 45 s and always verdicts, and
   this page watchdog is the last line — if a verdict is ever lost
   between native and page, «جارٍ الإرسال…» still ends in a clear
   failure with the composer fallback, buttons live again. It never
   resends anything; a late native verdict still overwrites it with
   the truth, and the native single-flight guard refuses any second
   submission while the first is in flight. */
const DS_WATCHDOG_MS=50*1000;
let dsWatchdog=null;
function dsArmWatchdog(kind){
  if(dsWatchdog){clearTimeout(dsWatchdog);dsWatchdog=null}
  dsWatchdog=setTimeout(()=>{
    dsWatchdog=null;
    if(!dsBusy)return;
    dsSetBusy(false);
    dsShow(L('لم تُرسَل: لم يصل ردّ من الراديو — رسالتك لم تضِع: افتحها في تطبيق الرسائل وأرسلها من هناك:','Not sent: no answer from the radio — your message is not lost: open it in the Messages app and send it from there:'),kind);
  },DS_WATCHDOG_MS);
}
function dsClearWatchdog(){if(dsWatchdog){clearTimeout(dsWatchdog);dsWatchdog=null}}
/* ---------- 1.206 verdict lifecycle (Hilal's amendments) ----------
   The status area holds exactly ONE current verdict: every render
   replaces the previous one — text, success classes and the fallback
   button's binding (dsFallbackKind) together — so verdicts never
   pile up and the fallback always opens the NEWEST failed message.
   A SUCCESS verdict (dsShowOk) clears itself back to idle after
   1 minute; every non-success line rendered through dsShow — send
   failures, the permission explanation / granted / denied lines and
   the no-recipients notice — clears after 1 hour. The transient
   «جارٍ الإرسال…» line carries NO timer of its own (lifeMs=null);
   its verdict replaces it. Discipline: every render and every press
   bumps the generation and cancels the previous timer, and a timer
   may fire only for its own generation, so a stale timer can never
   clear a newer verdict. Idle = the element's shipped state: empty,
   hidden, no success classes, fallback hidden. */
const DS_OK_CLEAR_MS=60*1000,DS_FAIL_CLEAR_MS=60*60*1000;
let dsGen=0,dsTimer=null,dsFallbackKind=null;
function dsArmClear(ms){
  dsGen++;
  if(dsTimer){clearTimeout(dsTimer);dsTimer=null}
  if(ms==null)return;
  const g=dsGen;
  dsTimer=setTimeout(()=>{if(g!==dsGen)return;dsTimer=null;dsShowIdle()},ms);
}
function dsCancelClear(){dsGen++;if(dsTimer){clearTimeout(dsTimer);dsTimer=null}}
function dsShowIdle(){
  const s=$('sosSendStatus');if(s){s.textContent='';s.classList.add('hidden');s.classList.remove('dsOkSos','dsOkSafe')}
  const b=$('btnFallbackComposer');if(b)b.classList.add('hidden');
  dsFallbackKind=null;
}
function dsShow(txt,fallbackKind,lifeMs){
  const s=$('sosSendStatus');if(!s)return;
  if(txt){s.textContent=txt;s.classList.remove('hidden')}else{s.textContent='';s.classList.add('hidden')}
  s.classList.remove('dsOkSos','dsOkSafe');
  dsFallbackKind=fallbackKind||null;
  dsArmClear(txt?(lifeMs===undefined?DS_FAIL_CLEAR_MS:lifeMs):null);
  const b=$('btnFallbackComposer');if(!b)return;
  if(fallbackKind){
    b.textContent=fallbackKind==='safe'?L('📩 افتح رسالة «أنا بخير» في تطبيق الرسائل','📩 Open the "I am fine" message in the Messages app'):L('📩 افتح الاستغاثة في تطبيق الرسائل','📩 Open the SOS in the Messages app');
    b.classList.remove('hidden');
  }else b.classList.add('hidden');
}
/* 1.205 cosmetic (Hilal's order): the two SUCCESS verdicts render in
   colour — blue for the SOS, green for «أنا بخير» — with the ✓ itself
   kept white in its own span. The visible strings are byte-identical
   to the plain line's; only the rendering wraps them. The colour is
   chosen by verdict KIND (the `kind` the native side reports), never
   by matching the text, so both UI languages behave the same. Every
   other status line keeps its plain rendering via dsShow above. */
function dsShowOk(kind){
  const s=$('sosSendStatus');if(!s)return;
  const full=kind==='safe'?L('أُرسلت رسالة «أنا بخير» ✓','The "I am fine" message was sent ✓'):L('أُرسلت رسالة الاستغاثة ✓','The SOS message was sent ✓');
  const i=full.lastIndexOf('✓');
  s.textContent='';
  s.appendChild(document.createTextNode(i>=0?full.slice(0,i):full));
  const tick=document.createElement('span');tick.className='dsTick';tick.textContent='✓';
  s.appendChild(tick);
  s.classList.remove('hidden');
  s.classList.toggle('dsOkSafe',kind==='safe');
  s.classList.toggle('dsOkSos',kind!=='safe');
  const b=$('btnFallbackComposer');if(b)b.classList.add('hidden');
  // 1.206: a success verdict replaces any previous verdict (no
  // fallback belongs to it) and clears itself after 1 minute.
  dsFallbackKind=null;
  dsArmClear(DS_OK_CLEAR_MS);
}
function dsSetBusy(on){
  dsBusy=on;
  $('btnSOS').disabled=on;$('btnSafeSend').disabled=on;
  // 1.205 cosmetic: the PRESSED button (dsLastKind, set by pressDirect
  // before the flight begins) looks pressed — dimmed — for exactly the
  // in-flight window; the other button keeps its normal look, and full
  // brightness returns when the verdict re-enables both.
  $('btnSOS').classList.toggle('dsPressed',on&&dsLastKind==='sos');
  $('btnSafeSend').classList.toggle('dsPressed',on&&dsLastKind==='safe');
}
function sendErrWord(code){
  const errs={1:L('خطأ عام من الشبكة','General network error'),2:L('الراديو مغلق (وضع طيران؟)','Radio off (airplane mode?)'),3:L('بنية رسالة فارغة','Empty message body'),4:L('لا خدمة خلوية في تلك اللحظة','No cellular service at that moment'),5:L('تجاوز حدّ إرسال الرسائل','Message sending limit exceeded'),6:L('قيود أرقام ثابتة (FDN)','Fixed dialling number (FDN) restrictions'),7:L('الرقم القصير محظور','Short code blocked'),8:L('الرقم القصير محظور دائمًا','Short code permanently blocked'),9:L('الراديو غير متاح','Radio not available'),10:L('رفض صريح من الشبكة','Explicit network rejection'),15:L('خطأ في النظام','System error'),16:L('خطأ في المودم','Modem error'),17:L('خطأ شبكة لحظة الإرسال — كثيرًا ما يرتبط بمكالمات الواي فاي؛ جرّب إطفاء الواي فاي','Network error at send time — often linked to Wi-Fi calling; try turning Wi-Fi off'),18:L('خطأ في ترميز الرسالة','Message encoding error'),30:L('فشلت إعادة محاولة الإرسال','The send retry failed')};
  return errs[code]||(L('رمز ','code ')+code);
}
function pressDirect(kind){
  if(dsBusy)return;
  // 1.206: a new press retires the previous verdict's clear-timer;
  // whatever line this press renders arms a lifecycle of its own.
  dsCancelClear();
  if(!state.name||!state.recipients){alert(L('أكمل الإعداد أولًا: اسمك ورقم مستقبِل واحد على الأقل (في صفحة «الإعداد»)','Complete the setup first: your name and at least one recipient number (on the Settings page)'));showPage('setup');return}
  dsLastKind=kind;
  // The permission ask is a press of its own: the press after the
  // explanation calls the system request, nothing more.
  if(dsPermFor===kind){dsPermFor=null;GN&&GN.requestSmsPermission&&GN.requestSmsPermission();return}
  // 1.344: the stale-arm clear moved INTO native directPress — the SOS
  // press used to make an extra synchronous bridge call (disarmSilent)
  // the all-clear press never made, which is why it felt a little
  // slower. Both presses now take the identical path.
  const st=GN?(kind==='safe'?GN.pressSafe():GN.pressSos()):'sendfail';
  if(st==='sending'){dsPermFor=null;dsSetBusy(true);dsArmWatchdog(kind);dsShow(L('جارٍ الإرسال…','Sending…'),null,null)}
  else if(st==='needperm'){dsPermFor=kind;dsShow(L('ليُرسل الحارس الرسالة بنفسه بإذنك يحتاج إذن «إرسال الرسائل». اضغط الزر نفسه مرة أخرى لطلب الإذن من النظام — وبعد منحه اضغط مرة أخيرة للإرسال.','For the Guardian to send the message itself with your permission it needs the "Send SMS" permission. Press the same button again to ask the system — after granting, press once more to send.'),null)}
  else if(st==='norecip'){dsShow(L('لا توجد أرقام استغاثة محفوظة — اكتب رقم مستقبِل واحدًا على الأقل في صفحة «الإعداد» أولًا.','No SOS numbers are saved — write at least one recipient number on the Settings page first.'),null)}
  else if(st==='busy'){/* a send is already in flight — this press is
     ignored, and the page rejoins its «جارٍ الإرسال…» state so the
     coming verdict lands on a live status line (1.283) */
    dsSetBusy(true);dsArmWatchdog(kind);dsShow(L('جارٍ الإرسال…','Sending…'),null,null)}
  else{dsShow(L('تعذّر بدء الإرسال من التطبيق. رسالتك لم تضِع — افتحها في تطبيق الرسائل وأرسلها من هناك:','The app could not start the send. Your message is not lost — open it in the Messages app and send it from there:'),kind)}
}
window.__onSmsPerm=function(granted){
  if(granted){dsShow(L('مُنح الإذن ✓ — اضغط الزر مرة أخرى للإرسال.','Permission granted ✓ — press the button again to send.'),null)}
  else{dsShow(L('رُفض إذن إرسال الرسائل — لن يستطيع الحارس الإرسال بنفسه. رسالتك لم تضِع: افتحها في تطبيق الرسائل وأرسلها من هناك:','The SMS permission was denied — the Guardian cannot send by itself. Your message is not lost: open it in the Messages app and send it from there:'),dsLastKind)}
};
window.__onDirectResult=function(kind,ok,code){
  dsClearWatchdog();
  dsSetBusy(false);
  if(ok){dsShowOk(kind)}
  else{
    const reason=code===-1?L('لم يصل ردّ من الراديو','No answer from the radio'):sendErrWord(code);
    dsShow(L('لم تُرسَل: ','Not sent: ')+reason+L(' — رسالتك لم تضِع: افتحها في تطبيق الرسائل وأرسلها من هناك:',' — your message is not lost: open it in the Messages app and send it from there:'),kind);
  }
  setTimeout(refresh,300);
};
$('btnFallbackComposer').onclick=()=>{
  // 1.206: the button belongs to the CURRENT verdict (dsFallbackKind,
  // set by the render that showed it) — it opens the newest failed
  // message, never a leftover binding from an older verdict.
  if((dsFallbackKind||dsLastKind)==='safe'){GN&&GN.sendSafeViaComposer&&GN.sendSafeViaComposer()}
  else{GN&&GN.sendViaComposer&&GN.sendViaComposer()}
};
$('btnSOS').onclick=()=>pressDirect('sos');
$('btnSafeSend').onclick=()=>pressDirect('safe');
// 1.144: project-repository row at the foot of the Settings page —
// tapping the link hands the URL to the phone's browser (the app
// itself stays permission-free), and the copy button puts the link
// on the clipboard for sharing onward.
$('repoLink').onclick=e=>{
  e.preventDefault();
  if(GN&&GN.openRepo)GN.openRepo();
  else alert('github.com/samshua284-gif/al-haris');
};
$('btnCopyRepo').onclick=()=>{
  if(GN&&GN.copyRepoLink)GN.copyRepoLink();
  toast(L('نُسخ الرابط — الصقه أين تشاء','Link copied — paste it anywhere'));
};
function longPress(btn,fn){
  let timer=null,start=0;
  const down=e=>{e.preventDefault();start=Date.now();btn.style.opacity=.55;
    timer=setInterval(()=>{if(Date.now()-start>=2000){clearInterval(timer);btn.style.opacity=1;fn()}},60)};
  const up=()=>{if(timer)clearInterval(timer);btn.style.opacity=1};
  btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointerleave',up);
}
longPress($('btnCancelSOS'),()=>{GN&&GN.cancelSos();setTimeout(refresh,300)});
$('btnComposer').onclick=()=>{GN&&GN.sendViaComposer&&GN.sendViaComposer()};
if($('btnRefreshSignal'))$('btnRefreshSignal').onclick=()=>{const b=$('btnRefreshSignal');GN&&GN.refreshSignal&&GN.refreshSignal();b.textContent=L('جارٍ القياس…','Measuring…');setTimeout(refresh,700);setTimeout(refresh,1800);setTimeout(()=>{refresh();b.textContent=L('🔄 تحديث القياس الآن','🔄 Measure now')},3500);};
longPress($('btnCancelAfter'),()=>{GN&&GN.cancelSos();setTimeout(refresh,300)});
$('btnBeacon').onclick=()=>{beaconOn=true;GN&&GN.beacon(true);document.body.classList.add('beaconOn');$('btnBeacon').classList.add('hidden');$('btnBeaconOff').classList.remove('hidden')};
$('btnBeaconOff').onclick=()=>{beaconOn=false;GN&&GN.beacon(false);document.body.classList.remove('beaconOn');$('btnBeacon').classList.remove('hidden');$('btnBeaconOff').classList.add('hidden')};
$('btnSaveSetup').onclick=()=>{
  GN&&GN.saveSetup($('inName').value,$('inNumbers').value,$('inMsg').value,$('inOkMsg').value);
  setupFilled=true;setTimeout(refresh,300);alert(L('حُفظ الإعداد على هاتفك ✓','Settings saved on your phone ✓'));
};
$('btnResetSetup').onclick=()=>{
  if(!confirm(L('سيُمسح الاسم وأرقام الاستغاثة وأي نص كتبتَه بيدك، وتعود القوالب الافتراضية. متأكد؟','Your name, SOS numbers and any text you wrote by hand will be erased, and the default templates return. Are you sure?')))return;
  GN&&GN.saveSetup('','','','');
  setupFilled=false;setTimeout(refresh,300);alert(L('أُعيد الضبط — عاد الإعداد كما في أول تشغيل ✓','Reset done — settings are back to first-run ✓'));
};
function fillSetup(){
  $('inName').value=state.name||'';$('inNumbers').value=state.recipients||'';
  $('inMsg').value=state.template||'';$('inOkMsg').value=state.safeTemplate||'';
}

/* ---------- tabs ---------- */
let curPage='home';
let locFastWanted=null;
function locCadence(){
  const fast=(curPage==='map'||!!navTarget||!!journeyPin);
  if(fast===locFastWanted)return;
  locFastWanted=fast;
  try{GN&&GN.setLocFast&&GN.setLocFast(fast)}catch(_){}
}
function showPage(name){
  if(name!=='hunt'&&typeof huntTimer!=='undefined'&&huntTimer){clearInterval(huntTimer);huntTimer=null}
  placeEditOpen=false;
  curPage=name;
  document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+name));
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.page===name));
  window.scrollTo(0,0);
  locCadence();
  syncWakeLock();
  if(name==='map')ensureMapLib();
}
document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>showPage(t.dataset.page)));

/* =========================================================
   CAMEL CARAVAN 1.81 — PACING GAIT RESTORED
   Based on original camel_gait.js + approved caravan 1.80

   Preserves:
   - 8 camel sprites / 2 groups of 4
   - Endless right-to-left caravan
   - Original ART sprite sheets
   - Six-pose image sequence
   - Shadows and footprint particles
   - Motion controls and safety freeze

   Fixes:
   - Correct 3.2-second gait cycle
   - Correct stride-to-speed synchronization
   - No artificial body jumping
   - Smooth cyclic body sway
   ========================================================= */


/* ---------- caravan setup ---------- */

const wrap = $('sceneWrap');
const layer = $('caravan');

/* 1.284 (Hilal): a stopped caravan came back walking after the app
   sat in the background or was swiped from Recents — the choice
   lived only in this variable, defaulting to true on every fresh
   start. It now lives in native prefs (GN, commit() on disk before
   a swipe-kill can race it), read here before the loop starts;
   localStorage mirrors it for non-native runs. Default ON. */
let motionUser = true;
try {
  if (window.GN && GN.getMotionOn) motionUser = !!GN.getMotionOn();
  else motionUser = localStorage.getItem('motionOn') !== '0';
} catch (e) {}

let camelEls = [];
let camelShadows = [];
let printPool = [];

let lastStep = [];
let printIdx = 0;

let SLOTS = [];

let TRACK = 0;
let CDW = 0;
let CH = 52;

let SHIFT = 0;

let lastTs = 0;


/* ---------- gait constants ---------- */

// Original caravan speed (the live gait clock is the CAMEL_GAIT
// duration below; the old stride/sway tables and the six-pose
// sequencer were removed in the 1.102 dead-code cleanup —
// uncalled since the 1.89 sprite clock took over. The gait
// data itself stays preserved in gait-incoming/.)
const CARAVAN_SPEED = 10; // 1.129: slowed a little (~9%, Hilal: «قليلًا ليس كثيرًا») with the gait clock (3.2s -> 3.5s); stride per cycle ~unchanged (35px)


/* ---------- initialize caravan ---------- */

function caravanInit() {

  if (!ART) return;

  $('sceneBg').src = ART.scene;

  const k = CH / ART.cellH;

  CDW = Math.round(ART.cellW * k);

  // Eight camels
  for (let i = 0; i < 8; i++) {

    const d = document.createElement('div');

    d.className = 'camel';

    d.style.width = CDW + 'px';
    d.style.height = CH + 'px';

    d.style.backgroundImage =
      'url(' + ART.camelsA + ')';

    d.style.backgroundSize =
      (ART.halfW * k) + 'px ' + CH + 'px';

    d.style.backgroundRepeat = 'no-repeat';

    d.style.backgroundPosition = '0px 0px';

    d.style.transformOrigin = '50% 100%';

    d._h = 0;

    layer.appendChild(d);

    camelEls.push(d);


    // Ground shadow
    const sh = document.createElement('div');

    sh.className = 'cshadow';

    sh.style.width =
      Math.round(CDW * 1.30) + 'px';

    layer.appendChild(sh);

    camelShadows.push(sh);
  }


  // Original spacing
  const SP = CDW + 6;
  const GG = 90;

  for (let g = 0; g < 2; g++) {

    for (let i = 0; i < 4; i++) {

      SLOTS.push(
        g * (4 * SP + GG) + i * SP
      );
    }
  }

  TRACK = 2 * (4 * SP + GG);


  // Footprint particle pool
  for (let j = 0; j < 30; j++) {

    const u = document.createElement('div');

    u.className = 'puff';

    u.style.opacity = '0';

    layer.appendChild(u);

    printPool.push({
      puff: u,
      born: -1e9,
      fx: 0
    });
  }
}


/* ---------- motion control ---------- */

function motionWanted() {

  if (!motionUser) return false;

  if (curPage !== 'home') return false;

  if (state.armed) return false;

  if (
    typeof sig.battery === 'number' &&
    sig.battery >= 0 &&
    sig.battery < 20
  ) return false;

  if (document.hidden) return false;

  return true;
}


function updateMotion() {

  const on = motionWanted();

  $('animState').textContent =
    state.armed
      ? L('الحركة مجمّدة — وضع الخطر','Motion frozen — danger mode')
      : (!motionUser
        ? L('القافلة ثابتة','The caravan is still')
        : (typeof sig.battery === 'number' &&
           sig.battery < 20
          ? L('الحركة مجمّدة — البطارية ضعيفة','Motion frozen — low battery')
          : L('قافلتك تمشي…','Your caravan is walking…')));

  $('btnAnim').textContent =
    motionUser
      ? L('إيقاف الحركة','Stop motion')
      : L('تشغيل الحركة','Start motion');
}


$('btnAnim').onclick = () => {

  motionUser = !motionUser;

  try { if (window.GN && GN.setMotionOn) GN.setMotionOn(motionUser); } catch (e) {}
  try { localStorage.setItem('motionOn', motionUser ? '1' : '0'); } catch (e) {}

  updateMotion();
};


/* ---------- salawat (1.97): persistent antique frame, top-right of the
   scene, carrying the interval chips (5/10/15/30 min). One chosen voice.
   State (on / interval / last-played) lives in native prefs via GN and
   is shared with the WatchService, which plays when the UI is away. --- */
const SALAWAT_FILE = 'salawat2.mp3';
let salawatOn = true, salawatMin = 15, salawatLast = 0, salawatPrimed = false;
try {
  if (window.GN && GN.getSalawatState) {
    const st = J(GN.getSalawatState(), {});
    if (st.on !== undefined) salawatOn = !!st.on;
    if (st.min) salawatMin = st.min;
    if (st.last) salawatLast = st.last;
  }
} catch (e) {}
const salawatAudio = new Audio();
salawatAudio.preload = 'auto';
document.addEventListener('pointerdown', () => {
  if (salawatPrimed) return; salawatPrimed = true;
  try { salawatAudio.src = 'https://app.local/' + SALAWAT_FILE; salawatAudio.load(); } catch (e) {}
}, { passive: true });
function salawatPlay() {
  salawatLast = Date.now();
  try { if (window.GN && GN.markSalawatPlayed) GN.markSalawatPlayed(); } catch (e) {}
  const p = $('salawatBanner');
  if (p) { p.classList.remove('playing'); void p.offsetWidth; p.classList.add('playing'); setTimeout(() => p.classList.remove('playing'), 5000); }
  try {
    salawatAudio.src = 'https://app.local/' + SALAWAT_FILE;
    const pr = salawatAudio.play(); if (pr && pr.catch) pr.catch(() => {});
  } catch (e) {}
}
function salawatPaint() {
  const b = $('btnSalawat');
  if (b) b.textContent = salawatOn ? L('🔔 الصلاة: تعمل','🔔 Prayer: on') : L('🔕 الصلاة: صامتة','🔕 Prayer: muted');
  const f = $('salawatFace');
  if (f) f.textContent = uiLang==='en' ? (salawatMin + ' min ▾') : (({5:'٥',10:'١٠',15:'١٥',30:'٣٠'})[salawatMin] + ' د ▾');
  const p = $('salawatBanner');
  if (p) p.classList.toggle('off', !salawatOn);
  document.querySelectorAll('.sal-opt').forEach(c => {
    c.classList.toggle('sel', +c.getAttribute('data-min') === salawatMin);
    const m = +c.getAttribute('data-min');
    c.textContent = uiLang==='en' ? (m + ' min') : (({5:'٥',10:'١٠',15:'١٥',30:'٣٠'})[m] + ' د');
  });
}
(function () {
  const b = $('btnSalawat');
  if (b) b.onclick = () => {
    salawatOn = !salawatOn;
    try { if (window.GN && GN.setSalawatOn) GN.setSalawatOn(salawatOn); } catch (e) {}
    salawatPaint();
  };
  const bn = $('salawatBanner'), bar = $('salawatBar'), face = $('salawatFace');
  function placeBar() {
    if (!bn || !bar) return;
    const w = $('sceneWrap'); if (!w) return;
    const r = bn.getBoundingClientRect(), wr = w.getBoundingClientRect();
    bar.style.top = (r.bottom - wr.top) + 'px';
    bar.style.right = (wr.right - r.right) + 'px';
  }
  if (bar && face) {
    placeBar();
    face.addEventListener('click', () => { placeBar(); bar.classList.toggle('open'); });
    if (bn) bn.addEventListener('click', () => { placeBar(); bar.classList.toggle('open'); });
    document.addEventListener('pointerdown', ev => {
      if (bar.classList.contains('open') && !bar.contains(ev.target) && !(bn && bn.contains(ev.target)))
        bar.classList.remove('open');
    });
  }
  document.querySelectorAll('.sal-opt').forEach(c => {
    c.onclick = () => {
      salawatMin = +c.getAttribute('data-min');
      try { if (window.GN && GN.setSalawatInterval) GN.setSalawatInterval(salawatMin); } catch (e) {}
      salawatPaint();
      if (bar) bar.classList.remove('open');
      salawatPlay();
    };
  });
  salawatPaint();
})();
setInterval(() => { try { if (window.GN && GN.uiPing) GN.uiPing(); } catch (e) {} }, 20000);
setInterval(() => {
  if (!salawatOn || document.hidden) return;
  if (Date.now() - salawatLast >= salawatMin * 60000) salawatPlay();
}, 20000);


/* ---------- ORIGINAL SPRITE MAPPING — FIXED (ChatGPT set 4) --- */

// Frame order + dwell — FIVE-pose cycle (1.128, agent's build on
// Hilal's order): pose 5 is never visited. Measured reason: in the
// artwork itself pose 5 folds BOTH front legs high under the chest
// in all four variants (front lowest pixel 265-299 vs the 329 ground
// line) — a painted defect no order or timing can fix, since every
// six-pose order must pass through it. Dwell widths are set 4's,
// renormalised after dropping pose 5's slot (.22 of .78 total).
const CAMEL_FRAME_ORDER = [0, 4, 3, 1, 2];

const CAMEL_FRAME_ENDS = [
  0.28,
  0.45,
  0.68,
  0.85,
  1.00
];

// Four fixed camel variants
const CAMEL_VARIANTS = 4;

// Three poses in each sprite sheet
const CAMEL_FRAMES_PER_SHEET = 3;



/* ---------- six-pose sequence ---------- */

function camelFrame(u) {

  const phase = ((u % 1) + 1) % 1;

  for (let j = 0; j < CAMEL_FRAME_ENDS.length; j++) {
    if (phase < CAMEL_FRAME_ENDS[j]) {
      return CAMEL_FRAME_ORDER[j];
    }
  }

  return CAMEL_FRAME_ORDER[CAMEL_FRAME_ORDER.length - 1];
}


/* ---------- stable camel identity ---------- */

function getCamelSprite(u, variant) {

  const fixedVariant =
    ((Math.floor(Number(variant) || 0) % CAMEL_VARIANTS)
      + CAMEL_VARIANTS) % CAMEL_VARIANTS;

  // IMPORTANT:
  // Use the original biomechanical frame order.
  const poseIndex = camelFrame(u);

  // Each pose contains four camel variants.
  const absoluteCell =
    poseIndex * CAMEL_VARIANTS + fixedVariant;

  const cellsPerSheet =
    CAMEL_VARIANTS * CAMEL_FRAMES_PER_SHEET;

  const sheetIndex =
    Math.floor(absoluteCell / cellsPerSheet);

  const localCell =
    absoluteCell % cellsPerSheet;

  return {
    sheet: sheetIndex === 0
      ? ART.camelsA
      : ART.camelsB,

    sheetIndex,
    cell: localCell,
    poseIndex,
    variant: fixedVariant
  };
}


/* INDEPENDENT GAIT CLOCK */

const CAMEL_GAIT_DURATION = 3.5; // 1.129: was 3.2 — a slightly slower walk, per Hilal

let camelGaitTime = 0;

function updateCamelGait(dt, on) {
  if (!on) return;

  camelGaitTime += dt / 1000;

  if (camelGaitTime >= CAMEL_GAIT_DURATION) {
    camelGaitTime %= CAMEL_GAIT_DURATION;
  }
}

function getCamelGaitPhase(index) {
  const offset = index * 0.12;

  return (
    (camelGaitTime / CAMEL_GAIT_DURATION + offset) % 1
  );
}


/* ---------- endless caravan animation ---------- */

let _caravanFrozenPainted=false;
function caravanLoop(ts) {

  requestAnimationFrame(caravanLoop);

  /* 1.295 (Hilal: tap response slow everywhere — roads/satellite,
     home, all buttons/tabs): the caravan wrote transforms for
     8 camels + shadows + footprints on EVERY frame even while the
     home page was hidden behind the map, competing with every tap
     and with the map itself. Off the home page (or app hidden) it
     now writes nothing; returning home resumes in the same frame
     (dt is capped, so no jump). Frozen motion paints once, then
     also writes nothing until motion resumes. */
  if (curPage!=='home' || document.hidden) { lastTs=ts; return; }
  if (!camelEls.length) return;

  const dt = Math.min(
    250,
    ts - (lastTs || ts)
  );

  lastTs = ts;

  const on = motionWanted();
  if (!on && _caravanFrozenPainted) return;
  _caravanFrozenPainted=!on;

  updateCamelGait(dt, on);

  wrap.classList.toggle('frozen', !on);


  // Keep movement and gait synchronized
  if (on && dt > 0) {

    const distance =
      CARAVAN_SPEED * dt / 1000;

    SHIFT = (SHIFT + distance) % TRACK;

  }


  camelEls.forEach((d, i) => {

    /* ----- caravan position ----- */

    const x =
      ((SLOTS[i] - SHIFT) % TRACK + TRACK)
      % TRACK - CDW - 24;


    /* ----- gait phase: independent clock (set 2) ----- */

    const uu = getCamelGaitPhase(i);


    /* ----- body movement: frozen, as in approved 1.90 — set 4
       tests the frame correction ALONE, no other change ----- */

    const bob = 0;
    const sway = 0;


    /* ----- apply body movement ----- */

    d.style.transform =
      'translate3d(' +
      x.toFixed(2) + 'px,' +
      bob.toFixed(2) + 'px,0) ' +
      'rotate(' +
      sway.toFixed(2) + 'deg)';


    /* ----- sprite selection: original pose order (set 4) ----- */

    const sprite = getCamelSprite(
      uu,
      i % CAMEL_VARIANTS
    );

    if (d._h !== sprite.sheetIndex) {

      d.style.backgroundImage =
        'url(' + sprite.sheet + ')';

      d._h = sprite.sheetIndex;
    }

    d.style.backgroundPosition =
      (-sprite.cell * CDW) + 'px 0px';


    /* ----- ground shadow ----- */

    const shadowX =
      x - CDW * 0.26;

    camelShadows[i].style.transform =
      'translate3d(' +
      shadowX.toFixed(2) +
      'px,0,0) ' +
      'rotate(-3deg) scaleX(1)';


    /* ----- footprint timing ----- */

    const sIdx = Math.floor(uu * 2);

    if (lastStep[i] === undefined) {

      lastStep[i] = sIdx;
    }

    if (
      on &&
      sIdx !== lastStep[i] &&
      printPool.length
    ) {

      lastStep[i] = sIdx;

      const pr =
        printPool[
          printIdx++ % printPool.length
        ];

      pr.born = ts;

      pr.fx =
        x + CDW * 0.42 + (sIdx % 2) * 4;
    }

  });


  /* ---------- footprint particles ---------- */

  printPool.forEach(pr => {

    const age = (ts - pr.born) / 1000;

    if (age < 1.2) {

      const opacity =
        Math.max(0, 1 - age / 1.2) * 0.5;

      pr.puff.style.opacity =
        String(opacity);

      pr.puff.style.transform =
        'translate3d(' +
        (pr.fx - 5 + 7 * age) + 'px,' +
        (-3 * age) + 'px,0) ' +
        'scale(' +
        (1 + 1.1 * age) + ')';

    } else {

      pr.puff.style.opacity = '0';
    }

  });

}


/* ---------- start caravan ---------- */

/* 1.280 (Hilal: black screen 1-2 s at app open; the 1.185-1.188 splash
   recolouring failed and was reverted — this is a different cure):
   art.js is 2.3 MB of base64 camel sprites and rode the synchronous
   startup chain, so the WebView's first frame waited for it (and for
   decoding the sprite sheets in caravanInit). The home page — scene
   photo included — now paints first; the sprites load right after
   the first painted frame and the caravan walks in then. */
let _artState=ART?2:0;
function loadArtSoon(){
  if(_artState!==0)return;_artState=1;
  const sc=document.createElement('script');sc.src='art.js';
  sc.onload=()=>{_artState=2;ART=window.ART||null;if(ART&&!camelEls.length)caravanInit()};
  sc.onerror=()=>{_artState=0};
  document.body.appendChild(sc);
}
if(ART)caravanInit();
/* 1.345: sprites (2.3 MB) wait for idle so they never compete with
   first refresh/home render; caravan walks in a moment later. */
if(window.requestIdleCallback)requestIdleCallback(loadArtSoon,{timeout:2500});
else setTimeout(loadArtSoon,900);
requestAnimationFrame(caravanLoop);


/* =========================================================
   END CAMEL CARAVAN 1.81
   ========================================================= */
/* 1.344: first refresh (bridge reads + full home render) after first
   paint, not on the startup path. */
requestAnimationFrame(()=>requestAnimationFrame(()=>{try{refresh()}catch(e){}}));
/* 1.346: ask the modem for a fresh cell snapshot at open and repaint
   when it lands, instead of waiting for the 20 s interval below —
   the first snapshot can be the system's empty cache. */
try{if(GN&&GN.refreshSignal)GN.refreshSignal()}catch(e){}
setTimeout(()=>{try{refresh()}catch(e){}},800);
setInterval(refresh,2500);
// 1.83 (Hilal: live sync with the network): the 2.5s loop only re-reads the
// last snapshot, which can be up to 2 minutes old — pull a MODEM-fresh
// measurement every 20s while the app is visible so the ladders breathe
// with the network as he moves.
setInterval(()=>{if(!document.hidden&&GN&&GN.refreshSignal)GN.refreshSignal()},20000);

/* ---------- offline map (MapLibre vector engine + locally downloaded tiles) ---------- */
let mapObj=null,mapSatMode=false,mapMarkers=[],mapUserMarker=null,mapStyleOk=false,packRadius=500,packDownloading=false;
let navTarget=null,navKind='place',navArrowMarker=null,navTgtMarker=null,navB=null;
let journeyPin=null;
function rotDart(){if(!navArrowMarker||navB==null||!mapObj)return;const sp=navArrowMarker.getElement().firstChild;if(sp)sp.style.transform='rotate('+(navB-mapObj.getBearing())+'deg)'}
/* 1.360 (Hilal screenshot: phone east, pin east, arrow at the left
   edge and map north-up). Two faults together: no camera follow kept
   his arrow in view once the opening fit/bearing rotation moved it
   to the edge, and stale travel/walk evidence could hold yellow and
   an old bearing after he stopped facing the pin. Camera: while a
   visible target is armed in heading-up mode, keep the arrow inside
   a central safe box; recenter on the user/pin midpoint when both
   still fit with padding, otherwise on the arrow itself. Gestures
   and zoom are never fought. */
function keepNavArrowVisible(force){
  if(!mapObj||!navTarget||!myLoc||!headingUp||mapGesturing)return;
  if(typeof curPage!=='undefined'&&curPage!=='map')return;
  if(typeof navTargetHidden==='function'&&navTargetHidden())return;
  if(mapObj.isZooming&&mapObj.isZooming())return;
  const loc=(typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc;
  let pt,pin,w,h;
  try{
    pt=mapObj.project([loc.lng,loc.lat]);pin=mapObj.project([navTarget.lng,navTarget.lat]);
    const c=mapObj.getCanvas?mapObj.getCanvas():null;
    w=c&&(c.clientWidth||c.width);h=c&&(c.clientHeight||c.height);
    if(!w||!h){const el=mapObj.getContainer&&mapObj.getContainer();w=el&&el.clientWidth;h=el&&el.clientHeight}
  }catch(e){return}
  if(!pt||!pin||!w||!h)return;
  const safeX=w*0.18,safeY=h*0.20; /* arrow well off the edge; midpoint fit can keep pin visible too */
  if(pt.x>=safeX&&pt.x<=w-safeX&&pt.y>=safeY&&pt.y<=h-safeY)return;
  const now=Date.now();
  if(!force&&now-(keepNavArrowVisible._ts||0)<350)return;
  keepNavArrowVisible._ts=now;
  /* Shift that would put the midpoint at screen centre; use it only
     when both arrow and pin land inside 12% padding, else centre
     the arrow so it can never sit on the edge. */
  const mx=(pt.x+pin.x)/2,my=(pt.y+pin.y)/2;
  const dx=mx-w/2,dy=my-h/2;
  const fits=Math.abs(pt.x-dx-w/2)<=w*0.38&&Math.abs(pin.x-dx-w/2)<=w*0.38&&
             Math.abs(pt.y-dy-h/2)<=h*0.38&&Math.abs(pin.y-dy-h/2)<=h*0.38;
  if(Math.abs(dx)<3&&Math.abs(dy)<3)return; /* already midpoint-centred: no repeat jump/loop */
  if(!fits&&Math.abs(pt.x-w/2)<3&&Math.abs(pt.y-h/2)<3)return; /* arrow already centred */
  const center=fits?[(loc.lng+navTarget.lng)/2,(loc.lat+navTarget.lat)/2]:[loc.lng,loc.lat];
  try{
    if(mapObj.jumpTo)mapObj.jumpTo({center:center,zoom:mapObj.getZoom(),bearing:mapObj.getBearing()});
    else if(mapObj.easeTo)mapObj.easeTo({center:center,zoom:mapObj.getZoom(),bearing:mapObj.getBearing(),duration:250});
  }catch(e){}
}
/* 1.360 (Hilal: after closing and reopening it returned as before —
   arrow at the left edge, map north-up while phone and pin are east;
   initially bad, then good). Cause: reopening the map never re-ran
   the heading judge/bearing/camera: azimuth pushes only on change
   and sitting fixes throttle, so nothing corrected the opening
   north-up fit until he moved. One ordered resync on every map
   open/reopen, flight end, heading-up toggle and visibility return:
   judge first, then bearing from the map's ACTUAL bearing, then
   arrow+line, then camera keeps the arrow off the edge. */
function resyncHeadingUp(){
  if(!headingUp||!mapObj)return;
  if(typeof curPage!=='undefined'&&curPage!=='map')return;
  if(mapObj.isZooming&&mapObj.isZooming()){azDeferred=true;return}
  try{updatePtr();applyHeadingUp();updatePtr();renderNavLine();keepNavArrowVisible(true)}catch(e){}
}
/* 1.223 (Hilal's spec, 2026-12-04): the screen stays awake ONLY while
   the map page is open AND a navigation target is armed — leaving the
   map or backgrounding the app lets the screen sleep again. The
   platform Wake Lock is the whole mechanism: it auto-releases when the
   page hides, and syncWakeLock (called from showPage and on visibility
   return) re-acquires only while map+target still hold. No native
   keep-alive of any kind: exiting the Guardian still stops it. */
let wlSentinel=null,wlPending=false;
function wlRelease(){
  if(wlSentinel){const s=wlSentinel;wlSentinel=null;try{s.release()}catch(e){}}
}
function syncWakeLock(){
  const want=(curPage==='map'&&!!navTarget&&!document.hidden);
  if(!want){wlRelease();return}
  if(wlSentinel||wlPending)return;
  if(!('wakeLock' in navigator))return;
  wlPending=true;
  try{
    navigator.wakeLock.request('screen').then(s=>{
      wlPending=false;wlSentinel=s;
      try{s.addEventListener('release',()=>{if(wlSentinel===s)wlSentinel=null})}catch(e){}
      syncWakeLock();
    }).catch(()=>{wlPending=false});
  }catch(e){wlPending=false}
}
document.addEventListener('visibilitychange',syncWakeLock);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(resyncHeadingUp,60)}); /* 1.360 return from close/background resyncs */
window.addEventListener('pagehide',wlRelease);
function openMap(){
  /* 1.275 (Hilal's order: «نظام الخط المتقطع طبّقيه لكل الأوضاع —
     الإشارات والدبوس وعند الانطلاق من نقطة الصفر»): opening the
     map with a return target chosen (pin or nearest signal) or a
     journey pin armed now arms that same target for guidance, so
     the dashed line + arrow + colour judge run in every mode —
     signal, pin, and the zero-counter journey start alike — not
     only when navigation was opened through openMapAt. No camera
     flight: opening the map to look stays opening the map to look. */
  if(!navTarget){
    let t=null;try{t=arrowTargetObj()}catch(_){}
    if(journeyPin){navTarget={lat:journeyPin.lat,lng:journeyPin.lng};navKind='place'}
    else if(t){navTarget={lat:t.lat,lng:t.lng};navKind=t.kind||'place';
      if(navKind==='w')hideAllPlacePins();else focusPlaceAt(t.lat,t.lng)}
  }
  showPage('map');
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(resyncHeadingUp);
  setTimeout(resyncHeadingUp,400); /* 1.360 reopen resync even if phone still */
}
// 1.145 (Hilal, field report 2026-11-24): walking back to his start pin, the
// map opened on an unpainted view — roads cream-empty, satellite all black —
// until «موقعي» was pressed. His tile store was proven healthy (one press
// restored everything), so the fault is a stale view/source state after the
// return-navigation opening. Self-heal: shortly after any map opening,
// resize + repaint; if tiles still have not loaded, reload the style once so
// every tile is re-requested.
let mapHealT=null,mapHealT0=null;
function healMapSoon(){
  if(mapHealT)clearTimeout(mapHealT);
  if(mapHealT0)clearTimeout(mapHealT0);
  // 1.192: an early paint kick at 120 ms — the first frame after the page
  // switch is the one this WebView most often leaves black.
  mapHealT0=setTimeout(()=>{if(mapObj&&curPage==='map'){try{mapObj.resize();mapObj.triggerRepaint()}catch(e){}}},120);
  mapHealT=setTimeout(()=>{
    if(!mapObj||curPage!=='map')return;
    try{mapObj.resize();mapObj.triggerRepaint()}catch(e){}
    setTimeout(()=>{
      if(!mapObj||curPage!=='map')return;
      /* 1.297 (Hilal's video: navy seconds, then white, then roads):
         areTilesLoaded() is false on EVERY open — the hidden
         satellite source never loads its tiles in roads mode, and
         offline-missing tiles never load at all — so this reloaded
         the whole style ~1.5 s after every map opening: white
         background, every tile re-requested, seconds to repaint.
         Reloading cannot conjure missing tiles. Only a style that
         itself never loaded earns the reload; resize+repaint above
         remains the cure for the stale-view fault of 1.145. */
      let styleLoaded=true;
      try{styleLoaded=mapObj.loaded()}catch(e){}
      if(!styleLoaded){try{refreshMapStyle()}catch(e){}}
    },1200);
  },350);
}
let navLine=null;
function openMapAt(lat,lng,kind){
  /* 1.250 (Hilal's field report): after hiding the pin from the map,
     returning to it showed only the yellow target ring, no pin. Some
     return paths (home arrow tap, nearest place) never un-hid it.
     Central fix: opening navigation to a place un-hides any saved
     place at those coordinates, so pin + ring show together. */
  /* 1.259 (Hilal's field report, screenshot): heading to another pin
     still left the previous pin standing on the map. 1.252 hid only
     the previous navTarget, so a pin that was merely visible — just
     pinned, shown before an app restart, or never the armed target —
     survived every switch. Central rule now: opening navigation to
     a place shows THAT pin alone and hides every other saved pin
     (saved, never deleted — heading back to any of them shows it
     and hides the rest, in every switching path, since they all
     funnel through openMapAt). */
  /* 1.268 (Hilal's field report, screenshot): heading to a signal
     from the signal map left the previous direction's pin standing
     on the map beside the signal's yellow ring — signal targets
     never touched places, so the old pin survived. Now heading to
     a signal hides every saved pin (saved, never deleted), and
     heading back to a place shows it again via focusPlaceAt. */
  if(kind==='w')hideAllPlacePins();else focusPlaceAt(lat,lng);
  navTarget={lat:lat,lng:lng};navKind=kind||'place';
  /* 1.309 (Hilal's field verdict: «في العودة إلى مكان مثبّت نجاح
     مبهر في الجلوس والمشي، وعند الذهاب من الأماكن المحفوظة
     والمكان المثبّت الجديد هنا يحدث الخلل»). The three entries
     funnelled into this function with DIFFERENT arming state:
     the return chip alone set the return-target select to the
     place (and cleared startedOver) before opening, while the
     saved-places row and the newest-place card never did — and
     every entry carried whatever guidance state the last session
     left behind (gyro-gate anchor taken during a magnetic
     disturbance, colour/corridor verdicts for another heading),
     so the same pin could open slanted/yellow from one door and
     pin-up/green from another. Place entry is now armed HERE,
     centrally, exactly as the return chip armed it, with fresh
     guidance state: the select points at this place, the colour
     judge re-earns from the live witnesses (ptrKey reset), the
     heading smoothing re-seeds, and the gyro gate re-anchors on
     the next compass+game pair (the still-phone cap then guards
     from the entry heading exactly as 1.307). The newest-place
     journey counter is untouched (journeyPin below). */
  /* 1.310 (Hilal tested the signal map: «تعمل عمل الأماكن
     المحفوظة والمكان المثبّت الجديد» — the same fault). Signal
     doors (signal row, hunt best, nearest-signal button, return
     chip) funnelled in with the select unarmed or armed but
     ALWAYS with the stale guidance state 1.309 excluded kind
     'w' from clearing. Signal entry now arms HERE exactly as
     return-to-place: select 'w' (only when that option exists,
     so a hunt-best signal with no saved whisper cannot blank
     the select) and the same fresh guidance state. */
  {
    const _sel=$('arrowTarget');
    if(kind==='w'){
      if(_sel&&(!_sel.options||Array.from(_sel.options).some(o=>o.value==='w'))&&(state.whispers||[]).length)_sel.value='w';
    }else{
      const _pi=(state.places||[]).findIndex(p=>p.lat===lat&&p.lng===lng);
      if(_sel&&_pi>=0)_sel.value='p'+_pi;
    }
    startedOver=false;
    try{renderArrow();renderHomeArrow()}catch(_){}
    ptrKey='';smHeading=null;calmBeyondSince=0;calmBeyondDir=0;bearingAnimN=0;
    applyHeadingUp._tbSm=null;applyHeadingUp._tbKey='';applyHeadingUp._ts=0;
    applyHeadingUp._devB=0;applyHeadingUp._devBKey='';applyHeadingUp._revLatch=false;applyHeadingUp._devGate=false;applyHeadingUp._rotOn=false;applyHeadingUp._devSm=null;applyHeadingUp._frontSm=null;applyHeadingUp._travSm=null; /* 1.360 fresh entry: no stale deviation/reverse state from before close */
    headAnchor=null;gameAnchor=null;gatedHeading=null;
    headStableVal=null;gameStableVal=null;
  }
  if(!journeyPin||journeyPin.lat!==lat||journeyPin.lng!==lng)journeyPin=null;
  /* 1.160: open a LINE SESSION for the along-track counter — the origin is
     the saved place he is standing on (<=30 m) when there is one (the
     pin-to-pin case), otherwise his position right now; the baseline is
     that origin-to-target distance and never changes during the walk. */
  navLine=null;
  if(myLoc){let o={lat:myLoc.lat,lng:myLoc.lng};(state.places||[]).forEach(p=>{if(hav(myLoc.lat,myLoc.lng,p.lat,p.lng)<=30)o={lat:p.lat,lng:p.lng}});if(hav(o.lat,o.lng,lat,lng)>=1)navLine={oLat:o.lat,oLng:o.lng,tLat:lat,tLng:lng}}
  locCadence();
  openMap();
  /* 1.289: fly in the same frame when the map already exists (the
     old 150 ms poll added its whole first tick to every pin tap);
     poll at 50 ms only while the engine is still loading. */
  let n=0,iv=null;
  const go=()=>{
    n++;
    if(mapObj){if(iv)clearInterval(iv);
      /* 1.178 (Hilal, field verdict 2026-11-25 10:36): 1.177's zoom cap
         did NOT cure the far-tap black screen, and his second screenshot
         disproved the coverage theory — after pressing «موقعي» the SAME
         frame painted fully, tiles and all. The one call that differs
         between the broken path and every working path (near tap,
         «موقعي») is fitBounds itself: on this WebView it settles the
         camera without ever painting. So compute the fit with
         cameraForBounds (same z14 cap / 110 padding as 1.177) but travel
         with flyTo — the motion that has never failed him — then verify
         on arrival that the target is truly inside the view; if it is
         not, fly straight to the target. */
      if(myLoc&&hav(myLoc.lat,myLoc.lng,lat,lng)>400){
        let cam=null;
        try{cam=mapObj.cameraForBounds([[myLoc.lng,myLoc.lat],[lng,lat]],{padding:110,maxZoom:14})}catch(e){}
        const _flyB=(headingUp&&myLoc)?brg(myLoc.lat,myLoc.lng,lat,lng):mapObj.getBearing(); /* 1.360 opening flight lands pin-up in heading-up mode, not north-up */
        if(cam&&cam.center)mapObj.flyTo({center:cam.center,zoom:Math.min(cam.zoom,14),bearing:_flyB});
        else mapObj.flyTo({center:[lng,lat],zoom:14,bearing:_flyB});
        /* 1.192: verify + repaint the moment the flight ends (moveend),
           with a 900 ms fallback timer. 1.191 waited a flat 1800 ms —
           when the first flight settled unpainted on this WebView, that
           wait WAS the ~2 s of black in Hilal's 2026-11-27 recording. */
        let verified=false;
        const verify=()=>{
          if(verified)return;verified=true;
          if(!mapObj||curPage!=='map')return;
          let inside=false;
          try{inside=mapObj.getBounds().contains([lng,lat])}catch(e){}
          if(!inside){try{mapObj.flyTo({center:[lng,lat],zoom:14,bearing:(headingUp&&myLoc)?brg(myLoc.lat,myLoc.lng,lat,lng):mapObj.getBearing()})}catch(e){}}
          resyncHeadingUp(); /* 1.360 flight end: bearing/arrow/camera truthful at once */
          try{mapObj.triggerRepaint()}catch(e){}
        };
        try{mapObj.once('moveend',verify)}catch(e){}
        setTimeout(verify,900);
      }
      else mapObj.flyTo({center:[lng,lat],zoom:Math.max(mapObj.getZoom(),14),bearing:(headingUp&&myLoc)?brg(myLoc.lat,myLoc.lng,lat,lng):mapObj.getBearing()});
      updateNav();renderCompass();healMapSoon();}
    else if(n>72&&iv)clearInterval(iv);
  };
  go();if(!mapObj)iv=setInterval(go,50);
}
function nearestPlace(){
  const pl=state.places||[];
  if(!pl.length||!myLoc)return pl[0]||null;
  let best=null,bd=1e18,near=pl[0],nd2=1e18;
  pl.forEach(p=>{const d=hav(myLoc.lat,myLoc.lng,p.lat,p.lng);if(d<nd2){nd2=d;near=p}if(d>30&&d<bd){bd=d;best=p}});
  return best||near;
}
/* 1.285 (Hilal's field video): switching roads -> satellite flashed
   for about a second — navy background and road lines only, the
   "reflection" he filmed. Cause: setStyle threw the painted roads
   away instantly, and the satellite style has no background layer,
   so until the raster tiles arrived the canvas showed the navy
   container under the surviving line/symbol layers; the raster
   fade-in then blended over it. Fix: ONE unified style carries
   both layers from the start and switching never calls setStyle.
   The satellite raster sits right above the background with
   raster-fade-duration 0; heading to satellite makes it visible
   UNDER the still-painted roads and only hides the road-only
   layers once the satellite source reports its tiles loaded, so
   there is no frame with neither map painted. Heading back shows
   the roads and hides the raster in the same synchronous block
   (the vector source never unloaded), so that direction is
   instant too. Rapid toggling is sequenced: a stale wait can
   never hide the roads after he has already switched back. */
let mapLayerSeq=0;
function satLineLayer(l){return l.type==='line'&&(l['source-layer']==='transportation'||l['source-layer']==='boundary')}
function roadOnlyLayer(l){return l.type!=='background'&&l.type!=='symbol'&&!satLineLayer(l)}
/* 1.289 (Hilal's field video): white building squares stood on the
   satellite for about a second after switching. The 1.285 switch
   keeps the painted roads UNDER the arriving raster until its
   tiles report loaded — but the light fill layers (building
   hsl(35,8%,85%), building-3d, landuse, park, water…) are opaque
   pale polygons, so over the satellite they read as white squares
   for exactly that wait. Fills now hide in the same synchronous
   block that reveals the raster; the background, road/boundary
   lines and labels stay as the underlay, so no frame is navy-empty
   and no pale square ever sits on the satellite. Returning to
   roads restores every fill via applyMapLayerPaint(false). */
function satFillLayer(l){return l.type==='fill'||l.type==='fill-extrusion'}
/* 1.290 (Hilal): after the white squares left the satellite, the
   road fills came back with a slight delay on returning to roads.
   Cause: 1.289 hid fills with layout visibility 'none', which
   drops their prepared tile buckets; re-showing waits for the
   worker to rebuild them. Fills (and the other road-only lines)
   now hide by opacity 0 instead, so their buckets stay prepared
   under the satellite and returning to roads is a paint change
   in the same frame. Every opacity/background transition is
   pinned to 0 ms in the unified style, so no 300 ms default
   fade stands between the tap and the squares either. */
function roadOpacityProp(l){return l.type==='fill-extrusion'?'fill-extrusion-opacity':l.type==='fill'?'fill-opacity':'line-opacity'}
function roadOpacityValue(l,sat){
  if(sat)return 0;
  const p=roadOpacityProp(l);
  return (l.paint&&l.paint[p]!==undefined)?l.paint[p]:1;
}
function mapStyleUnified(){
  const st=JSON.parse(JSON.stringify(window.MAP_STYLE_ROADS));
  st.sources.satimg={type:'raster',tiles:['https://app.local/sat/{z}/{x}/{y}'],tileSize:256,maxzoom:18,attribution:'\u00a9 Esri, Maxar, Earthstar Geographics'};
  const layers=[];
  st.layers.forEach(l=>{
    layers.push(l);
    if(l.type==='background'){
      l.paint=Object.assign({},l.paint,{'background-color-transition':{duration:0,delay:0}});
      if(mapSatMode)l.paint=Object.assign({},l.paint,{'background-color':'#0d1420'});
      layers.push({id:'satimg',type:'raster',source:'satimg',
        layout:{visibility:mapSatMode?'visible':'none'},
        paint:{'raster-fade-duration':0,'raster-opacity':mapSatMode?1:0,'raster-opacity-transition':{duration:0,delay:0}}});
    }else if(roadOnlyLayer(l)||satLineLayer(l)){
      const p=roadOpacityProp(l);
      l.paint=Object.assign({},l.paint,{[p+'-transition']:{duration:0,delay:0}});
      if(mapSatMode&&roadOnlyLayer(l))l.paint=Object.assign({},l.paint,{[p]:0});
      else if(mapSatMode&&satLineLayer(l))l.paint=Object.assign({},l.paint,{'line-opacity':0.45});
    }
  });
  st.layers=layers;
  return st;
}
/* 1.297 (Hilal: roads/satellite tap feels slow): classified layer
   lists are cached once instead of re-walking all 110 style layers
   and re-deriving types on every tap, and the redundant
   setLayoutProperty('visibility','visible') per road layer is gone
   — since 1.290 road layers hide by opacity only, their visibility
   is never 'none', so ~70 layout writes per tap bought nothing and
   each one re-ran style layout on the tap frame. */
let _layerLists=null,_satWarmed=false;
function layerLists(){
  if(_layerLists)return _layerLists;
  const bg=[],road=[],line=[],fill=[];
  window.MAP_STYLE_ROADS.layers.forEach(l=>{
    if(l.type==='background')bg.push(l);
    else if(satFillLayer(l)){fill.push(l);road.push(l)}
    else if(roadOnlyLayer(l))road.push(l);
    else if(satLineLayer(l))line.push(l);
  });
  _layerLists={bg:bg,road:road,line:line,fill:fill};
  return _layerLists;
}
function applyMapLayerPaint(sat){
  if(!mapObj||!mapObj.getLayer||!mapObj.getLayer('satimg'))return false;
  const L=layerLists();
  L.bg.forEach(l=>{try{mapObj.setPaintProperty(l.id,'background-color',sat?'#0d1420':((l.paint&&l.paint['background-color'])||'#f8f4f0'))}catch(e){}});
  /* 1.290: opacity, never visibility — buckets stay prepared,
     so the squares return in the same frame as the tap. */
  L.road.forEach(l=>{try{mapObj.setPaintProperty(l.id,roadOpacityProp(l),roadOpacityValue(l,sat))}catch(e){}});
  L.line.forEach(l=>{try{mapObj.setPaintProperty(l.id,'line-opacity',sat?0.45:((l.paint&&l.paint['line-opacity']!==undefined)?l.paint['line-opacity']:1))}catch(e){}});
  /* 1.297: once warmed (see warmSatTiles), the raster stays
     visible at opacity 0 under the roads instead of visibility
     'none', so its tiles stay loaded and every later switch is a
     paint change in the tap frame, both directions. */
  try{
    if(sat||_satWarmed)mapObj.setLayoutProperty('satimg','visibility','visible');
    mapObj.setPaintProperty('satimg','raster-opacity',sat?1:0);
  }catch(e){}
  return true;
}
/* 1.297: after the roads first reach idle, warm the satellite
   tiles in the background at opacity 0 under the painted roads.
   The first satellite tap then no longer pays the whole raster
   tile load from disk; it is the same paint change as every
   later switch. Roads paint first — warming never competes
   with the opening frame. */
function warmSatTiles(){
  if(!mapObj||mapSatMode||_satWarmed)return;
  _satWarmed=true;
  try{
    mapObj.setLayoutProperty('satimg','visibility','visible');
    mapObj.setPaintProperty('satimg','raster-opacity',0);
  }catch(e){_satWarmed=false}
}
function refreshMapStyle(forceTiles){
  /* 1.297: a fresh style drops the warmed raster tiles; forget
     the warm flag so the next idle warms them again. */
  _satWarmed=false;
  /* 1.312 (Hilal's screenshot after a 500 km «مركز الخريطة الحالي»
     pack: satellite map with large navy voids): tiles the map had
     requested BEFORE the download — transparent PNG for missing
     satellite, 404 for missing vector — stay in MapLibre's tile
     cache, and a diffed setStyle with identical sources never
     re-requests them, so the voids stood forever over tiles now
     on the phone. After a pack lands (or tiles are cleared) the
     style reloads with diff:false so every tile is re-asked. */
  if(mapObj)mapObj.setStyle(localizeStyle(mapStyleUnified()),forceTiles?{diff:false}:undefined);
}
/* 1.189: the map engine (803 KB of code) no longer rides the startup
   script chain — the home scene starts without waiting for it. The
   engine loads the first time the map page is opened; initMap keeps
   its own absence guard as the safety net. */
let _mapLibState=0,_mapLibWaiters=[];
/* 1.289 (Hilal's last order: speed the map opening): the fixed 60 ms
   setTimeout before initMap and the 120 ms poll while a preload was
   in flight were pure waiting on the tap-to-map path. Ready engine
   opens in the same frame; a tap during preload registers a waiter
   the preload itself releases the moment both scripts land. */
function _mapLibDone(ok){
  _mapLibState=ok?2:0;
  /* 1.297: register the Arabic shaping plugin the moment the
     engine lands (idle warm included) instead of at map creation —
     its 417 KB worker load then happens in idle time, not between
     the map tap and the first Arabic label. initMap keeps its own
     guard as the safety net. */
  if(ok){try{
    if(maplibregl.getRTLTextPluginStatus&&maplibregl.getRTLTextPluginStatus()==='unavailable')
      maplibregl.setRTLTextPlugin('https://app.local/rtl-text.js', true);
  }catch(e){}}
  const w=_mapLibWaiters;_mapLibWaiters=[];
  w.forEach(f=>{try{f()}catch(e){}});
}
function _loadMapLib(){
  _mapLibState=1;
  /* 1.280: style.js (42 KB map style) left the startup chain too; it
     loads here, in parallel with the engine, on first map open. */
  let left=2,failed=false;
  const done=ok=>{if(!ok)failed=true;if(--left===0)_mapLibDone(!failed)};
  [['maplibre-gl.js',()=>!!window.maplibregl],['style.js',()=>!!window.MAP_STYLE_ROADS]].forEach(([src,ready])=>{
    if(ready()){done(true);return}
    const sc=document.createElement('script');sc.src=src;
    sc.onload=()=>done(true);sc.onerror=()=>done(false);
    document.body.appendChild(sc);
  });
}
function ensureMapLib(){
  if(window.maplibregl&&window.MAP_STYLE_ROADS){initMap();return}
  _mapLibWaiters.push(initMap);
  if(_mapLibState!==1)_loadMapLib();
}
/* 1.192: warm the engine script in the background once the home page has
   settled (4 s after startup), so the first map tap of a session no longer
   pays the 803 KB script load — the other half of the ~2 s black in
   Hilal's 2026-11-27 recording. Script only: the map itself is still
   created lazily at first open, exactly as 1.189 intended, and
   ensureMapLib's state machine above already handles a preload in
   flight (state 1) or finished (state 2) when the tap comes. */
/* 1.289: warm at first idle instead of a flat 4 s — the home page
   paints first (1.288), then the engine parses in idle time, so an
   early map tap rarely pays the 785 KB script load; the 2.5 s
   timeout caps the wait on a busy phone. */
(function(){
  const warm=()=>{if(!window.maplibregl&&_mapLibState===0)_loadMapLib()};
  if(typeof requestIdleCallback==='function')requestIdleCallback(warm,{timeout:2500});
  else setTimeout(warm,1500);
})();
function initMap(){
  if(!GN)return;
  if(!window.maplibregl||!window.MAP_STYLE_ROADS){
    $('mapView').innerHTML='<p class="dim" style="padding:16px">'+L('تعذّر تحميل محرك الخريطة على هذا الهاتف.','The map engine could not load on this phone.')+'</p>';
    fillPackCenters();refreshPackEst();renderPacks();renderLocStatus();updatePackButtons();
    return;
  }
  if(!mapObj){
    try{
      // Arabic/Hebrew shaping plugin — MapLibre normally fetches it from a CDN,
      // which is useless offline; bundled and served from app.local instead (1.31).
      if(maplibregl.getRTLTextPluginStatus&&maplibregl.getRTLTextPluginStatus()==='unavailable')
        maplibregl.setRTLTextPlugin('https://app.local/rtl-text.js', true);
    }catch(e){}
    try{
      mapObj=new maplibregl.Map({container:'mapView',style:localizeStyle(mapStyleUnified()),
        center:myLoc?[myLoc.lng,myLoc.lat]:[57.83,22.38],zoom:11,
        attributionControl:false /* 1.246: no info button/text on the map (roads + satellite) at Hilal's order; source credit stays in the text below the map */,minZoom:7,maxZoom:18});
      mapObj.addControl(new maplibregl.NavigationControl({showCompass:false}));
      mapObj.on('load',()=>{mapStyleOk=true;renderMapPlaces();renderMapUser();resyncHeadingUp()});
      mapObj.once('idle',()=>{warmSatTiles()}); /* 1.297 */
      mapObj.on('style.load',()=>{updateNav();renderMapUser();try{mapObj.once('idle',()=>{warmSatTiles()})}catch(e){}}); /* 1.297 re-warm */
      /* 1.350: arrow re-aims on EVERY rotate, gesturing or not —
         pinch-rotate/zoom turned the map under a frozen arrow,
         then it snapped at gesture end. Zoom frames coalesce
         through scheduleAzRender (judge/arrow/line live, bearing
         write still never fights the zoom). */
      mapObj.on('rotate',()=>{rotDart();updatePtr();renderNavLine()});
      mapObj.on('zoom',()=>{scheduleAzRender()});
      /* 1.265: track real user gestures (originalEvent) so heading-up
         bearing writes never fight pinch zoom/pan/rotate. */
      ['movestart','zoomstart','rotatestart'].forEach(ev=>mapObj.on(ev,e=>{if(e&&e.originalEvent)mapGesturing=true}));
      ['moveend','zoomend','rotateend'].forEach(ev=>mapObj.on(ev,()=>{
        /* 1.350: one ordered resync at every zoom/gesture end —
           judge first, then map bearing, then arrow+line same
           frame — whether the zoom was a pinch, the +/- buttons
           or a flyTo zoom (programmatic zooms never set
           mapGesturing, so they used to skip the bearing resync). */
        if(mapGesturing)mapGesturing=false;
        if(!(mapObj.isZooming&&mapObj.isZooming())&&(azDeferred||headingUp)){
          azDeferred=false;updatePtr();applyHeadingUp();updatePtr();renderMapUser();renderNavLine();keepNavArrowVisible(true);scheduleAzRender()}})); /* 1.360 every flight/gesture end resyncs, not only deferred azimuth */
      // (1.100: the TEMP DIAGNOSTIC error box from the 1.81 blank-band
      // hunt was removed for good at Hilal's order — the hunt is over.)

      /* 1.312 (Hilal: «تعليق في الخريطة» after the 500 km map-centre
         pack; «الموقع الحالي لا توجد به مشاكل»): with «مركز الخريطة
         الحالي» selected, EVERY moveend re-ran the pack estimate —
         heading-up bearing writes included — and the estimate was a
         synchronous native stat-check of ~48k tile files for the
         500 km quality, freezing the map thread again and again
         while tiles were trying to paint (the navy voids). The
         centre estimate now re-runs only after the centre truly
         moved (5 km at 500 km radius, 500 m at 25/50), and the
         scan itself runs off-thread (packInfoAsync below). */
      let _centreEstAt=null;
      mapObj.on('moveend',()=>{
        if($('packCenter').value!=='center')return;
        const c=mapObj.getCenter();
        const gate=Math.max(500,packRadius*10);
        if(_centreEstAt&&_centreEstAt.radius===packRadius&&hav(_centreEstAt.lat,_centreEstAt.lng,c.lat,c.lng)<gate)return;
        _centreEstAt={lat:c.lat,lng:c.lng,radius:packRadius};
        refreshPackEst();
      });
    }catch(e){
      $('mapView').innerHTML='<p class="dim" style="padding:16px">'+L('محرك الخريطة المتجهية (WebGL) لا يعمل على هذا الهاتف.','The vector map engine (WebGL) does not work on this phone.')+'</p>';
    }
  }
  /* 1.289: resize on the next frame (was a flat 80 ms), and the pack
     card's heavy native scans (listPacks tiles-tree walk, packInfo
     ~8.6k stat checks) leave the map-opening path entirely — they
     run just after the map's first painted frame via the same
     deferral 1.288 proved at boot. The map itself paints first. */
  const kick=()=>{if(mapObj)try{mapObj.resize()}catch(e){}renderMapPlaces();renderMapUser()};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(kick);else setTimeout(kick,0);
  healMapSoon();
  renderLocStatus();updatePackButtons();
  deferPackWork();
}
function setMapLayer(sat){
  if(!mapObj)return;
  const seq=++mapLayerSeq;
  mapSatMode=sat;
  $('btnLayerRoads').classList.toggle('gold',!sat);
  $('btnLayerSat').classList.toggle('gold',sat);
  /* 1.285: no setStyle on switch (see mapStyleUnified) — visibility
     only, roads painted underneath until the satellite tiles are
     truly loaded. Fallback to a full style refresh only if the
     unified layer is somehow absent. */
  if(!mapObj.getLayer||!mapObj.getLayer('satimg')){refreshMapStyle();return}
  if(!sat){applyMapLayerPaint(false);return}
  /* 1.289: pale fills (buildings above all) hide NOW, with the
     raster reveal — never white squares on the satellite while its
     tiles load. Lines/labels/background remain the underlay.
     1.290: hide by opacity 0, not visibility, so returning to
     roads restores them instantly (see roadOpacityProp). */
  layerLists().fill.forEach(l=>{try{mapObj.setPaintProperty(l.id,roadOpacityProp(l),0)}catch(e){}});
  try{
    mapObj.setLayoutProperty('satimg','visibility','visible');
    mapObj.setPaintProperty('satimg','raster-opacity',1);
  }catch(e){}
  /* 1.297: warmed tiles are already loaded — finish in the tap
     frame. Otherwise finish on the source's own loaded event
     instead of a 150 ms first check plus 100 ms polling, which
     added up to a quarter second after the tiles were ready;
     the poll remains only as a 50 ms safety net with the same
     4 s cap and the same stale-sequence guard. The vacuous-true
     trap is avoided by requiring a sourcedata event for satimg
     reporting loaded, or a poll check after requests register. */
  let satReady=false;
  try{satReady=_satWarmed&&mapObj.isSourceLoaded('satimg')}catch(e){}
  if(satReady){applyMapLayerPaint(true);return}
  const t0=Date.now();
  let finished=false;
  const finish=()=>{if(finished)return;finished=true;applyMapLayerPaint(true)};
  const onData=e=>{
    if(seq!==mapLayerSeq||!mapSatMode||!mapObj){try{mapObj&&mapObj.off('sourcedata',onData)}catch(_){}return}
    if(e&&e.sourceId==='satimg'&&e.isSourceLoaded){try{mapObj.off('sourcedata',onData)}catch(_){}finish()}
  };
  try{mapObj.on('sourcedata',onData)}catch(e){}
  const wait=()=>{
    if(finished)return;
    if(seq!==mapLayerSeq||!mapSatMode||!mapObj){try{mapObj&&mapObj.off('sourcedata',onData)}catch(_){}return}
    let loaded=false;
    try{loaded=mapObj.isSourceLoaded('satimg')}catch(e){}
    if(loaded||Date.now()-t0>4000){try{mapObj.off('sourcedata',onData)}catch(_){}finish();return}
    setTimeout(wait,50);
  };
  setTimeout(wait,50);
}
/* 1.189 (Hilal's rule): the map can only HIDE a place — deletion lives
   in Saved Places alone. A hidden place stays saved; showing it again
   from any saved list brings it back onto the map. */
function unhidePlace(p){
  if(!p||!p.hidden)return;
  p.hidden=false;
  GN&&GN.savePlaces(JSON.stringify(state.places||[]));
  try{renderMapPlaces()}catch(_){}
}
/* 1.259: show the navigation target pin alone — un-hide every saved
   place at the target coordinates and hide every other saved place,
   in one save + one repaint. Places stay saved; heading to another
   pin reverses it. Returns whether anything changed. */
function focusPlaceAt(lat,lng){
  let changed=false;
  (state.places||[]).forEach(p=>{
    const wantHidden=!(p.lat===lat&&p.lng===lng);
    if(!!p.hidden!==wantHidden){p.hidden=wantHidden;changed=true}
  });
  if(!changed)return false;
  GN&&GN.savePlaces(JSON.stringify(state.places||[]));
  try{renderMapPlaces()}catch(_){}
  return true;
}
/* 1.268: heading to a signal hides every saved pin, so the previous
   direction's pin never stands beside the signal ring. Places stay
   saved; heading back to any of them shows it (focusPlaceAt).
   Returns whether anything changed. */
function hideAllPlacePins(){
  let changed=false;
  (state.places||[]).forEach(p=>{
    if(!p.hidden){p.hidden=true;changed=true}
  });
  if(!changed)return false;
  GN&&GN.savePlaces(JSON.stringify(state.places||[]));
  try{renderMapPlaces()}catch(_){}
  return true;
}
/* 1.278 (Hilal's order): closing the app while heading to a pin and
   reopening left that pin standing on the map. On the first state
   load of a fresh open, hide every saved pin once (places stay
   saved; heading back to any of them shows it via focusPlaceAt).
   Later refreshes must not re-hide a pin he has since headed to. */
function hidePinsOnStartup(){
  if(startupPinsHidden||!Array.isArray(state.places))return false;
  startupPinsHidden=true;
  return hideAllPlacePins();
}
/* 1.251 (Hilal's order): hiding the pin hides the yellow target ring
   with it — the ring never stays alone on the map. The ring is drawn
   by updateNav for the armed navTarget, so it is gated on the target
   place's visibility: hidden place at the target coordinates (and no
   visible place there) means no ring. Signal targets (kind 'w') are
   not places and keep their ring. Returning un-hides the place
   (1.250), so pin + ring come back together. */
function navTargetHidden(){
  if(!navTarget||navKind==='w')return false;
  let hidden=false;
  for(const p of (state.places||[])){
    if(p.lat===navTarget.lat&&p.lng===navTarget.lng){
      if(!p.hidden)return false;
      hidden=true;
    }
  }
  return hidden;
}
let _placesSig=null;
/* 1.357 (Hilal's screenshot): with another pin on the map, Hide did
   not hide. The old handlers hid only the FIRST place matching
   name+coordinates, so a second saved place standing at the very
   same spot (pinned again on a later visit) stayed drawn there and
   the pin looked unhidden; a stale editor flag could also make
   renderMapPlaces return without repainting. One central hide now:
   every saved place at the intended pin's coordinates hides (the
   place stays saved, never deleted), a pin elsewhere is untouched,
   the editor flag clears and the marker signature resets so the
   repaint always happens. */
function hidePlacePin(p){
  const arr=(state.places||[]).map(q=>(q.lat===p.lat&&q.lng===p.lng)?{...q,hidden:true}:q);
  GN&&GN.savePlaces(JSON.stringify(arr));state.places=arr;
  placeEditOpen=false;_placesSig=null;
  try{renderMapPlaces()}catch(_){}
  try{renderPlaces()}catch(_){}
  try{renderArrow()}catch(_){}
  try{updateNav()}catch(_){} /* ring, line and numbers leave with the pin */
}
function renderMapPlaces(){
  if(!mapObj||placeEditOpen)return;
  /* 1.297: reopening the map rebuilt every pin marker (DOM +
     popup) even when nothing changed. Same places, same language,
     same visible count: the standing markers are already right. */
  const sig=uiLang+'|'+JSON.stringify((state.places||[]).map(p=>[p.name,p.lat,p.lng,p.hidden?1:0,p.savedAt||0]));
  if(sig===_placesSig&&mapMarkers.length===(state.places||[]).filter(p=>!p.hidden).length)return;
  _placesSig=sig;
  mapMarkers.forEach(m=>m.remove());mapMarkers=[];
  (state.places||[]).forEach(p=>{
    if(p.hidden)return;
    const el=document.createElement('div');el.className='pin';el.textContent='📍';
    const pop=new maplibregl.Popup({offset:20,closeButton:false,closeOnClick:true,maxWidth:'195px'});
    const dv=document.createElement('div');dv.className='pinPop';
    dv.innerHTML='<div class="pinPopName">📍 '+p.name+'</div><div class="dim">'+placeSavedLabel(p)+'</div>';
    // 1.161 (Hilal): rename right here, at the pin — an inline editor in
    // the popup, saved by value-match exactly like the popup delete.
    const ren=document.createElement('button');ren.className='pinRen';ren.textContent=L('✎ تغيير الاسم','✎ Rename');
    ren.addEventListener('click',e=>{
      e.stopPropagation();e.preventDefault();
      placeEditOpen=true;
      const inp=document.createElement('input');inp.className='pinNameInp';inp.value=p.name;
      const save=document.createElement('button');save.className='pinRen';save.textContent=L('حفظ','Save');
      // 1.355 (Hilal's screenshot): pinning in direction mode opened
      // this editor with Save alone — no way to hide/cancel. Hide sits
      // beside Save; it closes without saving the typed name and hides
      // the pin (place stays saved), exactly like the popup hide below.
      const hide=document.createElement('button');hide.className='pinDel';hide.textContent=L('إخفاء من الخريطة','Hide from map');
      const btns=document.createElement('div');btns.className='pinEditBtns';btns.appendChild(save);btns.appendChild(hide);
      dv.innerHTML='';dv.appendChild(inp);dv.appendChild(btns);inp.focus();inp.select();
      hide.addEventListener('click',ev=>{
        ev.stopPropagation();ev.preventDefault();
        try{pop.remove()}catch(_){}
        hidePlacePin(p); /* 1.357: hides even with another pin standing */
      });
      save.addEventListener('click',ev=>{
        ev.stopPropagation();ev.preventDefault();
        placeEditOpen=false;
        const nn=inp.value.trim();
        if(nn&&nn!==p.name){
          const arr=(state.places||[]).slice();
          let idx=arr.findIndex(q=>q.name===p.name&&q.lat===p.lat&&q.lng===p.lng);
          if(idx<0)idx=arr.indexOf(p);
          if(idx>=0){preservePlaceTime(p);arr[idx]={...p,name:nn,hidden:!!p.hidden};GN&&GN.savePlaces(JSON.stringify(arr));state.places=arr}
        }
        try{pop.remove()}catch(_){}
        try{renderMapPlaces()}catch(_){}
        try{renderPlaces()}catch(_){}
        try{renderArrow();renderHomeArrow()}catch(_){}
      });
    });
    dv.appendChild(ren);
    const del=document.createElement('button');del.className='pinDel';del.textContent=L('إخفاء من الخريطة','Hide from map');
    del.addEventListener('click',e=>{
      // 1.189 (Hilal): this button used to DELETE the place; now the map
      // only hides it — matched by VALUE (name+coords) with a reference
      // fallback, exactly like the old delete. The place stays saved;
      // deletion lives in Saved Places alone, and showing the place
      // from a saved list un-hides it.
      e.stopPropagation();e.preventDefault();
      try{pop.remove()}catch(_){}
      hidePlacePin(p); /* 1.357: hides even with another pin standing;
                           1.251: the yellow ring leaves with it, at once */
    });
    dv.appendChild(del);pop.setDOMContent(dv);
    const mk=new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat([p.lng,p.lat])
      .setPopup(pop).addTo(mapObj);
    mapMarkers.push(mk);
  });
}
/* 1.248 (Hilal's field report, 2026-12-16: the arrow and the circle
   still jump, and the direction to the pin draws late). Causes found:
   (a) the dot and halo were planted on the RAW fix every second, so
   GPS wander teleported them; (b) the pointer glide was per-CALL, so
   while walking (azimuth steady, calls only on the 1 s fix) it crept
   15-40% per second and lagged seconds behind; (c) a CSS transform
   transition on .mePtr/.meDot double-smoothed on top of the JS glide.
   Fix: dispLoc glides toward each raw fix frame by frame (slow tau
   while the jump is inside the fix's own accuracy = wander, fast tau
   for a real move), the pointer glide is TIME-based with a rAF
   continuation so it finishes even between fixes, and the CSS
   transitions are gone. myLoc stays raw for saving/arrival/distance. */
let dispLoc=null,dispGoal=null,dispAnim=false,dispLastTs=0;
let dispGoalHist=[],dispWalking=false;
/* 1.275 (Hilal's discovery: «الدائرة الزرقاء تتحرك تلقائيًا لثوانٍ،
   ربما هذا سبب تأخر الأخضر» + «عدم ثبات الدائرة الزرقاء أتوقع هو
   سبب تعبنا — اجعل ثباتها محور الإصلاح»). He is right: the dot
   glided with tau 2.0 s inside the fix accuracy, so after every fix
   it crept for seconds (exponential tail to the 0.3 m snap), lagged
   ~3 m behind him walking, cut every corner, and the colour judge's
   travel trail — sampled from this dot — inherited the lag, so green
   returned seconds late after correcting course. Measured in
   simulation (GPS wander, acc 5): standing, the old dot travelled
   ~50 m of path in a minute chasing wander; after stopping it kept
   moving ~25 m over the next half minute. Fix, stability first:
   walking is detected from the raw fixes themselves (net >=3 m over
   the last 4 fixes with path efficiency >0.6 — wander cannot fake
   it); while walking the dot follows with tau 0.65 (lag under a
   metre, true direction, no corner cutting); while NOT walking the
   dot is FROZEN — wander no longer moves it at all — unless the fix
   is persistently far (>3.5 m, then a slow approach, or beyond
   accuracy, faster), and the creep tail ends with a 1.0 m snap
   instead of 0.3 m. Standing dot path in simulation falls by
   roughly half to three quarters, and movement after stopping
   likewise; distance/arrival already used the raw fix, untouched. */
function dispTau(from,goal,walking){
  const d=hav(from.lat,from.lng,goal.lat,goal.lng);
  const acc=(isFinite(+goal.acc)&&+goal.acc>0)?+goal.acc:10;
  if(d>80)return 0.25;              /* a real relocation: catch up fast */
  if(walking)return 0.65;           /* walking: follow truly, small lag */
  return d>acc?0.7:1.4;             /* stationary far fix: approach, then freeze */
}
function dispStep(now){
  if(!dispLoc||!dispGoal)return true;
  const dt=dispLastTs?Math.min(0.034,(now-dispLastTs)/1000):0.016; /* 1.255: cap a frame's step — glide only, no jump after a pause */
  dispLastTs=now;
  const d=hav(dispLoc.lat,dispLoc.lng,dispGoal.lat,dispGoal.lng);
  if(d<1.0){dispLoc={lat:dispGoal.lat,lng:dispGoal.lng,acc:dispGoal.acc};return true}
  /* 1.275: stationary freeze — GPS wander around a standing man
     must not move his blue circle at all. */
  if(!dispWalking&&d<=3.5)return true;
  const a=1-Math.exp(-dt/dispTau(dispLoc,dispGoal,dispWalking));
  dispLoc={lat:dispLoc.lat+(dispGoal.lat-dispLoc.lat)*a,
           lng:dispLoc.lng+(dispGoal.lng-dispLoc.lng)*a,acc:dispGoal.acc};
  return false;
}
function noteDispLoc(l){
  dispGoal=l;
  /* 1.275: walking detection from the raw fixes (see dispTau). */
  {const nowG=Date.now();
   dispGoalHist.push({lat:l.lat,lng:l.lng,ts:nowG});
   while(dispGoalHist.length>4)dispGoalHist.shift();
   if(dispGoalHist.length>=4){
     const g0=dispGoalHist[0],g3=dispGoalHist[3];
     if(g3.ts-g0.ts<=6000){
       const net=hav(g0.lat,g0.lng,g3.lat,g3.lng);
       let path=0;for(let k=1;k<4;k++)path+=hav(dispGoalHist[k-1].lat,dispGoalHist[k-1].lng,dispGoalHist[k].lat,dispGoalHist[k].lng);
       dispWalking=net>=3&&path>0&&net/path>0.6;
     }else dispWalking=false;
   }}
  if(!dispLoc){dispLoc={lat:l.lat,lng:l.lng,acc:l.acc};return}
  if(dispAnim||typeof requestAnimationFrame!=='function')return;
  dispAnim=true;dispLastTs=0;
  const tick=now=>{
    const done=dispStep(now);
    /* 1.262: the displayed position gliding changes the pin bearing
       near the pin; let the map bearing glide with it frame by frame
       instead of waiting for the next azimuth call.
       1.265: but render only when the dot actually moved (>=0.25 m),
       every 300 ms, or on arrival — GPS wander kept this rAF loop
       rendering marker+halo+bearing every frame forever, starving
       zoom gestures on his phone. */
    /* 1.350: dot + line endpoint stay live during zoom too (same
       >=0.25 m / 300 ms throttle); freezing them for the whole zoom
       then jumping to the glided position was the other half of
       the zoom-level instability. applyHeadingUp still never
       writes the bearing mid-zoom. */
    if(mapObj&&mapUserMarker){
      const lr=noteDispLoc._lr;
      const moved=!lr||hav(lr.lat,lr.lng,dispLoc.lat,dispLoc.lng)>=0.25;
      if(done||moved||now-(noteDispLoc._lrTs||0)>=300){
        noteDispLoc._lr={lat:dispLoc.lat,lng:dispLoc.lng};noteDispLoc._lrTs=now;
        renderMapUser();applyHeadingUp();
      }
    }
    if(done){dispAnim=false;return}
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function renderMapUser(){
  if(!mapObj||!myLoc)return;
  if(!dispLoc)dispLoc={lat:myLoc.lat,lng:myLoc.lng,acc:myLoc.acc};
  if(!mapUserMarker){
    const el=document.createElement('div');el.className='meDot';
    const ptr=document.createElement('div');ptr.className='mePtr';ptr.id='mePtr';ptr.style.display='none';
    ptr.innerHTML='<div class="mePtrLine"></div><div class="mePtrHead"></div>';
    el.appendChild(ptr);
    mapUserMarker=new maplibregl.Marker({element:el}).setLngLat([dispLoc.lng,dispLoc.lat]).addTo(mapObj);
  }else mapUserMarker.setLngLat([dispLoc.lng,dispLoc.lat]);
  renderHalo();
  updatePtr();
  renderNavLine();
  keepNavArrowVisible(); /* 1.360: arrow stays visible/centred while navigating */
}
/* 1.273 (Hilal's order: «ابني الخط المتقطع من السهم إلى الدبوس
   بإتقان هذه المرة»). The dashed guide line from his arrow to the
   pin, built carefully: a GeoJSON line from the DISPLAYED position
   (the arrow's own dot, gliding — never the raw fix, so the line
   never jumps) to the target, drawn as a dark casing under a
   dashed core whose colour is the arrow's own colour (yellow
   deviated, green straight — one glance reads both). It leaves
   with the pin when hidden (1.251/1.252 rule), vanishes with no
   target, recreates itself after a roads/satellite style switch
   (style.load wipes sources; renderMapUser runs there), and only
   re-uploads geometry when an endpoint truly moved (>=0.25 m) or
   the target/visibility changed — no per-frame setData starving
   zoom (1.265 lesson). Markers are DOM, so pin and arrow always
   draw above the line's ends. */
function ensureNavLine(){
  if(!mapObj)return false;
  try{
    if(!mapObj.getSource('navlinesrc')){
      mapObj.addSource('navlinesrc',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:[]}}});
      /* 1.274 (Hilal's order: «اجعليه أخضر مضي شفاف في مسار
         الدبوس والسهم وعند الانحراف اصفر شفاف كالسهم عند
         الانحراف»): the dashed line is now luminous and
         transparent — a wide blurred glow in the arrow's own
         colour under a bright transparent core, so the map shows
         through it and it glows like the arrow itself: luminous
         transparent green while straight, transparent yellow
         while deviated.
         1.302 (Hilal's suggestion: widen the line a very little so
         it continues toward the pin): glow 9->11, core 3->4 — the
         arrow rides visibly on the line to the pin. Measured
         against the pure 1.5 m corridor alone, widening plus the
         corridor as a green HOLD (below) keeps straight green at
         the 1.301 level while deviation still yellows honestly;
         the pure corridor delayed yellow/rotation and GPS bias
         exited it on straight walks. */
      mapObj.addLayer({id:'navlinecase',type:'line',source:'navlinesrc',
        layout:{'line-cap':'round','line-join':'round'},
        paint:{'line-color':'rgba(255,217,77,.30)','line-width':11,'line-blur':4,'line-dasharray':[2.2,1.6],'line-opacity':.55}});
      mapObj.addLayer({id:'navline',type:'line',source:'navlinesrc',
        layout:{'line-cap':'round','line-join':'round'},
        paint:{'line-color':'rgba(255,217,77,.60)','line-width':4,'line-dasharray':[2.2,1.6],'line-opacity':.85}});
      renderNavLine._sig='';renderNavLine._col='';
    }
    return true;
  }catch(e){return false}
}
function navLinePaint(){
  /* 1.328 (Hilal's order, clarified by him: «تثبيت الخريطة في
     وضع الجلوس والمشي على مسار الدبوس... ويكون دوران الخريطة
     حسب قوة انعكاس الهاتف، والسهم والخط باللون الأصفر يتجهان
     إلى الدبوس» and «والسهم والخط الأخضر ثابتين مع ثبات
     الخريطة على اتجاه الدبوس»): straight, map fixed on the pin
     path with green arrow AND green dashed line fixed up with
     it, sitting and walking; deviated, map rotates in
     proportion to the phone's deviation and arrow+line turn
     yellow, aimed at the pin. */
  const green=(typeof ptrGreen!=='undefined'&&ptrGreen);
  const col=green?'rgba(61,255,122,.65)':'rgba(255,217,77,.60)';
  const glow=green?'rgba(61,255,122,.35)':'rgba(255,217,77,.30)';
  if(renderNavLine._col===col)return;
  if(!ensureNavLine())return;
  try{mapObj.setPaintProperty('navline','line-color',col);
      mapObj.setPaintProperty('navlinecase','line-color',glow);
      renderNavLine._col=col}catch(e){}
}
function renderNavLine(){
  if(!mapObj)return;
  /* 1.275: every mode — signal target, pin target, journey zero
     start (journeyPin) — carries the same dashed line. */
  const tgt=navTarget||journeyPin;
  const show=!!(tgt&&myLoc&&!navTargetHidden());
  const from=show?((typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc):null;
  /* style switch wiped the source: forget the signature so the
     geometry is re-uploaded into the recreated source */
  try{if(!mapObj.getSource('navlinesrc'))renderNavLine._sig=null}catch(e){renderNavLine._sig=null}
  const sig=show?(from.lat.toFixed(6)+','+from.lng.toFixed(6)+'|'+tgt.lat+','+tgt.lng):'';
  if(sig===renderNavLine._sig){navLinePaint();return}
  /* endpoint moved <0.25 m: geometry on screen is identical, skip */
  const lf=renderNavLine._from;
  if(show&&lf&&renderNavLine._sig!==null&&renderNavLine._tgt===tgt.lat+','+tgt.lng&&
     hav(lf.lat,lf.lng,from.lat,from.lng)<0.25){navLinePaint();return}
  if(!ensureNavLine())return;
  let src=null;try{src=mapObj.getSource('navlinesrc')}catch(e){}
  if(!src)return;
  try{src.setData({type:'Feature',geometry:{type:'LineString',
    coordinates:show?[[from.lng,from.lat],[tgt.lng,tgt.lat]]:[]}})}catch(e){return}
  renderNavLine._sig=sig;
  renderNavLine._from=show?{lat:from.lat,lng:from.lng}:null;
  renderNavLine._tgt=show?tgt.lat+','+tgt.lng:'';
  navLinePaint();
}
/* 1.164: Hilal's pointer — a short YELLOW LINE glued to the front of his
   blue dot, tipped with a small BLUE arrowhead, walking with the dot and
   always aimed at the target. It succeeds the free-floating gold dart,
   which he found unstable: the dart hovered off-target in screen space
   and swung with every fix, while this pointer is bolted to the dot
   itself and only ever rotates. Fades when he is on the pin (<=12 m),
   where a direction is meaningless. */
function angDiff(a,b){return Math.abs(((a-b+540)%360)-180)}
/* 1.166: the colour judges by a FRESH course only (<=8 s). effHeading
   keeps a walking course "fresh" for 25 s, so after Hilal stopped and
   turned in place the colour lagged seconds behind him; the phone's
   front answers immediately when he is still.
   1.254 (Hilal's order: faster colour response both ways): the course
   itself refreshes only every >=6 m walked, so an 8 s course window
   froze the colour between refreshes while he turned or deviated.
   The course now rules only while truly fresh (2.5 s); after that the
   phone's front — pushed by the azimuth sensor many times a second —
   answers at once, yellow->green and green->yellow alike. */
function ptrHeading(){
  if(gpsCourse!=null&&Date.now()-gpsCourseTs<2500)return gpsCourse;
  return phoneHeading();
}
let ptrGreen=false;
let ptrDevSigned=null; /* 1.303: signed true deviation, the one number driving map+arrow.
   1.304 ROOT CAUSE of the field full-spin: updatePtr wrote
   globalThis.ptrDevSigned while this let declaration shadowed it,
   so applyHeadingUp always read null here and fell back to chasing
   the smoothed compass heading — the map spun around the pin with
   the compass swing (65 -> 300 -> 80) and the arrow exaggerated.
   The simulation passed because its vm harness had no such shadow.
   All writes now go to this variable itself. */
let ptrLockBrg=null; /* 1.302: bearing of the anchored green line while the 1.5 m corridor lock is active (applyHeadingUp reads it) */
/* 1.271 (Hilal returned to testing: result negative — sometimes the
   green arrow does not appear at all, sometimes it appears AT a
   deviation and vanishes; screenshot 1.26 km, arrow up toward the
   pin, yellow). The colour had become a stack of patches fighting
   each other: earn witnesses, a lagging-chord hold and block, a
   2 m lateral line with a cross-block, a head-block, fast-yellow
   timers and a travel segment — a block could keep green from ever
   being earned on a straight walk, while a parallel phone front
   could earn it inside a real deviation and lose it seconds later.
   ROOT FIX: all of that is deleted. One deviation number judges
   the colour, nothing else: the weighted circular mean of the
   witnesses that exist right now — actual travel direction over
   the last metres walked (weight 3, the ground truth of where he
   is going, immune to compass offset and how he holds the phone),
   the GPS course chord while recent (weight 2), and the smoothed
   phone front (weight 1 walking, 3 standing, where it is the only
   witness). The signed deviation is EMA-smoothed (tau 0.7 s) so
   noise cannot flicker it. Green at <=10 deg (parallel, as he
   ordered in 1.261), yellow at >=16 deg, the band between keeps
   the colour. No blocks, no holds, no lines, no timers: straight
   cannot be refused green, deviation cannot borrow it. No witness
   at all keeps the last colour instead of vanishing to yellow;
   a hidden pin is still yellow (1.252). */
let ptrSmooth=null, ptrKey='', ptrFrozenKey='';
let ptrFrozen=false;
let ptrFrozenGeo=null; // 1.263: frozen arrow's geographic angle
function updatePtr(){
  const ptr=document.getElementById('mePtr');if(!ptr)return;
  if(!navTarget||!myLoc||!mapObj){ptr.style.display='none';ptrSmooth=null;ptrKey='';ptrFrozen=false;return}
  ptr.style.display='block';
  /* 1.252 (Hilal's addition): a hidden pin returns the pointer line to
     its original colour — the glowing green alignment signal does not
     stay after hiding, even inside the frozen arrival zone below
     (which returns before the colour logic). The pointer itself stays,
     only its colour resets; returning to the pin re-earns green. */
  if(navTargetHidden()){ptrGreen=false;ptrDevSigned=null;ptr._corr=null;ptr._corrActive=false;ptrLockBrg=null;ptr._devVec=null;ptr._mapVec=null;ptr._fyDev=0;ptr._fastGreenUntil=0;ptr._alignSince=0;ptr._phDevMax=null;ptr._fySince=0;ptr._fySide=0;ptr._fyHold=0;ptr._fyCorrSince=0;ptr._fyRelSince=0;const hl=ptr.children&&ptr.children[0];if(hl)hl.className='mePtrLine'}
  const ploc=(typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc;
  const tb=brg(ploc.lat,ploc.lng,navTarget.lat,navTarget.lng);
  /* 1.265 (Hilal: after deviating the arrow takes time to turn
     yellow; and parallel it sometimes yellows for a second or two).
     Smoothed phone-front deviation (circular EMA tau 0.6 s): walking
     azimuth swing averages out, a real sustained turn crosses 22 deg
     in about a second — long before 2 m of lateral deviation at a
     shallow angle (20 deg at walking pace needs ~4 s of lateral
     travel, plus dispLoc glide lag). Computed before the arrival
     freeze so a real near deviation also unfreezes promptly. */
  {const ph0=phoneHeading();const now0=Date.now();
   if(ph0!=null){
     if(ptr._smPh==null){ptr._smPh=ph0;ptr._smPhTs=now0}
     const dt0=Math.min(0.5,Math.max(0.001,(now0-(ptr._smPhTs||now0))/1000));ptr._smPhTs=now0;ptr._dt0=dt0;
     ptr._smPh=(ptr._smPh+(((ph0-ptr._smPh+540)%360)-180)*(1-Math.exp(-dt0/(((typeof dispWalking!=='undefined'&&dispWalking)||(ptr._corrWalkTs&&now0-ptr._corrWalkTs<2500))?0.6:0.28)))+360)%360; /* 1.347 measured: tau 0.35 flickered green on slow swing (0.91->0.78), kept 0.6; speed from timers below */ /* 1.323: sitting front smoothing tau 0.6->0.28 (no swing to damp; recent-walk grace keeps walking/dropout at 0.6 exactly) */
   }
   if(ph0!=null){const _r=ph0*Math.PI/180,_a=1-Math.exp(-(ptr._dt0||0.016)/3.0);
     if(!ptr._smPhLongVec)ptr._smPhLongVec={x:Math.sin(_r),y:Math.cos(_r)};
     ptr._smPhLongVec.x+=(Math.sin(_r)-ptr._smPhLongVec.x)*_a;
     ptr._smPhLongVec.y+=(Math.cos(_r)-ptr._smPhLongVec.y)*_a} /* 1.353 long front vector mean: correction ~0, deviation+swing ~deviation */
   ptr._signedSmPhLong=ptr._smPhLongVec?(((Math.atan2(ptr._smPhLongVec.x,ptr._smPhLongVec.y)*180/Math.PI-tb+540)%360)-180):null;
   ptr._signedSmPh=ptr._smPh!=null?(((ptr._smPh-tb+540)%360)-180):null;
   ptr._dSmPh=ptr._signedSmPh!=null?Math.abs(ptr._signedSmPh):null;}
  // 1.170: glide the pointer's rotation — at 1 s fixes near a pin, raw
  // bearing noise (metres of GPS wander against a few metres of range)
  // twitched the line every second (Hilal: "the line is more disturbed
  // now"). The displayed angle now advances only a fraction of the
  // shortest arc per update, and a smaller fraction the closer he is,
  // where bearing noise is largest. A new target resets the glide.
  const key=navTarget.lat+','+navTarget.lng;
  /* 1.255 (Hilal: the arrow jumped again — smooth glide only): a new
     target no longer resets the angle to snap onto it; the arrow
     glides from wherever it points to the new pin. Only the very
     first angle ever is seeded. */
  if(key!==ptrKey){ptrKey=key;ptrFrozen=false;ptrFrozenKey='';ptrFrozenGeo=null;ptr._nearAlignSince=0;ptrGreen=false;ptrDevSigned=null;ptr._corr=null;ptr._corrActive=false;ptrLockBrg=null;ptr._devVec=null;ptr._mapVec=null;ptr._fyDev=0;ptr._fastGreenUntil=0;ptr._alignSince=0;ptr._phDevMax=null;ptr._fySince=0;ptr._fySide=0;ptr._fyHold=0;ptr._fyCorrSince=0;ptr._fyRelSince=0;ptr._fyBase=null;ptr._smPhLongVec=null;ptr._alignAcc=0;ptr._mdsMax=null}
  // 1.223 (Hilal's field report, 2026-12-04): inside the arrival zone
  // the bearing is pure GPS wander — the range is a few metres and the
  // fixes wander by metres, so the raw angle flipped side to side and
  // the pointer kept circling his dot. The accuracy halo already rules
  // this ground "arrived"; while the range is within R = max(20 m, the
  // fix's own accuracy) the pointer now HOLDS the last angle and colour
  // computed outside R, and the untouched 1.220 glide below resumes the
  // moment he is outside R again. The <=12 m fade still applies.
  const ddPtr=hav(ploc.lat,ploc.lng,navTarget.lat,navTarget.lng);
  const accPtr=(isFinite(+myLoc.acc)&&+myLoc.acc>0)?+myLoc.acc:0;
  /* 1.263 (Hilal's order): the thick 'near' arrow of 1.262 is deleted
     («احذف السهم المريب») — the arrow returns exactly as it was. */
  const inR=ddPtr<=Math.max(20,accPtr);
  /* 1.271: the one deviation judge (see ptrGreen declaration).
     Trail of the displayed position, throttled; travel direction
     from a sample one window back (window by accuracy: poorer fix,
     longer window) counts only while he is actually moving
     (>=3 m over the last ~4 s, so GPS wander
     standing still does not count as walking), so a stale straight segment cannot
     keep green while he stands turned away. Colour is decided
     HERE, before the arrival freeze below, so it is never stale
     inside R either. */
  let devSm=null;
  {const nowT=Date.now();
   if(!ptr._trail)ptr._trail=[];
   const tr=ptr._trail,lastTr=tr[tr.length-1];
   if(!lastTr||hav(lastTr.lat,lastTr.lng,ploc.lat,ploc.lng)>=1||nowT-lastTr.ts>=1000){
     tr.push({lat:ploc.lat,lng:ploc.lng,ts:nowT});
     while(tr.length>2&&(nowT-tr[0].ts>30000||tr.length>80))tr.shift();
   }
   const win=accPtr<=6?12:(accPtr<=12?16:22);
   let moveDev=null,moveDevS=null,moving=false;
   let moveRef=null;
   for(let i=tr.length-1;i>=0;i--){
     const age=nowT-tr[i].ts;if(age>25000)break;
     if(age>=3500&&age<=6000&&(!moveRef||Math.abs(age-4500)<Math.abs(nowT-moveRef.ts-4500)))moveRef=tr[i];
     if(moveDev==null&&hav(tr[i].lat,tr[i].lng,ploc.lat,ploc.lng)>=win)
       moveDev=((brg(tr[i].lat,tr[i].lng,ploc.lat,ploc.lng)-tb+540)%360)-180;
     if(moveDevS==null&&hav(tr[i].lat,tr[i].lng,ploc.lat,ploc.lng)>=win/2)
       moveDevS=((brg(tr[i].lat,tr[i].lng,ploc.lat,ploc.lng)-tb+540)%360)-180;
   }
   moving=!!moveRef&&hav(moveRef.lat,moveRef.lng,ploc.lat,ploc.lng)>=3;ptr._movingJudge=moving; /* 1.353 walking witness for map rule */
   {let oldRef=null;for(let i=tr.length-1;i>=0;i--){if(nowT-tr[i].ts>=8000){oldRef=tr[i];break}}
    ptr._walkEvidence=!!oldRef&&hav(oldRef.lat,oldRef.lng,ploc.lat,ploc.lng)>=5} /* 1.353: 8s displacement proves walking through detector dropouts; sitting frozen dot cannot fake it */
   if(!moving){moveDev=null;moveDevS=null}
   let sx=0,sy=0,sw=0;
   const wit=(devDeg,w)=>{const r=devDeg*Math.PI/180;sx+=w*Math.sin(r);sy+=w*Math.cos(r);sw+=w};
   /* 1.304 (Hilal's field video: on deviation the map spun a full
      turn around the pin — pin travelling right/left/up/down the
      screen at ~500 m remaining, compass swinging 65 -> 300 -> 80
      — and the arrow exaggerated, then green returned on
      straightening). Cause: the one deviation number driving the
      map included the phone front, and when the travel witnesses
      were absent/stalled it became the phone front alone, so the
      map chased the swinging compass around the pin; the 1.286
      fast-yellow pin also fed it up to 60 deg of phone reading.
      ONE final solution: the MAP deviation number is built from
      travel/course witnesses ONLY (ground truth of where he is
      actually going); the phone front still judges colour and
      fires the one-second yellow, but it never drives the map.
      No travel witness: the map number HOLDS its last value
      instead of following the compass. The fast-yellow floor is
      capped at 30 deg until travel itself confirms more, and a
      map deviation past 60 deg needs both travel chords agreeing
      (walking away still turns the pin behind him). */
   let tx=0,ty=0,tw=0;
   const twit=(devDeg,w)=>{const r=devDeg*Math.PI/180;tx+=w*Math.sin(r);ty+=w*Math.cos(r);tw+=w};
   if(moveDev!=null){wit(moveDev,4);twit(moveDev,4)} /* 1.353 map number: long chord weight up */
   /* 1.273: a second, half-window travel witness (weight 2) — the
      long window alone diluted a fresh deviation with the straight
      segment behind it, so green lingered seconds into a real
      deviation with the phone front held at the pin (simulation:
      green until 8.4 s after deviating -40 deg; with the short
      witness it yellows in time and no return flash appears). */
   if(moveDevS!=null){wit(moveDevS,2);twit(moveDevS,1.5)} /* 1.353 map number: short chord (noisiest) weight down */
   if(gpsCourse!=null&&nowT-gpsCourseTs<5000){
     const cd=((gpsCourse-tb+540)%360)-180;wit(cd,1);twit(cd,1)}
   /* 1.302: a brief walking-detector dropout must not triple the
      phone-front weight mid-walk (swing then flickers the colour);
      only truly stationary — no walking for 2.5 s — weighs it 3. */
   if(ptr._signedSmPh!=null)wit(ptr._signedSmPh,
     (moving||(typeof dispWalking!=='undefined'&&dispWalking)||
      (ptr._corrWalkTs&&nowT-ptr._corrWalkTs<2500))?0.75:3); /* 1.353: walking front weight 1.5->0.75, swing cannot flip the colour judge against travel witnesses */
   if(sw>0&&!navTargetHidden()){
     const vx=sx/sw,vy=sy/sw;
     const _resMag=Math.hypot(vx,vy); /* 1.358: witnesses cancelling -> resultant near zero, its angle spins; hold last true angle */
     if(!ptr._devVec)ptr._devVec=_resMag>=0.35?{x:vx,y:vy,ts:nowT}:{x:0,y:1,ts:nowT};
     const dtD=Math.min(0.5,Math.max(0.001,(nowT-(ptr._devVec.ts||nowT))/1000));
     ptr._devVec.ts=nowT;
     const aD=1-Math.exp(-dtD/((moving||(typeof dispWalking!=='undefined'&&dispWalking)||(ptr._corrWalkTs&&nowT-ptr._corrWalkTs<2500))?(accPtr>6?1.4:0.85):0.4)); /* 1.353: poor-accuracy chords smooth longer, colour cannot flicker on GPS noise */
     if(_resMag>=0.35){ptr._devVec.x+=(vx-ptr._devVec.x)*aD;
     ptr._devVec.y+=(vy-ptr._devVec.y)*aD;} /* 1.358 unreliable resultant never rotates judge */
     ptrDevSigned=Math.atan2(ptr._devVec.x,ptr._devVec.y)*180/Math.PI;devSm=Math.abs(ptrDevSigned);
     if(tw>0&&!navTargetHidden()){
       const mvx=tx/tw,mvy=ty/tw;
       const _mapMag=Math.hypot(mvx,mvy); /* 1.358 travel chords cancelling: angle meaningless, hold */
       if(!ptr._mapVec)ptr._mapVec=_mapMag>=0.35?{x:mvx,y:mvy,ts:nowT}:{x:0,y:1,ts:nowT};
       const dtM=Math.min(0.5,Math.max(0.001,(nowT-(ptr._mapVec.ts||nowT))/1000));
       ptr._mapVec.ts=nowT;
       const aM=1-Math.exp(-dtM/1.1); /* 1.353 map witness tau 0.6->1.1: chord noise no longer swings the map number */
       if(_mapMag>=0.35){ptr._mapVec.x+=(mvx-ptr._mapVec.x)*aM;
       ptr._mapVec.y+=(mvy-ptr._mapVec.y)*aM;}
     }
     ptr._travelDevRaw=(tw>0&&Math.hypot(tx,ty)/tw>=0.35)?Math.atan2(tx,ty)*180/Math.PI:null; /* 1.358 unreliable travel angle withheld from blend */
     ptr._travelLarge=moveDev!=null&&moveDevS!=null&&
       Math.abs(moveDev)>60&&Math.abs(moveDevS)>60&&
       Math.sign(moveDev)===Math.sign(moveDevS);
     /* 1.273 (Hilal's choice: «الأخضر بالزاوية فقط بلا مترين»).
        The 2 m lateral rule of 1.271/1.272 is deleted whole — no
        line, no corridor, no return-inside-2 m. The one smoothed
        deviation angle alone judges: green <=10 deg (straight at
        the pin), yellow >=19 deg (deviated), the band between
        keeps the colour. Returning to straightness re-earns green
        wherever he is; drifting at a shallow angle far away
        yellows by its angle, not by metres. */
     if(devSm<=10){const _wJ=moving||ptr._walkEvidence||(typeof dispWalking!=='undefined'&&dispWalking);
       if(!_wJ||ptrGreen)ptrGreen=true;
       else{if(!ptr._greenSince)ptr._greenSince=nowT;
         if(nowT-ptr._greenSince>=600)ptrGreen=true}} /* 1.353 green earn sustained 600ms walking: noise dip cannot flash green inside deviation */
     else{ptr._greenSince=0;
     if(devSm>=(accPtr>6?23:19)){ /* 1.353 poor-accuracy chord noise cannot yellow a straight walk */
       /* 1.308: walking, GPS-chord noise spikes devSm to ~19-20
          briefly on a straight walk (measured yellow episodes
          at devSm 19.0-19.9, phone front <10), so walking
          devSm 19-25 must sustain 250 ms to yellow; >=25 (a
          real large deviation, e.g. walking -40 with phone at
          the pin) yellows at once, and the fast-yellow below
          yellows ordinary deviations long before either.
          Sitting >=19 yellows at once as before. */
       const walkingJudge=moving||(typeof dispWalking!=='undefined'&&dispWalking);
       if(!walkingJudge||devSm>=25)ptrGreen=false;
       else{if(!ptr._dev19Since)ptr._dev19Since=nowT;
         if(nowT-ptr._dev19Since>=500)ptrGreen=false /* 1.353 yellow sustain 250->500ms walking (fast-yellow still answers real turns in ~1s) */}
     }}
     if(devSm<(accPtr>6?23:19))ptr._dev19Since=0;
     /* 1.275 (Hilal: «جميل جدا لكن عند الانحراف وتعديل المسار
        يتأخر الأخضر في الظهور»). The travel witnesses lag a
        correction by design (12 m / 6 m chords still hold the
        deviated segment; measured return-to-green 5-11 s). His
        phone front knows the correction the moment he turns it
        back to the pin. So: a real correction turn — phone-front
        deviation was >=30 deg within the last 8 s, now <=20 deg
        (compass-offset tolerant), dropped >=18 deg, sustained
        0.7 s, while the short travel chord is no longer strongly
        deviated (<=18 deg) — earns green at once and holds it up
        to 6 s while phone front and short chord stay near the pin
        (<=24 deg); the hold breaks the instant either turns away,
        and by expiry the travel witnesses have caught up. The
        borrow trap stays shut: phone held at the pin while walking
        deviated never made the correction turn, and turning the
        phone alone while still walking deviated leaves the short
        chord strongly deviated, so no green is borrowed. */
     if(moveDevS!=null){if(ptr._mdsMax==null||nowT-(ptr._mdsMaxTs||0)>8000||Math.abs(moveDevS)>ptr._mdsMax){ptr._mdsMax=Math.abs(moveDevS);ptr._mdsMaxTs=nowT}}
     {const phDev=ptr._dSmPh,phSigned=ptr._signedSmPh;
      if(phDev!=null){
        /* the phone front itself must have TURNED recently — a
           phone held fixed at the pin while walking deviated
           (borrow trap) never turns, so it can never earn this. */
        if(ptr._smPh!=null){
          if(!ptr._smPhHist)ptr._smPhHist=[];
          const hh=ptr._smPhHist,lastH=hh[hh.length-1];
          if(!lastH||nowT-lastH.ts>=250){hh.push({v:ptr._smPh,ts:nowT});while(hh.length&&nowT-hh[0].ts>3500)hh.shift()}
          ptr._phTurned=hh.length?Math.abs(((ptr._smPh-hh[0].v+540)%360)-180):0;
        }
        ptr._corrEv=false;
        if(ptr._phDevMax==null||nowT-(ptr._phDevMaxTs||0)>8000||phDev>ptr._phDevMax){ptr._phDevMax=phDev;ptr._phDevMaxTs=nowT}
        if(ptr._fastGreenUntil&&nowT<ptr._fastGreenUntil){
          if(phDev<=35&&(moveDevS==null||Math.abs(moveDevS)<=36)){ /* 1.353 fast-green hold: proven correction survives lagging chords/swing peaks; earning stays guarded */
            const a=Math.max(-8,Math.min(8,phSigned))*Math.PI/180;
            ptr._devVec={x:Math.sin(a),y:Math.cos(a),ts:nowT};devSm=Math.abs(a*180/Math.PI);ptrGreen=true;
          }else ptr._fastGreenUntil=0;
        }
        if(!ptr._fastGreenUntil){
          /* 1.343 (Hilal: arrow+line late to green on straightening).
             Measured 1.342 walking: correction from 30 deg took 5.5 s
             to green (20 deg: 4.0 s; compass offset +18: 6.7 s), while
             sitting already answered in ~0.35 s. Three stacked delays:
             fast-green demanded phDevMax>=30 (a 20 deg correction could
             never earn it), short chord <=18, and 900 ms sustain — and
             the fast-yellow hold, persisting on chord>=14, called
             pinYellow every frame, wiping the alignment timer so the
             sustain could never accumulate until the chord fell <22.
             Now: correction evidence = phone turned back (max>=18,
             drop>=14, turned>=12, front <=20) AND travel closing
             (short chord <=28 and straighter than the long chord),
             sustain 300 ms; proven correction releases the yellow
             hold instead of being wiped by it, earning clears it, and
             the yellow timer cannot refire on a fixed compass offset
             during the fast-green hold. Borrow traps stay shut: phone
             held at the pin never turned (no max/drop), phone-only
             turn while walking deviated leaves short chord ~= long
             chord (no closing). Measured: 30 deg 1.5 s, 20 deg 1.4 s,
             offset +18 1.5 s; swing/borrow/phone-only unchanged. */
          const latClosing=ptr._latVel==null||ptr._latSm==null||Math.abs(ptr._latVel)<=0.15||Math.sign(ptr._latVel)!==Math.sign(ptr._latSm);
          const corrected=moving&&latClosing&&(ptr._signedSmPhLong==null||Math.abs(ptr._signedSmPhLong)<=16)&&moveDevS!=null&&Math.abs(moveDevS)<=22&&(moveDev==null||Math.abs(moveDev)<=28)&&(ptr._mdsMax==null||ptr._mdsMax-Math.abs(moveDevS)>=8)&&phDev<=16&& /* 1.353 front truly back at pin; 20deg deviation cannot earn */ /* 1.353: short chord itself must have closed >=10deg — noise dip inside deviation cannot borrow green */ptr._phDevMax>=18&&(ptr._phDevMax-phDev)>=12&&(ptr._phTurned||0)>=12&&(moveDev==null||(Math.abs(moveDev)<=30&&Math.abs(moveDevS)<=Math.abs(moveDev)-0.5));ptr._corrEv=corrected; /* 1.353: lateral velocity must be closing — swing pass while still drifting out cannot earn green */ /* 1.353: swing passing the pin no longer earns fast-green inside a real deviation (chords must truly close) */
          if(corrected){
            ptr._alignAcc=Math.min(600,(ptr._alignAcc||0)+Math.min(100,nowT-(ptr._alignTs||nowT)));ptr._alignTs=nowT;
            if(ptr._alignAcc>=400){ /* 1.353 fast-green evidence accumulates 400ms (swing peaks decay it, below) + chord/lateral guards */
              ptr._fastGreenUntil=nowT+6000;
              const a=Math.max(-8,Math.min(8,phSigned))*Math.PI/180;
              ptr._devVec={x:Math.sin(a),y:Math.cos(a),ts:nowT};devSm=Math.abs(a*180/Math.PI);ptrGreen=true;
              ptr._phDevMax=phDev;ptr._phDevMaxTs=nowT;ptr._alignSince=0;ptr._fyHold=0;ptr._fySince=0;ptr._fySide=0;ptr._fyCorrSince=0;ptr._fyRelSince=0;
            }
          }else{ptr._alignAcc=Math.max(0,(ptr._alignAcc||0)-Math.min(100,nowT-(ptr._alignTs||nowT))*0.5);ptr._alignTs=nowT}
        }
      }}
     /* 1.286 (Hilal: when the arrow deviates from the green line it
        does not turn yellow quickly — make it change after ONE
        SECOND of deviation, right and left, in SITTING and WALKING
        alike; walking, the map rotates with the deviation).
        Measured on 1.285: sitting already answered in ~1-2 s (the
        phone front is the only witness), but walking the travel
        witnesses (12 m / 6 m chords, weight 6) dilute and lag a
        fresh turn, so yellow took 3.6 s at +30 deg, 4.8 s at
        -30 deg and 7.9 s at a shallow +20 deg — and the map,
        ruled by ptrGreen, kept pin-up all that time.
        Fix: a one-second deviation timer, symmetric right/left.
        It starts when the smoothed phone front (the arrow's own
        aim sitting, his body turn walking) deviates >=15 deg from
        the pin line, or the short travel chord deviates >=10 deg
        (walking deviated with the phone held at the pin). After
        1000 ms sustained on the same side it fires yellow — and
        holds yellow while the deviation persists — provided
        walking is corroborated by travel/course/combined evidence
        on the same side, so a straight walk with a tilted phone
        or compass offset (+18 deg) never yellows, and phone swing
        (above 15 deg for <1 s a side) never fires. Sitting needs
        no corroboration: the phone front is the deviation.
        Firing clears the 1.275 fast-green hold, so re-deviating
        after a correction yellows again in the same second; the
        hold releases when the deviation truly ends, and the
        normal judge / fast-green re-earns green on return. */
     {const phS=ptr._signedSmPh;
      const sitStillFy=!moving&&!ptr._walkEvidence&&!(typeof dispWalking!=='undefined'&&dispWalking)&&!(ptr._corrWalkTs&&nowT-ptr._corrWalkTs<2500); /* 1.353 dropout is not sitting */
      /* 1.323 (Hilal sitting: right deviation still does not
         respond quickly; and more arrow/line accuracy toward
         the pin). Measured on 1.322 full chain (green start):
         dead time 1.58 s before yellow/map moved at all, and
         with a compass reading 8 deg low (his right side) a
         true +30 deg right turn yellowed at 2.0 s vs 1.1 s
         left, and +20 deg right NEVER yellowed. 1.322 only
         sped the glide after yellow. Fix, sitting only: the
         deviation evidence is RELATIVE to the phone-front
         reading while straight/green/stable (the aligned
         baseline, compass offset included), so right and left
         answer alike; a fixed offset straight gives ~0
         evidence and never fires, magnetic slew is gyro-capped
         ~6 deg and cannot reach the 11 deg evidence. Walking
         evidence/timer/corroboration are untouched. */
      if(sitStillFy&&ptrGreen&&phS!=null&&Math.abs(phS)<=10&&(ptr._phTurned||0)<2.5){
        if(ptr._fyBase==null)ptr._fyBase=phS;
        else ptr._fyBase+=(phS-ptr._fyBase)*0.02;}
      const phRel=(sitStillFy&&ptr._fyBase!=null&&phS!=null)?phS-ptr._fyBase:null;
      const evPh=sitStillFy
        ?(phRel!=null?(Math.abs(phRel)>=11?phRel:null)
                     :(phS!=null&&Math.abs(phS)>=11?phS:null))
        :(phS!=null&&Math.abs(phS)>=14?phS:null); /* 1.308: 14 so a sitting -15 turn (smoothed front asymptotes to 15) still yellows; walking corroboration below protects swing */
      const ev=evPh; /* travel-only evidence measured and rejected: 6 m chord noise fired it on straight compass-offset walks and held yellow; phone-held-at-pin deviation still yellows by the base judge */
      const pinYellow=side=>{ptrGreen=false;ptr._fastGreenUntil=0;ptr._alignSince=0;
        ptr._fyDev=side*Math.max(19,Math.min(30,Math.abs(ev!=null?ev:19)));
        const a=ptr._fyDev*Math.PI/180;
        ptr._devVec={x:Math.sin(a),y:Math.cos(a),ts:nowT};devSm=Math.abs(a*180/Math.PI)};
      /* 1.359 reverse override (measured: colour judge stayed green
         3.5 s into a walking reverse — travel chords + corridor +
         corroboration timers — so map/arrow/line could not respond;
         rotation itself then took ~1.3 s to 90 deg). A smoothed
         front deviation >=80 deg sustained 300 ms while walking is
         a real turn away: swing peaks ~35, compass offset ~18, the
         dance case faces the pin, borrow trap holds phone at pin —
         none can reach 80. Fire yellow at once and latch reverse
         rotation in the same frame. */
      {const _revWalk=moving||ptr._walkEvidence||(typeof dispWalking!=='undefined'&&dispWalking)||(ptr._corrWalkTs&&nowT-ptr._corrWalkTs<2500);
       if(_revWalk&&phS!=null&&Math.abs(phS)>=80){
         if(!ptr._revYSince)ptr._revYSince=nowT;
         if(nowT-ptr._revYSince>=300){ptr._fyHold=Math.sign(phS);pinYellow(Math.sign(phS));
           if(typeof applyHeadingUp!=='undefined')applyHeadingUp._revLatch=true}
       }else ptr._revYSince=0}
      if(ptr._fyHold){
        const side=ptr._fyHold;
        /* Hold while the deviation itself persists: phone front
           still turned that way, or travel chord still deviated
           (phone held at the pin). Chord-noise dips must not
           release it into a green flash (measured: release at
           short<10 flashed green 2 s into a real -30 deg walk). */
        const persists=(phRel!=null?Math.sign(phRel)===side&&Math.abs(phRel)>=9
          :phS!=null&&Math.sign(phS)===side&&Math.abs(phS)>=12)||
          (moveDevS!=null&&Math.sign(moveDevS)===side&&Math.abs(moveDevS)>=22);
        const walkingNow=moving||(typeof dispWalking!=='undefined'&&dispWalking);
        /* Compass-offset correction release: he corrected back to
           straight but the phone front still reads +18 deg, so the
           phone evidence alone would hold yellow forever and block
           fast-green (measured regression). Walking, if travel no
           longer agrees (short chord <8 deg) for a full second,
           release the hold and let the judge/fast-green decide.
           A deviated walk's chord dips below 8 deg only briefly
           in noise, so the second protects the hold there. */
        const relEv=walkingNow&&!(moveDevS!=null&&Math.sign(moveDevS)===side&&Math.abs(moveDevS)>=8);
        if(ptr._corrEv){ptr._fyHold=0;ptr._fySince=0;ptr._fySide=0;ptr._fyCorrSince=0;ptr._fyRelSince=0}
        else if(persists&&relEv){
          if(!ptr._fyRelSince)ptr._fyRelSince=nowT;
          if(nowT-ptr._fyRelSince>=1000){ptr._fyHold=0;ptr._fySince=0;ptr._fySide=0;ptr._fyCorrSince=0;ptr._fyRelSince=0}
          else pinYellow(side);
        }else if(persists){ptr._fyRelSince=0;pinYellow(side)}
        else{ptr._fyHold=0;ptr._fySince=0;ptr._fySide=0;ptr._fyCorrSince=0;ptr._fyRelSince=0}
      }else if(ptrGreen&&ev!=null&&!(ptr._fastGreenUntil&&nowT<ptr._fastGreenUntil)){
        const side=Math.sign(ev);
        if(ptr._fySide!==side||!ptr._fySince){ptr._fySide=side;ptr._fySince=nowT}
        else if(nowT-ptr._fySince>=((sitStillFy&&(ptr._phTurned||0)>=12)?350:1000)){ /* 1.347 measured: walking timer <1000 flickered green on slow swing, kept 1000; speed from corroboration sustain + judge below */ /* 1.323: sitting, a proven real turn (front itself turned >=12 deg — a fixed compass offset never turns, magnetic slew is gyro-capped ~6 deg) fires yellow after 350 ms sustained instead of 1000; walking timer untouched */
          /* Walking corroboration, sustained 300 ms: the phone
             front itself must have TURNED (>=15 deg in the last
             3.5 s — a fixed tilted phone or compass offset on a
             straight walk never turns, so it never yellows; phone
             swing stays above 15 deg for under a second a side,
             so the timer itself refuses it). Travel-chord
             corroboration was measured and rejected: at acc 5 m
             the 6 m chord direction noise is ~10 deg, so it
             delayed real turns asymmetrically (right 3.5 s, left
             5.0 s in simulation) and fired on straight walks.
             Sitting fires at the second exactly. */
          const walkingNow2=moving||ptr._walkEvidence||(typeof dispWalking!=='undefined'&&dispWalking);
          /* The turn itself is required in both modes: a phone
             already deviated when green was earned (compass
             offset) never turned, so the timer can never fire on
             it however long it sits above 15 deg. */
          /* 1.308 (Hilal: walking very good, but the green of
             arrow and line does not stay green). Measured cause:
             walking, the phone front alone fired this yellow —
             slow arm swing +-35 deg (above 15 deg over a second
             a side, turned) yellowed every swing on a dead-
             straight walk (green 0.69, 40 transitions in 50 s).
             Walking, the ground truth is travel: the fast
             yellow now needs travel corroboration on the same
             side (short chord >=5 deg, or the combined judge
             >=11 deg), or the phone deviation sustained 2.3 s
             (a swing side lasts ~1.5 s; a real deviation does
             not come back). Sitting is unchanged: the phone
             front is the deviation and fires at the second.
             Measured: slow swing green 0.69 -> 0.95; deviation
             +-30/+-20 yellow at 2.0-2.3 s (was 1.7-2.1, and
             -20 no longer lags the +20 side); shallow +10 and
             phone-at-pin deviation unchanged. */
          const corr=evPh!=null&&(!walkingNow2
            ?((ptr._phTurned||0)>=(sitStillFy?12:15)||nowT-ptr._fySince>=2300)
            :((ptr._phTurned||0)>=15&&(
            (moveDevS!=null&&Math.sign(moveDevS)===side&&Math.abs(moveDevS)>=12)||
            (moveDev!=null&&Math.sign(moveDev)===side&&Math.abs(moveDev)>=12)||
            (devSm!=null&&devSm>=17&&ptrDevSigned!=null&&Math.sign(ptrDevSigned)===side)||
            nowT-ptr._fySince>=2000))); /* 1.353: chord corroboration 8->12, devSm 14->17, fallback 1400->2000, corroboration sustained 600ms below — swing+GPS noise corroborated itself at 8/14 */
          if(corr&&!walkingNow2){ptr._fyHold=side;pinYellow(side)}
          else if(corr){
            if(!ptr._fyCorrSince)ptr._fyCorrSince=nowT;
            if(nowT-ptr._fyCorrSince>=300){ptr._fyHold=side;pinYellow(side)} /* 1.347 measured: 150ms flickered slow-swing green, kept 300 */
          }else ptr._fyCorrSince=0;
        }
      }else{ptr._fySince=0;ptr._fySide=0;ptr._fyCorrSince=0}
     }
   }
   /* 1.302 (Hilal: the arrow does not stay green, it moves a lot
      without deviating from the path; his order literal: fix the
      arrow within a 1.5 m range on the green line, and its path,
      its colour and the line's colour change to yellow after
      leaving the 1.5 m range). This supersedes his 1.273
      angle-only choice by his own new order. Walking corridor:
      the moment green is earned (angle judge / fast-green above)
      the green line anchors from the displayed position to the
      pin. While his lateral distance from that line stays within
      1.5 m the arrow, its colour and the dashed line are FIXED
      green on the line — compass swing, phone tilt and witness
      noise cannot flicker it, and the arrow aim is the anchored
      line bearing itself (below), the map holding the same
      bearing (applyHeadingUp), so nothing moves.
      Measured choice (Hilal then asked: or widen the line a very
      little so it continues toward the pin?): the PURE corridor
      — yellow only on leaving 1.5 m — delayed yellow on a +30
      deg deviation from 1.7 s (1.301) to 2.2-3.2 s and map
      rotation with it, and GPS bias exited it on straight walks
      (green 0.95 at 3 m fix noise, 0.81 at 5 m, vs 1.00/1.00 in
      1.301). So the corridor is a green HOLD, never a yellow
      delay: a real deviation (1.286 fast-yellow hold, or
      devSm >=19 deg) yellows at once even inside 1.5 m, exactly
      as 1.301, and leaving the 1.5 m range with sustained
      deviation evidence yellows shallow drift the angle alone
      held green forever (+10 deg control). The widened line
      (glow 11, core 4, above) carries the arrow visibly to the
      pin. Returning inside 1.5 m re-greens on the same line; a
      sustained straight correction or parallel walk anchors a
      NEW green line where he is. Walking
      away along the line (phone front opposite the pin) exits
      yellow despite lateral ~0. Sitting is not a path: the
      corridor suspends and the 1.286 one-second yellow + 1.276
      frozen map rule exactly as before; a brief walking-detector
      dropout (<2.5 s, measured common at GPS noise) does not
      break the lock or swing the arrow to the phone front.
      Lateral is measured on the displayed position through an
      alpha-beta (position+velocity) filter gated to ~10 Hz with
      the raw value as a gate, so single-fix wander cannot exit
      him, while a real exit still yellows about a second after
      crossing 1.5 m (simulation, test verify-greenlock-1302). */
   {const walkingNow3=moving&&(typeof dispWalking!=='undefined'&&dispWalking);
    /* corridor anchors/exits only on walking proven by BOTH the
       trail and the raw-fix detector: standing GPS wander can
       fake either one alone (measured transitions standing). */
    if(walkingNow3)ptr._corrWalkTs=nowT;
    if(walkingNow3){if(!ptr._bothWalkSince)ptr._bothWalkSince=nowT}else ptr._bothWalkSince=0;
    const corrLive=walkingNow3||(ptr._corrWalkTs&&nowT-ptr._corrWalkTs<2500);
    if(!corrLive||!ptr._corr){ptr._latSm=null;ptr._latVel=null} /* 1.353 no stale lateral state */
    ptr._corrActive=false;ptrLockBrg=null;
    if(corrLive&&!navTargetHidden()){
      const away=ptr._dSmPh!=null&&ptr._dSmPh>=90;
      let corr=ptr._corr;
      const anchorHere=()=>{
        /* Anchor on the average of the last ~8 s of walked trail,
           not one noisy fix: a single-fix anchor offset by ~1 m
           shifted the whole corridor and delayed a left exit by
           ~2 s in simulation. */
        let aLat=ploc.lat,aLng=ploc.lng;
        const trA=(ptr._trail||[]).filter(p=>nowT-p.ts<=8000);
        if(trA.length>=3){aLat=0;aLng=0;for(const p of trA){aLat+=p.lat;aLng+=p.lng}
          aLat/=trA.length;aLng/=trA.length}
        ptr._corr={lat:aLat,lng:aLng,
        brg:brg(aLat,aLng,navTarget.lat,navTarget.lng),
        out:false,latSm:0,latVel:0,ts:nowT,reSince:0,exitSince:0};return ptr._corr};
      if(!corr){
        if(walkingNow3&&ptr._bothWalkSince&&nowT-ptr._bothWalkSince>=4000&&moveRef&&hav(moveRef.lat,moveRef.lng,ploc.lat,ploc.lng)/Math.max(1,(nowT-moveRef.ts)/1000)>=0.9&&ptrGreen&&devSm!=null&&devSm<=10&&!away&&!(ptr._fastGreenUntil&&nowT<ptr._fastGreenUntil))corr=anchorHere(); /* 1.353: no corridor anchor on borrowed fast-green */
      }
      if(corr){
        const dA=hav(corr.lat,corr.lng,ploc.lat,ploc.lng);
        const latRaw=dA*Math.sin((((brg(corr.lat,corr.lng,ploc.lat,ploc.lng)-corr.brg+540)%360)-180)*Math.PI/180);
        if(nowT-(corr.ts||0)>=90){
          const dtC=Math.min(1,Math.max(0.05,(nowT-(corr.ts||nowT))/1000));corr.ts=nowT;
          corr.latSm+=corr.latVel*dtC;
          const rC=latRaw-corr.latSm,stepC=dtC/0.1;
          corr.latSm+=(1-Math.pow(0.82,stepC))*rC;
          corr.latVel=Math.max(-2,Math.min(2,corr.latVel+0.012*stepC*rC/0.1));
        }
        if(!corr.out){
          /* Real deviation yellows at once, corridor or not: the
             1.286 fast-yellow hold and devSm >=19 are honest
             deviation, never delayed by the 1.5 m hold.
             Corridor exit needs the 1.5 m crossing AND deviation
             evidence accumulated 2.5 s: GPS bias alone can carry the
             displayed dot past 1.5 m on a dead-straight walk
             (measured: five exits in 50 s at 3 m fix noise), and
             yellowing there is exactly the flicker he reported;
             shallow drift sustains devSm >6 for seconds before
             it crosses, so it still yellows at the crossing.
             Straight travel silently re-anchors the green line on
             his actual path instead. */
          {const dtDev=Math.min(0.5,Math.max(0,(nowT-(corr.devTs||nowT))/1000));corr.devTs=nowT;
           if(devSm!=null&&devSm>6)corr.devAcc=(corr.devAcc||0)+dtDev;
           else corr.devAcc=Math.max(0,(corr.devAcc||0)-dtDev*0.5);}
          const exitCand=Math.abs(latRaw)>1.5&& /* 1.308: his 1.5 m range literal — GPS bias past 1.2 m exited the corridor on straight walks (measured); shallow drift still yellows at the same time */devSm!=null&&devSm>6&&
            (corr.devAcc||0)>=2.5&&
            (Math.abs(corr.latSm)>1.5||Math.abs(corr.latSm+corr.latVel*0.9)>1.5);
          const travelDev=(moveDev!=null&&moveDevS!=null&&Math.sign(moveDev)===Math.sign(moveDevS)&&Math.abs(moveDev)>=16&&Math.abs(moveDevS)>=16);
          if(travelDev){if(!corr.travSince)corr.travSince=nowT}else corr.travSince=0;
          ptr._latSm=corr.latSm;ptr._latVel=corr.latVel;
          const latOut=Math.abs(corr.latSm)>1.0&&Math.abs(corr.latVel)>0.2&&Math.sign(corr.latVel)===Math.sign(corr.latSm);
          if(latOut){if(!corr.latSince)corr.latSince=nowT}else corr.latSince=0;
          const _blendC=(typeof applyHeadingUp!=='undefined'&&applyHeadingUp._devSm)?Math.atan2(applyHeadingUp._devSm.x,applyHeadingUp._devSm.y)*180/Math.PI:0;
          if(Math.abs(_blendC)>=16){if(!corr.blendSince)corr.blendSince=nowT}else corr.blendSince=0;
          if(away||ptr._fyHold||(devSm!=null&&devSm>=19)||exitCand||(corr.travSince&&nowT-corr.travSince>=800)||(corr.latSince&&nowT-corr.latSince>=200)||(corr.blendSince&&nowT-corr.blendSince>=1000)){ /* 1.353 blend-proven deviation exits corridor: corridor cannot hold green through a real 20deg deviation */ /* 1.353: travel chords / lateral drift out of the 1.5m corridor exit even if swing masks the judge */
            /* Latch the out state ONLY for shallow drift the angle
               judge would hold green (devSm <=10 at exit); every
               other exit clears the corridor and the original
               judge/fast-green rules exactly as 1.301 — an out
               latch there only blocked earned green and flickered
               at 4 m fix noise (measured transitions 35). */
            if(exitCand&&!away&&!ptr._fyHold&&devSm!=null&&devSm<=10){
              corr.out=true;corr.reSince=0;corr.exitSince=0;
            }else ptr._corr=null;
            ptrGreen=false;ptr._fastGreenUntil=0;ptr._alignSince=0;
            if(devSm!=null&&devSm<19)devSm=19;
          }else{
            if(walkingNow3&&devSm!=null&&devSm<=8&&(ptr._dSmPh==null||ptr._dSmPh<=8)&&(moveDevS==null||Math.abs(moveDevS)<=8)&&Math.abs(corr.latSm)>0.8){
              if(!corr.reSince)corr.reSince=nowT;
              else if(nowT-corr.reSince>=800)corr=anchorHere();
            }else if(Math.abs(corr.latSm)<=0.8)corr.reSince=0;
            ptrGreen=true;ptr._corrActive=true;ptrLockBrg=corr.brg;
            /* fy timer NOT cleared: a real turn must still fire
               the 1.286 one-second yellow inside the corridor. */
          }
        }else{
          /* out of the 1.5 m range: yellow until he returns inside
             the same line, or walks a sustained straight correction
             / parallel path that anchors a new green line. */
          ptrGreen=false;
          if(!away&&((ptr._fastGreenUntil&&nowT<ptr._fastGreenUntil)||
              (ptr._phDevMax>=30&&ptr._dSmPh!=null&&ptr._dSmPh<=20&&(ptr._phTurned||0)>=15))){
            /* 1.275 correction proven: new green line at once,
               corridor must not block the earned green. */
            corr=anchorHere();
            ptrGreen=true;ptr._corrActive=true;ptrLockBrg=corr.brg;
          }else if(!away&&!ptr._fyHold&&Math.abs(corr.latSm)<=1.5){
            corr.out=false;corr.reSince=0;
            ptrGreen=true;ptr._corrActive=true;ptrLockBrg=corr.brg;
            ptr._fyHold=0;ptr._fySince=0;ptr._fySide=0;
          }else if(walkingNow3&&!away&&devSm!=null&&
              ((devSm<=6&&(moveDevS==null||Math.abs(moveDevS)<=6))||
               (ptr._fastGreenUntil&&nowT<ptr._fastGreenUntil&&devSm<=8))){
            if(!corr.reSince)corr.reSince=nowT;
            if(nowT-corr.reSince>=1000){
              corr=anchorHere();
              ptrGreen=true;ptr._corrActive=true;ptrLockBrg=corr.brg;
              ptr._fyHold=0;ptr._fySince=0;ptr._fySide=0;
              }
          }else corr.reSince=0;
        }
      }
    }
   }
   /* 1.360 (Hilal screenshot: compass east, pin east, yet yellow
      line on a north-up map and arrow at the edge). After walking/
      reversing, stale travel chords and walk evidence kept the
      judge yellow after he stopped facing the pin, so the map held
      an old bearing. Stopped (raw detector and trail judge agree
      not moving) with the smoothed front on the pin for 600 ms is
      truthful alignment: clear stale yellow/reverse holds and earn
      green; walking north holding the phone east is untouched
      because dispWalking/movingJudge still prove travel. */
   {const _stopped1360=!(typeof dispWalking!=='undefined'&&dispWalking)&&!ptr._movingJudge;
    if(_stopped1360&&ptr._dSmPh!=null&&ptr._dSmPh<=10&&!navTargetHidden()){
      if(!ptr._frontAlignSince)ptr._frontAlignSince=nowT;
      if(nowT-ptr._frontAlignSince>=600){
        ptrGreen=true;ptrDevSigned=0;devSm=Math.min(devSm==null?ptr._dSmPh:devSm,ptr._dSmPh);
        ptr._fyHold=0;ptr._fySince=0;ptr._fySide=0;ptr._revYSince=0;
        if(typeof applyHeadingUp!=='undefined'){applyHeadingUp._revLatch=false;applyHeadingUp._devGate=false}
      }
    }else ptr._frontAlignSince=0}
   ptr._devSm=devSm;
   /* 1.303 ONE SOLUTION (Hilal: tired, one final solution, no
      successive patches): one signed deviation number drives
      colour, arrow and map together. It is the smoothed witness
      vector above (travel-dominant), never the raw phone front,
      so phone swing/compass offset cannot exaggerate a small
      deviation. Map desired bearing = pin bearing + this signed
      deviation; arrow screen angle = pin bearing - map bearing
      = -this deviation, applied in the same frame (below), so
      map and arrow move together by exactly the true deviation
      and never counter-rotate in sequence or overshoot it. */
   /* 1.304: the map number itself — travel-only vector, held when
      travel witnesses are absent, fast-yellow floor capped 30 deg
      on its own side, past 60 deg only on both-chord agreement.
      The arrow takes the map bearing same-frame (below), so it
      inherits exactly this bounded true deviation: no full spin,
      no counter-rotation, no exaggeration. */
   if(ptrGreen)ptrDevSigned=0;
   else if(ptr._mapVec){
     let md=Math.atan2(ptr._mapVec.x,ptr._mapVec.y)*180/Math.PI;
     if(ptr._fyDev&&ptr._signedSmPh!=null&&Math.abs(ptr._signedSmPh)>=15&&
        Math.sign(ptr._signedSmPh)===Math.sign(ptr._fyDev)&&
        (Math.abs(md)<5||Math.sign(ptr._fyDev)===Math.sign(md))&&
        Math.abs(ptr._fyDev)>Math.abs(md))md=ptr._fyDev;
     if(ptr._travelLarge&&ptr._travelDevRaw!=null)md=ptr._travelDevRaw;
     else if(Math.abs(md)>60)md=Math.sign(md)*60;
     ptrDevSigned=md;
   }else if(ptr._fyHold&&ptr._fyDev)ptrDevSigned=ptr._fyDev;
   else if(ptrDevSigned==null)ptrDevSigned=0;
   /* else: no travel witness and no fast-yellow — hold the last
      map number; the compass swing moves nothing. */
   const line0=ptr.children&&ptr.children[0];
   if(line0)line0.className=ptrGreen?'mePtrLine on':'mePtrLine';
   if(typeof navLinePaint==='function')navLinePaint();
  }
  /* 1.260 (Hilal's field report, screenshot: remaining 19 m): deviating
     near the pin, about twenty metres out, the arrow neither turned
     yellow nor re-aimed at the pin — it stayed green in the phone's
     direction. Cause: the 1.223 arrival freeze below held angle AND
     colour for the whole of R=max(20 m,acc), so at 19 m he was still
     navigating but the pointer was already frozen. The freeze's job
     is only to stop GPS-wander circling while he is aligned/arrived;
     a REAL deviation near the pin must answer like it does far away.
     So inside R but beyond the <=12 m fade zone (where direction is
     meaningless and the freeze stays absolute), the pointer goes
     live again when his effective heading (fresh course walking, the
     phone's front still — ptrHeading, with the 1.258 lagging-chord
     guard) deviates past a threshold widened a little by the bearing
     uncertainty atan(acc/range), so wander alone does not unfreeze
     it; and while yellow-but-aligned it also stays live until green
     is re-earned, so returning from the deviation restores green and
     the pin aim before freezing again. Aligned inside R: frozen
     exactly as before, green and stable together. */
  let nearLive=false;
  /* 1.264 addition (Hilal's screenshot, remaining 11 m): inside the
     <=12 m zone the freeze was absolute, so the arrow never reflected
     back to the pin — passing or circling the pin at 11 m left it
     pointing the old way. Now at <=12 m the arrow stays live whenever
     its aim is >2 deg off the pin bearing and glides back onto the
     pin (slow tau below against bearing wander, fast only for a real
     reflection >45 deg); aligned within 2 deg it freezes as before. */
  if(inR&&ddPtr<=12&&!navTargetHidden()&&ptrSmooth!=null&&
     angDiff((tb-mapObj.getBearing()+360)%360,(ptrSmooth+360)%360)>2)nearLive=true;
  if(inR&&ddPtr>12&&!navTargetHidden()){
    /* 1.271: unfreeze on the same one deviation number — deviating
       (>=16, yellow) or straight-but-not-yet-green (<=10) goes live
       so the arrow re-aims and the colour answers near the pin;
       aligned green inside R freezes exactly as before. */
    if(devSm!=null&&(devSm>=16||(!ptrGreen&&devSm<=10))){nearLive=true;ptr._nearAlignSince=0}
    else if(devSm!=null&&devSm<=10&&ptrFrozenKey!==key&&ptrSmooth!=null&&
            angDiff((tb-mapObj.getBearing()+360)%360,(ptrSmooth+360)%360)>2){
      /* Returning from a near deviation: stay live while the glide
         re-aims at the pin, then latch the freeze again after
         800 ms aligned — bearing jitter alone may never let the
         error reach <=2, and without the latch the arrow would
         chase wander aligned, breaking the freeze it came from. */
      if(!ptr._nearAlignSince)ptr._nearAlignSince=Date.now();
      if(Date.now()-ptr._nearAlignSince<800)nearLive=true;
      else ptrFrozenKey=key;
    }else ptr._nearAlignSince=0;
  }
  /* 1.277 (Hilal: now the arrow does not move after the map freeze
     in sitting mode). Cause: the arrow's aim was the PIN bearing,
     and 1.276 froze the map pin-up sitting, so the screen angle
     (pin bearing - map bearing) was pinned at up however he turned
     the phone. Fix: stationary (the same proven 1.275 dispWalking
     detector, no new gate) the arrow aims at his smoothed phone
     front instead — the map stays frozen pin-up (1.276 untouched)
     while the arrow swings with the phone: facing the pin it sits
     up green, turned away it points where he faces, yellow (the
     colour judge already weighs the phone front 3x stationary).
     The arrival freeze below is bypassed sitting: it exists
     against GPS bearing wander, and the compass aim does not
     wander with the fix. The moment real walking is detected the
     aim returns to the pin bearing exactly as before, gliding
     from wherever the arrow points. */
  /* 1.302: corridor lock active — the arrow aim is the anchored
     green line bearing, fixed; a walking-detector dropout must not
     swing it to the phone front (measured 29 deg of arrow travel
     on a straight walk in the control). Sitting beyond the dropout
     grace returns the phone-front aim exactly as 1.277. */
  const lockAim=null; /* 1.305: arrow aims at the pin, never the corridor line */
  /* 1.302: sitting aim only when truly stationary — a walking-
     detector dropout mid-walk swung the arrow to the phone front
     (29 deg of travel on a straight walk, measured control). */
  /* 1.327 (Hilal's screenshot + diagnosis, remaining 0 m: «الآن
     أشير إلى جهة الغرب والسهم يتجه شمالًا، ربما هذا السبب في
     عدم الاستقامة على خط الدبوس» — compass غرب 248 deg, arrow
     still heading north). Cause: on the pin the arrow aim was
     still the pin bearing tb, but at <=12 m tb is GPS-wander
     noise around a point he already stands on, and the arrival
     freeze below held that stale geographic angle (north, from
     his approach) while he turned the phone west; the map hold
     at <=2.5 m (applyHeadingUp) meant nothing on screen answered
     his turn, so he could not line himself up on the pin line.
     Fix, arrival zone only (<=12 m, the established fade zone
     where direction-to-pin is meaningless): the arrow aims at
     his smoothed phone front itself (ptr._smPh, the same front
     the compass names), bypassing the arrival freeze, so the
     arrow turns with the phone and matches its front exactly;
     colour still judges deviation, so green still means his
     front is on the pin line. Beyond 12 m nothing changes:
     1.305 rule stands — map with the phone front, arrow to the
     pin counter to it. No front reading: old tb aim/freeze. */
  /* 1.331: the front aim takes the same aligned-baseline
     correction the map takes sitting (1.323), so arrow and map
     agree on his true front — raw aim against a corrected map
     left the arrow off his front by the compass offset. */
  /* 1.342 (Hilal's screenshot, compass شمال 347 deg, arrow
     pointing south down the screen: «عند اخفاء الدبوس يضل
     السهم يشير الى اتجاه الدبوس المفروض يشير الى مقدمة
     الهاتف»): hiding the pin took pin, ring, line and numbers
     (1.250-1.252) but the arrow aim stayed the pin bearing tb
     at every range beyond the <=12 m front aim above, so it
     kept pointing at the hidden pin. A hidden pin is no
     navigation target for the arrow: it aims at the smoothed
     phone front at ANY range, bypassing the arrival freeze
     below exactly as the on-pin front aim does, and at full
     opacity (the <=12 m fade is arrival-at-the-pin, and he is
     not navigating to a hidden pin). The hidden aim is the
     RAW front, no baseline correction: hidden, the map
     follows the uncorrected heading (applyHeadingUp) and the
     compass names the raw reading, so raw aim agrees with
     both and sits up as the map settles on his front. The
     visible pin is untouched: <=12 m corrected front aim
     (1.327/1.331), beyond it the arrow to the pin (1.305).
     No front reading: old tb aim/freeze. */
  const sitAim=(ptr._smPh!=null&&(ddPtr<=12||navTargetHidden()))
    ?((ptr._smPh-((!navTargetHidden()&&!(typeof dispWalking!=='undefined'&&dispWalking)&&ptr._fyBase!=null)?ptr._fyBase:0))+360)%360:null;
  // 1.238 (Hilal's report, 2026-12-16: two days earlier the arrow came
  // out with the dot near him): when the FIRST fix for a target already
  // lies inside R — or a new target is armed inside R — the freeze
  // returned before ptrSmooth/transform were ever seeded, so the
  // pointer showed unrotated (pointing up) or with the previous
  // target's stale angle. That first inside-R update now falls through
  // and seeds the angle once; every later inside-R update holds it.
  if(sitAim==null&&inR&&!nearLive&&ptrSmooth!=null&&(ptrFrozenKey===key||angDiff((tb-mapObj.getBearing()+360)%360,(ptrSmooth+360)%360)<=2)){
    /* 1.263: the freeze held the SCREEN angle and returned without
       touching the transform — while 1.262 made the map itself rotate
       near the pin, so the frozen arrow parted from the pin as the
       map turned under it. The freeze now holds the GEOGRAPHIC angle
       and the screen transform is recomputed against the live map
       bearing on every call (the map 'rotate' event calls updatePtr),
       so arrow and pin stay together while the map turns. */
    if(ptrFrozenKey!==key||ptrFrozenGeo==null)ptrFrozenGeo=(ptrSmooth+mapObj.getBearing()+360)%360;
    ptrFrozen=true;ptrFrozenKey=key;
    ptrSmooth=(ptrFrozenGeo-mapObj.getBearing()+360)%360;
    ptr.style.transform='translate(-50%,-50%) rotate('+ptrSmooth+'deg)';
    ptr.style.opacity=ddPtr<=12?'.25':'1';return}
  if(nearLive||sitAim!=null){ptrFrozenKey='';ptrFrozenGeo=null} // 1.260: re-freeze only once re-aimed (error<=2 above); 1.277: sitting compass aim never freezes
  ptrFrozen=sitAim==null&&inR&&!nearLive;
  const raw=(lockAim!=null?lockAim:(sitAim!=null?sitAim:tb))-mapObj.getBearing(); // 1.302: corridor aim = green line; 1.277: sitting aim = phone front; walking aim = pin
  // 1.248: TIME-based glide (was per-call: while walking, azimuth is
  // steady so calls came only on the 1 s fix and the arrow crept
  // 15-40%/s — seconds late to the pin). Tau by range (near = noisier
  // bearing = slower), standing shiver slower still, a deliberate
  // turn fast. A rAF continuation below finishes the glide between
  // fixes instead of waiting for the next call.
  const nowMs=(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
  /* 1.255: dt was capped at a whole second, so after any pause (azimuth
     steady while walking, calls only on the 1 s fix) one frame covered
     up to 92% of the error — the jump Hilal saw. Cap dt at two frames
     and slew at <=4 deg a frame (<=240 deg/s); the rAF continuation
     below carries the glide smoothly to the pin. */
  const dtRaw=ptr._ts?(nowMs-ptr._ts)/1000:0.016;
  const dtP=Math.min(0.034,dtRaw);
  ptr._ts=nowMs;
  let ptrErr=0;
  /* 1.303: walking far from the pin the arrow takes the map's
     bearing in the SAME frame (no glide lag): the old tau-0.4
     glide let the map rotate first and the arrow swing back
     seconds later, the counter-rotation Hilal saw, exaggerated
     beyond a small deviation. Near/sitting keep their glide. */
  if(ptrSmooth==null||ddPtr>12)ptrSmooth=raw; /* 1.305: arrow counter-rotates same frame, no glide lag */
  else{
    ptrErr=((raw-ptrSmooth+540)%360)-180;
    let tau=ddPtr<=12?(Math.abs(ptrErr)>45?0.25:0.9):(ddPtr<25?0.35:0.4); // 1.264: <=12 m re-aim slow vs wander, fast reflection
    const still=!(gpsCourse!=null&&Date.now()-gpsCourseTs<8000);
    if(still)tau=Math.abs(ptrErr)>25?0.35:(Math.abs(ptrErr)>5?0.55:Math.max(tau,1.4));
    if(sitAim!=null)tau=0.1; // 1.277: _smPh is already smoothed (tau 0.6); the glide must not lag the phone twice
    const f=1-Math.exp(-dtP/tau);
    let ptrStep=ptrErr*f;
    const ptrMax=Math.min(4,240*Math.max(dtRaw,0.001));
    if(ptrStep>ptrMax)ptrStep=ptrMax;else if(ptrStep<-ptrMax)ptrStep=-ptrMax;
    ptrSmooth=(ptrSmooth+ptrStep+360)%360;
    ptrErr=((raw-ptrSmooth+540)%360)-180;
  }
  ptr.style.transform='translate(-50%,-50%) rotate('+ptrSmooth+'deg)';
  ptr.style.opacity=(ddPtr<=12&&!navTargetHidden())?'.25':'1'; /* 1.342: hidden pin, front arrow at full opacity */
  if(Math.abs(ptrErr)>1&&!ptr._anim&&typeof requestAnimationFrame==='function'){
    ptr._anim=true;
    requestAnimationFrame(()=>{ptr._anim=false;updatePtr()});
  }
  // 1.271: colour decided by the one deviation judge above.

}
/* 1.151: an accuracy halo around his blue dot, drawn at the fix's OWN
   reported accuracy in metres — the honest picture of GPS: the dot is the
   phone's best guess and he is somewhere inside the disc. It answers his
   2026-11-24 field report "the blue circle overshot the place": the pin was
   recorded by one reading and he is located by another, and the two errors
   add up (his screenshot: 30 m). When the pin falls inside the halo, he has
   arrived — whatever side of the pin the dot itself sits on. */
function ensureHalo(){
  if(!mapObj)return false;
  try{
    if(!mapObj.getSource('halosrc')){
      mapObj.addSource('halosrc',{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[[]]}}});
      mapObj.addLayer({id:'halofill',type:'fill',source:'halosrc',paint:{'fill-color':'#4db2ff','fill-opacity':0.13}});
      mapObj.addLayer({id:'haloline',type:'line',source:'halosrc',paint:{'line-color':'#4db2ff','line-width':1.5,'line-opacity':0.55}});
    }
    return true;
  }catch(e){return false}
}
function renderHalo(){
  if(!mapObj||!myLoc)return;
  if(!ensureHalo())return;
  let src=null;try{src=mapObj.getSource('halosrc')}catch(e){}
  if(!src)return;
  const acc=(myLoc&&isFinite(myLoc.acc)&&myLoc.acc>0)?myLoc.acc:0;
  if(!acc||acc>1000){src.setData({type:'Feature',geometry:{type:'Polygon',coordinates:[[]]}});return}
  const c=(typeof dispLoc!=='undefined'&&dispLoc)?dispLoc:myLoc;
  /* 1.265: setData re-tessellates the polygon; skip it while the
     centre moved <0.5 m and accuracy is unchanged (zoom starvation). */
  const hc=renderHalo._c;
  if(hc&&Math.abs(hc.acc-acc)<0.5&&hav(hc.lat,hc.lng,c.lat,c.lng)<0.5)return;
  renderHalo._c={lat:c.lat,lng:c.lng,acc:acc};
  const r=Math.max(8,acc),pts=[],clat=Math.cos(c.lat*Math.PI/180);
  for(let k=0;k<=48;k++){
    const t=k/48*2*Math.PI;
    pts.push([c.lng+(r*Math.sin(t))/(111320*clat),c.lat+(r*Math.cos(t))/111320]);
  }
  src.setData({type:'Feature',geometry:{type:'Polygon',coordinates:[pts]}});
}
/* 1.148 (Hilal's order, 2026-11-24): NO lines on the map at all. He tested
   the dashed lines in the field and found them useless — the straight gold
   nav line (1.64) and the walked-path trail with its blue arrows
   (1.146/1.147) are both deleted. Guidance is now exactly what he praised:
   his small blue position dot, the gold dart, the target ring and the
   remaining-distance chip. */
/* 1.160: remaining ALONG THE LINE (Hilal's design): the counter falls
   only by progress projected onto the straight origin-to-target line.
   Sideways deviation does not reduce it; backward deviation increases
   it — the increase is the deviation itself.
   1.253 (Hilal's field report, 2026-12-16): he deviated from the path
   and «على الخط» stopped counting for a minute until he returned —
   pure projection is EXACTLY constant while walking sideways. The
   sideways deviation itself now counts too, like backward deviation:
   remaining = along-line remainder + the walk back to the line, so
   the counter moves metre by metre while deviating and while
   returning, and on the line it is unchanged (deviation 0). */
function lineRemaining(){
  if(!navLine||!myLoc)return null;
  const R=6371000,rad=Math.PI/180,latO=navLine.oLat*rad;
  const dxT=(navLine.tLng-navLine.oLng)*rad*R*Math.cos(latO),dyT=(navLine.tLat-navLine.oLat)*rad*R;
  const L2=dxT*dxT+dyT*dyT;if(L2<1)return null;
  const dxP=(myLoc.lng-navLine.oLng)*rad*R*Math.cos(latO),dyP=(myLoc.lat-navLine.oLat)*rad*R;
  const len=Math.sqrt(L2);
  const prog=(dxP*dxT+dyP*dyT)/len;
  const perp=Math.abs(dxP*dyT-dyP*dxT)/len;
  return Math.max(0,len-prog)+perp;
}
function updateNav(){
  if(!mapObj)return;
  if(!navTarget||!myLoc){
    const nd0=$('navDist');if(nd0)nd0.style.display='none';
    if(navArrowMarker){navArrowMarker.remove();navArrowMarker=null}
    if(navTgtMarker){navTgtMarker.remove();navTgtMarker=null}
    updatePtr();
    renderNavLine();
    return;
  }
  const b=brg(myLoc.lat,myLoc.lng,navTarget.lat,navTarget.lng);
  /* 1.252 (Hilal's order): hiding the pin takes the distance numbers
     (remaining / on the line) with it too — no measurement chip for a
     hidden pin, exactly like the yellow ring (1.251). Returning
     un-hides the place, so pin + ring + numbers come back together. */
  const nd=$('navDist');if(nd&&navTargetHidden())nd.style.display='none';
  else if(nd){const dd=hav(myLoc.lat,myLoc.lng,navTarget.lat,navTarget.lng);
    // 1.169 (Hilal's correction of 1.168): the arrival tag fired at the
    // 15 m zone and SWALLOWED the remaining-on-line number. The numbers
    // now never leave; "arrived" is a small green tag under them that
    // appears only when he is truly on the pin (<=10 m), and the chip's
    // border alone takes a green tint.
    // 1.182/1.183 (Hilal's field reports, 2026-11-25 18:44/19:06):
    // the green "arrived" tag fired at DEPARTURE — he arms a target
    // while standing on it, dd<=10, and the tag showed until he
    // walked 10 m away. The tag now runs on the ONE shared arrival
    // machine (arrivTick, see checkPinBells): it can appear only as
    // a RETURN — away beyond 25 m first, then back within 10 m.
    const arrived=arrivTick('tag:'+navTarget.lat.toFixed(5)+','+navTarget.lng.toFixed(5),dd,10,25).arrived;
    // 1.198 (Hilal's field report, 2026-11-27 17:15): the arrival tag
    // named every target "the pin" — even a signal he had navigated
    // to. It now names the target actually armed: navKind is set
    // where navigation opens (openMapAt's kind argument).
    const tag=arrived?(' <span style="color:#7dff9e;font-size:.72em;display:block">'+(journeyPin?L('✓ عند الدبوس','✓ At the pin'):(navKind==='w'?L('✓ وصلت الإشارة','✓ Arrived at the signal'):L('✓ وصلت إلى الدبوس','✓ Arrived')))+'</span>'):'';
    nd.style.borderColor=arrived?'rgba(61,255,122,.65)':'';
    if(journeyPin){const lr2=lineRemaining();
      // 1.183: the pin branch joins the same display system — the
      // along-the-line figure rides as the secondary line here too
      // (Hilal: "the direct system is not on the map screen" in pin
      // mode). The pin counter itself keeps its name and meaning.
      nd.innerHTML=L('البُعد عن الدبوس: ','From the pin: ')+chipDist(dd)+(lr2!=null?' <span style="opacity:.72;font-size:.72em;display:block">'+L('على الخط: ','On the line: ')+chipDist(lr2)+'</span>':'')+tag}
    else{const lr=lineRemaining();
      // 1.182 (b): the DIRECT distance is the chip's main number in
      // every mode — it reaches zero only when he stands on the
      // point itself, and it can never "not appear" (his 18:44
      // report: the small faint second line was effectively
      // invisible to him in the field). The along-the-line figure
      // (his 1.160 design) stays as the secondary line: a progress
      // measure that may reach zero early when he walks level with
      // the target while deviating sideways — now labelled as what
      // it is, under the number that means distance-to-the-point.
      if(lr!=null)nd.innerHTML=L('المتبقّي: ','Remaining: ')+chipDist(dd)+' <span style="opacity:.72;font-size:.72em;display:block">'+L('على الخط: ','On the line: ')+chipDist(lr)+'</span>'+tag;
      else nd.innerHTML=L('المتبقي: ','Remaining: ')+chipDist(dd)+tag}
    nd.style.display='block'}
  // 1.164: the free-floating gold dart (1.72's screen-space head) is
  // retired — Hilal found it unstable and designed its successor himself:
  // the dot-glued pointer (updatePtr above). The target ring stays.
  // 1.251: a hidden pin takes its yellow ring with it (navTargetHidden).
  if(navTargetHidden()){
    if(navTgtMarker){navTgtMarker.remove();navTgtMarker=null}
  }else if(!navTgtMarker){
    const te=document.createElement('div');te.className='navTgt';te.innerHTML='<span></span>';
    navTgtMarker=new maplibregl.Marker({element:te,anchor:'center'}).setLngLat([navTarget.lng,navTarget.lat]).addTo(mapObj);
  }else navTgtMarker.setLngLat([navTarget.lng,navTarget.lat]);
  updatePtr();
  renderNavLine();
}
/* 1.149 (Hilal's request, 2026-11-24): a REAL compass at the map's top-left.
   The dial ring rotates against his effective heading — GPS course while he
   walks, the phone's compass while he stands (effHeading, the same source
   the heading-up map uses) — so the gold pin at the top always marks the
   direction he is actually moving/facing, and the centre names it in words
   (شمال / شرق / جنوب / غرب and the in-betweens) with the degrees. */
/* 1.152: the compass got its own heading rule, separate from the map's
   effHeading (which holds the last GPS course for 25 s — right for rotating
   the map, wrong for a compass: Hilal would arrive, turn around, and the
   dial still showed his WALKING direction while he faced the opposite way).
   1.153 (Hilal's explicit order, 2026-11-24): the compass follows THE
   PHONE'S FRONT, always — the direction the top of the phone points,
   walking or standing. GPS course no longer feeds the dial at all; the
   map's heading-up mode keeps its own rule, untouched. */
let compassSmooth=null;
function compassHeading(){return phoneHeading()}
function renderCompass(){
  const ring=$('compassRing');if(!ring)return;
  const letters=[L('ش','N'),L('ق','E'),L('ج','S'),L('غ','W')];
  const key=letters.join('|');
  if(renderCompass._k!==key){
    renderCompass._k=key;
    const ids=['cN','cE','cS','cW'];
    for(let i=0;i<4;i++){const el=$(ids[i]);if(el)el.textContent=letters[i]}
  }
  let h=compassHeading();
  if(h!=null){ // 1.157: glide — advance 40% of the shortest arc per update, so raw sensor noise never makes the dial tremble
    if(compassSmooth==null)compassSmooth=h;else{const d=((h-compassSmooth+540)%360)-180;compassSmooth=(compassSmooth+d*0.4+360)%360}
    h=compassSmooth;
  }else compassSmooth=null;
  const dirEl=$('compassDir'),degEl=$('compassDeg');
  const cIds=['cN','cE','cS','cW'];
  const upright=hdeg=>{
    for(let i=0;i<4;i++){const el=$(cIds[i]);if(el)el.style.transform=((i===0||i===2)?'translateX(-50%)':'translateY(-50%)')+(hdeg?' rotate('+hdeg+'deg)':'')}
  };
  if(h==null){ring.style.transform='';upright(0);if(dirEl)dirEl.textContent='—';if(degEl)degEl.textContent='';return}
  ring.style.transform='rotate('+(-h)+'deg)';
  // 1.150: the letters travel around the dial but stay UPRIGHT — in 1.149
  // they spun with the ring, lying sideways and upside down, which read as
  // scrambled/reversed directions on Hilal's phone.
  upright(h);
  const names=L('شمال|شمال شرق|شرق|جنوب شرق|جنوب|جنوب غرب|غرب|شمال غرب','North|North-east|East|South-east|South|South-west|West|North-west').split('|');
  if(dirEl)dirEl.textContent=names[Math.round(h/45)%8];
  if(degEl)degEl.textContent=Math.round(h)+'°';
}
/* 1.154 (Hilal's order, 2026-11-24): the places-page return-arrow card is
   replaced by a NEWEST PINNED PLACE card. It shows the last place he pinned;
   tapping it starts a JOURNEY on the map from that pin: the map chip stops
   reading "remaining" and reads "distance from the pin" — zero while he
   stands on the pin, growing as he walks away, shrinking as he returns —
   with the gold dart still guiding. Any other navigation (a return target
   chosen elsewhere, start-over) ends journey mode. The card carries its own
   summary line, exactly as he asked. */
function renderJourney(){
  const nm=$('journeyName'),ds=$('journeyDist'),sm=$('journeySummary');
  if(!nm||!ds)return;
  if(sm)sm.textContent=L('وظيفة هذه البطاقة: تعرض آخر مكان ثبّتّه. اضغط المكان فتبدأ رحلة على الخريطة من ذلك الدبوس بعدّاد يبدأ من الصفر — يزيد كلما ابتعدت عن الدبوس وينقص كلما رجعت إليه، وخطٌّ صغير برأس أزرق ملتصق بدائرة زرقاء يرشدك إليه — أصفر عند الانحراف، وأخضر مضيء حين تتجه إلى المكان مستقيمًا.','What this card does: it shows the last place you pinned. Tap the place and a journey starts on the map from that pin, with a counter that starts at zero — it grows as you walk away from the pin and shrinks as you return to it, while a small line with a blue head, glued to a blue dot, guides you to it — yellow when you drift, glowing green when you head straight to the place.');
  const pl=state.places||[];
  if(!pl.length){nm.textContent=L('لا مكان مثبّت بعد','No pinned place yet');ds.textContent=L('ثبّت مكانك وسيظهر هنا','Pin your place and it will appear here');return}
  const p=pl[pl.length-1];
  nm.textContent='📍 '+p.name;
  ds.textContent=placeSavedLabel(p)+' • '+(myLoc?(fmtDist(hav(myLoc.lat,myLoc.lng,p.lat,p.lng))+L(' منك الآن — اضغط لبدء الرحلة',' from you now — tap to start the journey')):L('اضغط لبدء الرحلة على الخريطة','Tap to start the journey on the map'));
}
let searchedPlace=null; // 1.225: place found by name search (worldwide geocoding)
let coordPlace=null; // 1.226: centre typed as coordinates (any place in the world)
/* 1.229 (Hilal's report): names/messages of the search/coords features
   were cached as ready-made Arabic text, so switching to English left
   them Arabic. They are now state (placeName + the language it was
   fetched in, message kinds) repainted through L() on every switch;
   a name fetched in the other language is never shown — coordinates
   stand alone until the re-fetch in the current language returns. */
let packSearchMsgKind='',packSearchMsgArg='',packCoordMsgKind='',packCoordMsgArg='',lastSearchQuery='';
function coordDisplayName(){
  if(!coordPlace)return '';
  const coords=fmtCoordsDisp(coordPlace.lat,coordPlace.lng);
  return (coordPlace.placeName&&coordPlace.nameLang===uiLang)?coordPlace.placeName+' ('+coords+')':L('إحداثيات ','Coordinates ')+coords;
}
function searchedDisplayName(){
  if(!searchedPlace)return '';
  if(searchedPlace.name&&searchedPlace.nameLang===uiLang)return searchedPlace.name;
  return L('إحداثيات ','Coordinates ')+fmtCoordsDisp(searchedPlace.lat,searchedPlace.lng);
}
/* 1.231 (Hilal's report): downloaded-pack names are stored as ready-made
   text in the language of download day, so the packs list stayed Arabic
   in English. Display now follows the app language: structural parts
   (My current location / Map centre / Coordinates / the km suffix) are
   translated from the pack's own structure, and a place name stored in
   the other language is re-fetched by reverse geocoding in the current
   language while online. Until/if that fails the stored name stands as
   stored — never invented. Stored pack data itself is untouched (the
   stored name stays the registry identity for update/delete). */
let packNameCache={}; // 'lat,lng|lang' -> fetched place name ('' = tried, keep stored)
let packNamePending={};
function packNameKey(lat,lng,lang){return lat.toFixed(5)+','+lng.toFixed(5)+'|'+lang}
/* 1.234 (Hilal's order): «تسمية» beside update/delete labels ONLY the
   structural packs («موقعي الحالي» / «مركز الخريطة») — place-name and
   coordinate packs keep their own names. The label is stored locally
   (survives closing), keyed by the pack's stored identity, and shown
   exactly as he wrote it in either app language. Stored pack data
   itself is untouched, so update/delete identity never changes.
   1.237 (his correction): the structural name stays fixed and the
   label is only ADDED after it (موقعي الحالي — بيتي); emptying the
   label removes only the addition. */
function packStructuralBase(name){
  let n=(name||'').replace(/\s*\(\d+\s*(?:كم|km)\)\s*$/,'').replace(/\s*\(\u2066?(-?[\d.]+),\s*(-?[\d.]+)\u2069?\)\s*$/,'');
  // 1.266 (Hilal's report): a my-location pack downloaded while the
  // GPS fix was old was stored as «آخر موقع معروف (قبل …)» — it then
  // lost its fixed name and its «تسمية» button (copy took its place).
  // It IS a «موقعي الحالي» pack: structural, renameable, label added only.
  if(/^آخر موقع معروف/.test(n)||/^Last known location/.test(n))return 'موقعي الحالي';
  return (n==='موقعي الحالي'||n==='My current location'||n==='مساحة محددة على الخريطة'||n==='Selected area on the map'||n==='مركز الخريطة'||n==='Map centre')?n:''; // 1.313: renamed by Hilal; old stored pack names still recognised
}
function packRenameable(pk){return !!packStructuralBase(pk&&pk.name)}
function packCustomKey(pk){return (pk.name||'')+'|'+Number(pk.lat).toFixed(5)+','+Number(pk.lng).toFixed(5)+'|'+(pk.radiusKm||'')}
function packCustomNames(){try{return JSON.parse(localStorage.getItem('packCustomNames')||'{}')}catch(e){return{}}}
function packCustomName(pk){
  if(!packRenameable(pk))return '';
  const c=packCustomNames()[packCustomKey(pk)]||'';
  // 1.237: a stored label equal to the structural name itself (saved
  // from the old prefilled rename box) is no addition at all.
  return (c==='موقعي الحالي'||c==='My current location'||c==='مساحة محددة على الخريطة'||c==='Selected area on the map'||c==='مركز الخريطة'||c==='Map centre')?'':c;
}
function setPackCustomName(pk,name){
  const all=packCustomNames();const k=packCustomKey(pk);
  if(name)all[k]=name;else delete all[k];
  try{localStorage.setItem('packCustomNames',JSON.stringify(all))}catch(e){}
}
function packDisplayName(pk){
  let name=(pk&&pk.name)||'';
  let radius=pk&&pk.radiusKm;
  const rm=name.match(/\s*\((\d+)\s*(?:كم|km)\)\s*$/);
  if(rm){if(!radius)radius=+rm[1];name=name.slice(0,rm.index)}
  const custom=packCustomName(pk); // 1.237: his label is ADDED to the structural name, never replaces it
  let coordsSuffix='';
  const cm=name.match(/\s*\(\u2066?(-?[\d.]+),\s*(-?[\d.]+)\u2069?\)\s*$/);
  if(cm){coordsSuffix=' ('+((pk&&isFinite(pk.lat)&&isFinite(pk.lng))?fmtCoordsDisp(pk.lat,pk.lng):'\u2066'+cm[1]+', '+cm[2]+'\u2069')+')';name=name.slice(0,cm.index)}
  let base;
  if(name==='موقعي الحالي'||name==='My current location')base=L('موقعي الحالي','My current location');
  else if(name==='مساحة محددة على الخريطة'||name==='Selected area on the map'||name==='مركز الخريطة'||name==='Map centre')base=L('مساحة محددة على الخريطة','Selected area on the map'); // 1.313: old packs display under the new name
  else if(/^إحداثيات\s/.test(name)||/^Coordinates\s/.test(name))base=L('إحداثيات ','Coordinates ')+name.replace(/^(?:إحداثيات|Coordinates)\s+/,'');
  else if(/^آخر موقع معروف/.test(name)||/^Last known location/.test(name))base=L('موقعي الحالي','My current location'); // 1.266: stored last-known pack shows its fixed name again
  else if(AUTO_PLACE_NAME_RE.test(name)||name==='مكاني'||name==='My place')base=L('مكاني','My place');
  else{
    base=name;
    // 1.234: a pack downloaded by place-name search shows its
    // coordinates too, like a pack downloaded by coordinates.
    if(!coordsSuffix&&pk&&isFinite(pk.lat)&&isFinite(pk.lng))coordsSuffix=' ('+fmtCoordsDisp(pk.lat,pk.lng)+')';
    const storedLang=/[\u0600-\u06FF]/.test(name)?'ar':'en';
    if(pk&&isFinite(pk.lat)&&isFinite(pk.lng)&&storedLang!==uiLang){
      const key=packNameKey(pk.lat,pk.lng,uiLang);
      if(packNameCache[key])base=packNameCache[key];
      else if(!(key in packNameCache)&&!packNamePending[key]&&GN&&GN.reversePlace){
        packNamePending[key]=true;
        GN.reversePlace(pk.lat,pk.lng,uiLang==='en'?'en':'ar');
      }
    }
  }
  // 1.237 (Hilal's order): «موقعي الحالي»/«مركز الخريطة» stay fixed;
  // his label follows them (موقعي الحالي — بيتي), emptying it removes
  // only the addition.
  if(custom)base=base+' — '+custom;
  return base+coordsSuffix+(radius?' ('+radius+L(' كم',' km')+')':'');
}
function centreMsgText(name){
  return L('المركز الآن: ','Centre is now: ')+name+L(' — اختر النطاق (٢٥ أو ٥٠ أو ٥٠٠ كم) ثم نزّل الحزمة.',' — choose the range (25, 50 or 500 km), then download the pack.');
}
function paintPackSearchMsg(){
  const el=$('packSearchMsg');if(!el)return;
  el.textContent=
    packSearchMsgKind==='empty'?L('اكتب اسم الموقع أولًا.','Write the place name first.'):
    packSearchMsgKind==='unavailable'?L('البحث غير متاح في هذه النسخة.','Search is not available in this build.'):
    packSearchMsgKind==='searching'?L('جارٍ البحث… (يحتاج إنترنت)','Searching… (needs internet)'):
    packSearchMsgKind==='notfound'?L('لم يُعثر على الموقع — تأكد من الاسم والاتصال بالإنترنت ثم أعد المحاولة.','Place not found — check the name and your internet connection, then try again.'):
    packSearchMsgKind==='choose'?L('اختر الموقع ليكون مركز الحزمة:','Choose the place as the pack centre:'):
    packSearchMsgKind==='centre'&&searchedPlace?centreMsgText(searchedDisplayName()):
    packSearchMsgKind==='deleted'?L('حُذفت نتائج البحث من قائمة المركز. الحزمة المنزّلة باقية باسم موقعها وموقعه كما هي.','Search results deleted from the centre list. The downloaded pack remains with its place name and location, untouched.')+(packSearchMsgArg==='wasChosen'?L(' المركز الآن: موقعي الحالي.',' Centre is now: My current location.'):''):'';
}
function paintPackCoordMsg(){
  const el=$('packCoordMsg');if(!el)return;
  const err=packCoordMsgArg;
  el.textContent=
    packCoordMsgKind==='error'?(
      err==='empty'?L('أدخل الإحداثيات أولًا، مثال: 22.9333, 57.5333','Enter the coordinates first, e.g. 22.9333, 57.5333'):
      err==='swapped'?L('يبدو أن الرقمين معكوسان: خط العرض أولًا (بين ‎-90 و90) ثم خط الطول. صحّحهما وأعد المحاولة.','The two numbers look swapped: latitude first (between -90 and 90), then longitude. Fix them and try again.'):
      err==='lat'?L('خط العرض غير صحيح: يجب أن يكون بين ‎-90 و90.','Latitude is not valid: it must be between -90 and 90.'):
      err==='lng'?L('خط الطول غير صحيح: يجب أن يكون بين ‎-180 و180.','Longitude is not valid: it must be between -180 and 180.'):
      L('لم أفهم الإحداثيات. اكتبها هكذا: خط العرض، خط الطول — مثال: 22.9333, 57.5333','I could not read those coordinates. Write them as latitude, longitude — e.g. 22.9333, 57.5333')):
    packCoordMsgKind==='centre'&&coordPlace?centreMsgText(coordDisplayName())+(packCoordMsgArg==='fetching'?L(' جارٍ جلب اسم الموقع…',' Fetching the place name…'):''):
    packCoordMsgKind==='deleted'?L('حُذفت الإحداثيات من قائمة المركز. الحزمة المنزّلة باقية باسم موقعها وموقعه كما هي.','Coordinates deleted from the centre list. The downloaded pack remains with its place name and location, untouched.')+(packCoordMsgArg==='wasChosen'?L(' المركز الآن: موقعي الحالي.',' Centre is now: My current location.'):''):'';
}
function relocalizePackFeature(){
  paintPackSearchMsg();paintPackCoordMsg();
  // 1.231: downloaded-pack names follow the language too — clear failed
  // name fetches for the new language so switching retries while online,
  // then repaint (renderPacks re-requests any name still needed).
  Object.keys(packNameCache).forEach(k=>{if(!packNameCache[k]&&k.endsWith('|'+uiLang))delete packNameCache[k]});
  if(!_booting&&typeof renderPacks==='function')try{renderPacks()}catch(e){} // 1.288: boot defers it
  if(coordPlace&&coordPlace.nameLang!==uiLang&&GN&&GN.reversePlace){
    if(packCoordMsgKind==='centre')packCoordMsgArg='fetching';
    paintPackCoordMsg();
    GN.reversePlace(coordPlace.lat,coordPlace.lng,uiLang==='en'?'en':'ar');
  }
  if(lastSearchQuery&&GN&&GN.searchPlace&&(searchedPlace||packSearchMsgKind==='choose'||packSearchMsgKind==='notfound')){
    // re-run the same search in the new language: result buttons and the
    // chosen place's name return in it; the centre selection is kept.
    GN.searchPlace(lastSearchQuery,uiLang==='en'?'en':'ar');
  }
}
function packCenterCoords(){
  const v=$('packCenter').value;
  if(v==='coords'&&coordPlace)return{lat:coordPlace.lat,lng:coordPlace.lng,name:coordDisplayName()};
  if(v==='search'&&searchedPlace)return{lat:searchedPlace.lat,lng:searchedPlace.lng,name:searchedDisplayName()};
  if(v==='center'&&mapObj){const c=mapObj.getCenter();return{lat:c.lat,lng:c.lng,name:L('مساحة محددة على الخريطة','Selected area on the map')}}
  if(v&&v[0]==='p'){const p=(state.places||[])[+v.slice(1)];if(p)return{lat:p.lat,lng:p.lng,name:p.name}}
  if(myLoc)return{lat:myLoc.lat,lng:myLoc.lng,name:L('موقعي الحالي','My current location'),
    // 1.266: the pack is stored under its fixed structural name even
    // when the fix is old; the age is shown in the estimate only.
    displayName:fixAgeMs()<180000?L('موقعي الحالي','My current location'):L('موقعي الحالي (آخر قراءة ','My current location (last reading ')+fmtAge(fixAgeMs())+')'};
  return null;
}
function fillPackCenters(){
  const sel=$('packCenter');const cur=sel.value;
  sel.innerHTML='';
  const o1=document.createElement('option');o1.value='loc';o1.textContent=L('موقعي الحالي','My current location');sel.appendChild(o1);
  const o2=document.createElement('option');o2.value='center';o2.textContent=L('مساحة محددة على الخريطة','Selected area on the map');sel.appendChild(o2);
  if(searchedPlace){const o3=document.createElement('option');o3.value='search';o3.textContent='🔎 '+searchedDisplayName();sel.appendChild(o3);}
  if(coordPlace){const o4=document.createElement('option');o4.value='coords';o4.textContent='🧭 '+coordDisplayName();sel.appendChild(o4);}
  // 1.130: saved places no longer offered as pack centres (Hilal: the list would keep accumulating) — centres are current location or map centre only.
  if(cur)sel.value=cur;
  /* 1.330 (Hilal's screenshot: «مركز الحزمة» field completely empty
     while the coordinate still showed in the estimate below): the
     previous selection ('coords') no longer existed among the rebuilt
     options, so assigning it left the select with NO value at all —
     an empty field. A vanished selection now falls back clearly to
     «موقعي الحالي»; the field is never empty. */
  if(sel.value!==cur)sel.value='loc';
  const del=$('btnDelCoords');if(del)del.classList.toggle('hidden',!coordPlace||packDownloading); // 1.228; 1.330: coordinate stays until delete/exit
  const delS=$('btnDelSearch');if(delS)delS.classList.toggle('hidden',!(searchedPlace||lastSearchQuery)||packDownloading); // 1.236; 1.245
}
/* 1.289: every location fix on the open map used to re-run the
   pack estimate — a native stat-check of ~8.6k tile files on the
   JS thread, competing with tile painting while the map opens and
   while he walks. The estimate only changes meaningfully after
   real movement: refresh at most every 15 s, or sooner after
   moving 200 m from the last estimate. Direct callers (radius,
   centre, download buttons) still refresh immediately. */
let _packEstAt=0,_packEstLoc=null;
function refreshPackEstThrottled(){
  const now=Date.now();
  if(_packEstLoc&&myLoc&&now-_packEstAt<15000&&hav(_packEstLoc.lat,_packEstLoc.lng,myLoc.lat,myLoc.lng)<200)return;
  _packEstAt=now;_packEstLoc=myLoc?{lat:myLoc.lat,lng:myLoc.lng}:null;
  refreshPackEst();
}
/* 1.295 (Hilal's own suspicion, proven in code: pack size): packInfo
   is a SYNCHRONOUS bridge call stat-checking every tile of the pack
   — ~47k files for the new 500 km quality — on the UI thread, and
   it ran inside the tap handler (radius/centre/language/move-end),
   so the tap itself waited for the scan. The estimate now paints
   after the tap's frame, coalesced: the button responds at once,
   the numbers follow a frame later. */
let _packEstQueued=false;
function refreshPackEst(){
  if(_packEstQueued)return;_packEstQueued=true;
  const run=()=>{_packEstQueued=false;refreshPackEstNow()};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>setTimeout(run,0));
  else setTimeout(run,0);
}
/* 1.312: the estimate scan (~48k tile stat-checks at 500 km) runs
   on a native background thread; only the newest request paints.
   The synchronous bridge call froze the map thread — with the map
   centre selected it re-ran on every moveend (see initMap), which
   was Hilal's «تعليق في الخريطة» with navy voids after his 500 km
   map-centre pack. Same numbers, same text; «موقعي الحالي» packs
   and tiles are untouched. */
let _packEstSeq=0,_packEstPending=null;
/* 1.325 (Hilal's report «لم يحدث شيء»: after 1.324 the estimate
   still showed 623 «عنصر جديد» after updating his copied-coordinate
   pack): 1.324 DID repaint the estimate — but for «موقعي الحالي»,
   because finishing the coordinate pack clears the coordinate
   result and the selector falls back to his GPS centre, a DIFFERENT
   centre whose 25 km tile set legitimately differs by 623 tiles
   (623 new + 3572 shared vs the pack's 4172 checked). The estimate
   now stays pinned to the exact centre/radius of the pack that just
   finished downloading/updating — so it reads ~0 new for THAT pack —
   until he himself changes centre, radius, search or coordinates.
   The download button follows the same pin, so what the estimate
   shows is exactly what a press would fetch. */
let _packEstPin=null;
window.__onPackInfo=(seq,info)=>{
  if(seq!==_packEstSeq||!_packEstPending)return;
  const p=_packEstPending;_packEstPending=null;
  paintPackEst(p.c,p.radius,info||{});
};
function paintPackEst(c,radius,info){
  try{
    $('packEst').textContent='≈ '+(info.newTiles!==undefined?info.newTiles:info.tiles)+L(' عنصر جديد يُنزَّل (طرق متجهية + أقمار) · ≈ ',' new items to download (vector roads + satellite) · ≈ ')+info.mb+L(' ميغا',' MB')+(info.sharedTiles?L(' · و',' · and ')+info.sharedTiles+L(' بلاطة موجودة على هاتفك أصلًا من حزم سابقة — تُشارَك ولا تُنزَّل من جديد',' tiles are already on your phone from earlier packs — shared, not downloaded again'):'')+L(' · المركز: ',' · centre: ')+(c.displayName||c.name)+L(' · النطاق ',' · range ')+radius+L(' كم',' km')+(info.glyphs?L(' · يشمل خطوط الأسماء (عربية ولاتينية) (~٥ ميغا، تُنزَّل مرة واحدة فقط)',' · includes the name fonts (Arabic and Latin) (~5 MB, downloaded once only)'):'')
      /* 1.296 (Hilal's order): no minute numbers at all in the pack
         warning — the same small figure on both slow and Wi-Fi
         when nothing new remains read as a lie. Only longer time on a slow connection,
         less time on fast Wi-Fi. */
      +(radius>=500?L(' ⚠️ تنبيه قبل التنزيل: حزمة كبيرة — وقت أطول في الاتصال البطيء، ووقت أقل في الواي فاي السريع، وقد يكبر الحجم في المدن الكثيفة. نزّلها على واي فاي إن أمكن، وتأكد من مساحة هاتفك.',' ⚠️ Before downloading: a large pack — longer time on a slow connection, and less time on fast Wi-Fi, and size can grow in dense cities. Download on Wi-Fi if you can, and check your phone space.'):'');
  }catch(e){$('packEst').textContent=''}
}
function refreshPackEstNow(){
  if(!GN||(!GN.packInfo&&!GN.packInfoAsync))return;
  const c=_packEstPin?{lat:_packEstPin.lat,lng:_packEstPin.lng,name:_packEstPin.name}:packCenterCoords();
  const estRadius=_packEstPin?_packEstPin.radius:packRadius;
  if(!c){
    _packEstSeq++;_packEstPending=null;
    $('packEst').textContent=L('لم يُحدَّد موقعك بعد — فعّل GPS وامنح التطبيق إذن الموقع وانتظر ثوانٍ حتى تظهر نقطتك، أو اختر «مساحة محددة على الخريطة» وحرّك الخريطة إلى أي بقعة ونزّل حولها (يعمل بلا GPS تمامًا).','Your location is not fixed yet — turn on GPS, grant the app location permission and wait a few seconds for your dot, or choose Selected area on the map, move the map to any spot and download around it (works with no GPS at all).');
    if(!packDownloading)$('btnDownloadPack').disabled=true;
    return;
  }
  if(!packDownloading)$('btnDownloadPack').disabled=false;
  if(GN.packInfoAsync){
    const seq=++_packEstSeq;
    _packEstPending={c:c,radius:estRadius};
    GN.packInfoAsync(c.lat,c.lng,estRadius,seq);
    return;
  }
  try{paintPackEst(c,estRadius,JSON.parse(GN.packInfo(c.lat,c.lng,estRadius)))}
  catch(e){$('packEst').textContent=''}
}
/* 1.230 (Hilal's order): tapping a downloaded pack previews its place —
   the camera flies to the pack centre at a zoom fitting its range
   (25/50/500 km). Preview ONLY: navTarget, myLoc and downloads are
   untouched. Travel by flyTo + cameraForBounds, never fitBounds
   (1.178: fitBounds settles unpainted on this WebView). */
/* 1.232 (Hilal's order): previewing a downloaded pack marks its centre
   with a medium WHITE dot so he sees the exact place he flew to; the
   dot disappears when he presses «موقعي» to return to his own place.
   Preview only — navTarget and myLoc are untouched. */
let packPreviewMarker=null;
function showPackPreviewDot(lat,lng){
  if(!mapObj||typeof maplibregl==='undefined'||!isFinite(lat)||!isFinite(lng))return;
  try{
    if(packPreviewMarker){try{packPreviewMarker.remove()}catch(e){}packPreviewMarker=null}
    const el=document.createElement('div');el.className='packDot';
    packPreviewMarker=new maplibregl.Marker({element:el,anchor:'center'})
      .setLngLat([lng,lat]).addTo(mapObj);
  }catch(e){packPreviewMarker=null}
}
function hidePackPreviewDot(){
  if(packPreviewMarker){try{packPreviewMarker.remove()}catch(e){}packPreviewMarker=null}
}
function packPreviewZoom(lat,radiusKm){
  const r=Math.max(1,radiusKm||25);
  const dLat=r/111.32;
  const dLng=r/(111.32*Math.max(0.2,Math.cos(lat*Math.PI/180)));
  return {dLat:dLat,dLng:dLng,fallback:(r>=500?7:(r>=50?9:10))};
}
function previewPack(pk){
  if(!pk||!isFinite(pk.lat)||!isFinite(pk.lng))return;
  const card=$('mapCard');if(card)card.scrollIntoView({behavior:'smooth'});
  let n=0;
  const iv=setInterval(()=>{
    n++;
    if(mapObj){clearInterval(iv);
      const b=packPreviewZoom(pk.lat,pk.radiusKm);
      let zoom=b.fallback;
      try{
        const cam=mapObj.cameraForBounds([[pk.lng-b.dLng,pk.lat-b.dLat],[pk.lng+b.dLng,pk.lat+b.dLat]],{padding:40});
        if(cam&&isFinite(cam.zoom))zoom=Math.max(7,Math.min(14,cam.zoom));
      }catch(e){}
      showPackPreviewDot(pk.lat,pk.lng);
      try{mapObj.flyTo({center:[pk.lng,pk.lat],zoom:zoom,bearing:mapObj.getBearing()})}catch(e){} /* 1.350 bearing kept across zoom flight */
      try{mapObj.once('moveend',()=>{try{mapObj.triggerRepaint()}catch(e){}})}catch(e){}
      healMapSoon();
    }
    else if(n>24)clearInterval(iv);
  },150);
}
function renderPacks(){
  if(!GN||!GN.listPacks)return;
  let data={};try{data=JSON.parse(GN.listPacks())}catch(e){}
  _packsCache=data.packs||[]; // 1.317: coverage cache for openPlaceOrNotice — refreshed on every pack render (download/delete/clear)
  const list=$('packsList');list.innerHTML='';
  (data.packs||[]).forEach((pk,i)=>{
    const row=document.createElement('div');row.className='row spread';
    const d=new Date(pk.at);
    const label=document.createElement('span');label.className='grow';label.style.cursor='pointer';
    label.title=L('معاينة على الخريطة','Preview on map');
    label.textContent='🗺️ '+packDisplayName(pk)+L(' — نطاق ',' — range ')+pk.radiusKm+L(' كم · ',' km · ')+pk.mb+L(' ميغا · ',' MB · ')+d.toLocaleDateString(uiLang==='en'?'en':'ar');
    label.onclick=()=>previewPack(pk); // 1.230: preview only — update/delete buttons stay separate and never preview
    row.appendChild(label);
    const upd=document.createElement('button');upd.className='btn small packBtn';upd.textContent=L('تحديث','Update');
    upd.onclick=()=>{
      // 1.133: SMART update — native checks first (vec build stamp +
      // per-tile sat ETags), counts what is new/changed, and fetches
      // only that. Same pack name => registry refreshed in place.
      const job={kind:'pack',name:pk.name,lat:pk.lat,lng:pk.lng,radius:pk.radiusKm,smart:true};
      if(packDownloading){queuePack(job);return}
      startPackJob(job);
    };
    row.appendChild(upd);
    const del=document.createElement('button');del.className='btn small danger packBtn';del.textContent=L('حذف الحزمة','Delete pack');
    let armed=false,armT=null;
    del.onclick=()=>{
      if(!armed){armed=true;del.textContent=L('متأكد؟ احذف بلاطاتها','Sure? Delete its tiles');armT=setTimeout(()=>{armed=false;del.textContent=L('حذف الحزمة','Delete pack')},4000);return}
      clearTimeout(armT);del.textContent=L('جارٍ الحذف…','Deleting…');del.disabled=true;
      setTimeout(()=>{
        let res={};try{res=JSON.parse(GN.deletePackTiles(JSON.stringify({name:pk.name,lat:pk.lat,lng:pk.lng,radiusKm:pk.radiusKm})))}catch(e){} // 1.316: delete by identity, never by list index
        renderPacks();
        if(res.ok)$('packProgTxt').textContent=L('حُذفت بلاطات الحزمة الخاصة بها: ',"Deleted this pack's own tiles: ")+res.deleted+L(' بلاطة · ',' tiles · ')+res.mb+L(' ميغا حُرّرت. البلاطات المشتركة مع حزم أخرى وطبقة الزوم البعيد بقيت.',' MB freed. Tiles shared with other packs and the far-zoom layer stayed.');
        else $('packProgTxt').textContent=L('تعذّر الحذف — أعد المحاولة.','Deletion failed — try again.');
      },30);
    };
    row.appendChild(del);
    if(packRenameable(pk)){ // 1.234: rename structural packs only
      const ren=document.createElement('button');ren.className='btn small packBtn';ren.textContent=L('تسمية','Rename');
      ren.onclick=()=>{
        const inp=document.createElement('input');inp.className='inp';inp.style.flex='1';
        inp.value=packCustomName(pk); // 1.237: the box holds only his added label; the structural name stays fixed
        inp.placeholder=L('أضف تسمية…','Add a label…');
        const save=document.createElement('button');save.className='btn small packBtn';save.textContent=L('حفظ','Save');
        row.innerHTML='';row.appendChild(inp);row.appendChild(save);inp.focus();inp.select();
        save.onclick=()=>{setPackCustomName(pk,inp.value.trim());renderPacks()};
      };
      row.appendChild(ren);
    }else if(isFinite(pk.lat)&&isFinite(pk.lng)){ // 1.234: copy coords (search + coordinates packs)
      const cpy=document.createElement('button');cpy.className='btn small packBtn';cpy.textContent=L('نسخ','Copy');
      cpy.title=L('نسخ الإحداثيات','Copy coordinates');
      cpy.onclick=()=>{if(GN&&GN.copyText)GN.copyText(fmtCoords(pk.lat,pk.lng));toast(L('نُسخت الإحداثيات: ','Coordinates copied: ')+fmtCoordsDisp(pk.lat,pk.lng))};
      row.appendChild(cpy);
    }
    list.appendChild(row);
  });
  partialTiles=data.partialTiles||0;updatePackButtons();renderMapStats();
  if(!(data.packs||[]).length)list.innerHTML='<p class="dim">'+L('لا حزم بعد — نزّل أول حزمة من الأعلى.','No packs yet — download your first pack above.')+'</p>';
  $('tilesSize').textContent=L('حجم الخرائط على هاتفك الآن: ','Map size on your phone now: ')+(data.tilesMB||0)+L(' ميغا',' MB');
  const hs=$('packStatus');
  if(hs)hs.textContent=(data.tilesMB>0)?(L('على هاتفك خرائط بحجم ','You have maps of ')+data.tilesMB+L(' ميغا — تعمل بلا إنترنت.',' MB on your phone — they work with no internet.')):L('لا خرائط منزّلة بعد.','No downloaded maps yet.');
}
let partialTiles=0;
let packQueue=[];
let packJobRefresh=false,packJobName=''; // 1.132: the running job's kind — updates report in their own counter inside the packs card, never in the download section
let packJobKey=''; // 1.134: identity of the RUNNING job — a second press for the same pack must not queue a twin that restarts it at 100%

/* 1.245 (Hilal's report): «إيقاف التنزيل (يبقى ما نزل)» then leaving
   the app — even removing it from Recents — lost the search result
   and the download looked like it started again. The stopped state
   (search result / typed coordinates, chosen centre, radius, job and
   progress) is now saved natively with a synchronous commit on start,
   on progress and the moment Stop is pressed; on a cold reopen it is
   restored exactly, the button says «استئناف التنزيل», and resuming
   skips every tile that already arrived (shared store) without the
   counter ever falling back to zero. */
let packResume=null,packCurrentJob=null,packResumeFloor=0,packResumeSavedAt=0;
function packResumeSnapshot(job){
  return {v:1,status:'running',
    job:{name:job.name,lat:job.lat,lng:job.lng,radius:job.radius},
    centreKind:$('packCenter').value||'loc',
    query:lastSearchQuery||'',searchInput:($('packSearchInp').value||''),
    coordInput:($('packCoordInp').value||''),
    searchedPlace:searchedPlace?{lat:searchedPlace.lat,lng:searchedPlace.lng,name:searchedPlace.name||'',nameLang:searchedPlace.nameLang||''}:null,
    coordPlace:coordPlace?{lat:coordPlace.lat,lng:coordPlace.lng,placeName:coordPlace.placeName||'',nameLang:coordPlace.nameLang||''}:null,
    radius:job.radius,done:0,total:0,layer:'',at:Date.now()};
}
function validPackResume(st){
  return !!(st&&st.v===1&&st.job&&isFinite(st.job.lat)&&isFinite(st.job.lng)
    &&[25,50,500].includes(+st.job.radius)&&typeof st.job.name==='string'&&st.job.name);
}
function persistPackResume(force){
  if(!packResume)return;
  const now=Date.now();
  if(!force&&now-packResumeSavedAt<1000)return;
  packResumeSavedAt=now;packResume.at=now;
  const json=JSON.stringify(packResume);
  try{if(GN&&GN.savePackResume)GN.savePackResume(json)}catch(e){}
  try{localStorage.setItem('packResume',json)}catch(e){}
}
function clearPackResume(){
  packResume=null;packResumeFloor=0;
  try{if(GN&&GN.clearPackResume)GN.clearPackResume()}catch(e){}
  try{localStorage.removeItem('packResume')}catch(e){}
  paintPackResume();
}
/* 1.245 (Hilal's addition): the search result used for the pack stays
   visible through downloading, stopping, leaving and returning — it
   disappears only when that download completes or is cancelled with
   discard. A different result the user found meanwhile is never
   touched (coordinates must match the finished job).
   1.330 (Hilal's order: «تختفي الإحداثية من مركز الحزمة، عدّلها على
   أن تختفي بعد الحذف أو الخروج من التطبيق فقط», with his screenshot
   of the empty centre field): the typed COORDINATE is no longer
   cleared here at all — not on completion, not on discard. It stays
   in the pack-centre list, selected, with its input and message,
   until he presses «حذف الإحداثيات» himself or leaves the app
   (coordPlace is in-memory only; a stopped download's saved resume
   still restores it per 1.245). */
function clearPackCentreResult(kind,job){
  let cleared=false;
  if(kind==='search'&&searchedPlace&&job
      &&Math.abs(searchedPlace.lat-job.lat)<1e-6&&Math.abs(searchedPlace.lng-job.lng)<1e-6){
    searchedPlace=null;lastSearchQuery='';
    $('packSearchInp').value='';$('packSearchRes').innerHTML='';
    packSearchMsgKind='';packSearchMsgArg='';paintPackSearchMsg();cleared=true;
  }
  if(cleared){
    fillPackCenters(); // 1.330: vanished selection falls back to «موقعي الحالي», never empty
    refreshPackEst();
  }
  return cleared;
}
function packResumeMatchesSelection(){
  if(!packResume||packDownloading)return false;
  if(+packRadius!==+packResume.radius)return false;
  const kind=$('packCenter').value||'loc';
  if(kind!==packResume.centreKind)return false;
  if(kind==='search'&&searchedPlace)
    return Math.abs(searchedPlace.lat-packResume.job.lat)<1e-6&&Math.abs(searchedPlace.lng-packResume.job.lng)<1e-6;
  if(kind==='coords'&&coordPlace)
    return Math.abs(coordPlace.lat-packResume.job.lat)<1e-6&&Math.abs(coordPlace.lng-packResume.job.lng)<1e-6;
  return true; // loc / map centre: resume the exact saved centre
}
function paintPackResume(){
  const btn=$('btnDownloadPack');if(!btn)return;
  if(packResume&&!packDownloading){
    const done=packResume.done||0,total=packResume.total||0;
    const pct=total?Math.round(done/total*100):0;
    $('packProgWrap').classList.remove('hidden');
    $('packProgBar').style.width=pct+'%';
    $('packProgTxt').textContent=L('⏸ تنزيل متوقف محفوظ حول «','⏸ Stopped download saved around “')
      +packResume.job.name+L('» — وصل ','” — reached ')+done+' / '+total+' ('+pct+L('٪','%')
      +L('). ما نزل باقٍ على هاتفك، والاستئناف يكمل من حيث توقف.',' ). What arrived stays on your phone; resuming continues where it stopped.');
    if(done>0)partialTiles=Math.max(partialTiles,done);
  }
  btn.textContent=packResumeMatchesSelection()
    ?L('استئناف التنزيل من حيث توقف','Resume the download where it stopped')
    :L('نزّل الحزمة (طرق متجهية + أقمار — أسماء الأماكن بلغة التطبيق)','Download the pack (vector roads + satellite — place names in the app language)');
  if(typeof updatePackButtons==='function')updatePackButtons();
}
function restorePackResume(){
  let st=null;
  try{if(GN&&GN.loadPackResume)st=JSON.parse(GN.loadPackResume()||'null')}catch(e){}
  if(!validPackResume(st)){try{st=JSON.parse(localStorage.getItem('packResume')||'null')}catch(e){}}
  if(!validPackResume(st))return false;
  packResume=st;packResume.status='paused'; // running at kill time = stopped, honestly
  packResumeFloor=st.done||0;
  searchedPlace=st.searchedPlace&&isFinite(st.searchedPlace.lat)?st.searchedPlace:null;
  coordPlace=st.coordPlace&&isFinite(st.coordPlace.lat)?st.coordPlace:null;
  // 1.245: never lose the result itself — rebuild it from the saved job
  // if an older/partial state lacks the place object.
  if(st.centreKind==='search'&&!searchedPlace)
    searchedPlace={lat:st.job.lat,lng:st.job.lng,name:(st.job.name||'').replace(/\s*\(\d+\s*(?:كم|km)\)\s*$/,''),nameLang:''};
  if(st.centreKind==='coords'&&!coordPlace)
    coordPlace={lat:st.job.lat,lng:st.job.lng,placeName:'',nameLang:''};
  lastSearchQuery=st.query||'';
  $('packSearchInp').value=st.searchInput||st.query||'';
  $('packCoordInp').value=st.coordInput||'';
  packRadius=+st.radius;
  document.querySelectorAll('.packR').forEach(b=>b.classList.toggle('sel',+b.dataset.r===packRadius));
  fillPackCenters();
  const kind=st.centreKind||'loc';
  $('packCenter').value=(kind==='search'&&searchedPlace)?'search':(kind==='coords'&&coordPlace)?'coords':kind;
  if(searchedPlace){packSearchMsgKind='centre';paintPackSearchMsg()}
  if(coordPlace){packCoordMsgKind='centre';packCoordMsgArg='';paintPackCoordMsg()}
  paintPackResume();if(!_booted)deferPackWork();else refreshPackEst(); // 1.288
  return true;
}
function startPackJob(job){
  packDownloading=true;packJobRefresh=!!job.refresh||!!job.smart;packJobName=job.name||'';packJobKey=job.kind+'|'+job.name;
  packCurrentJob=job;
  const plainPack=job.kind==='pack'&&!job.refresh&&!job.smart;
  if(plainPack){
    if(job.resume&&validPackResume(packResume)){
      packResume.status='running';packResumeFloor=packResume.done||0;
    }else{
      packResume=job.resumeState&&validPackResume(job.resumeState)?job.resumeState:packResumeSnapshot(job);
      packResume.status='running';packResume.done=0;packResume.total=0;packResumeFloor=0;
    }
    persistPackResume(true); // 1.245: saved before the first tile
  }
  /* 1.325 (Hilal: «فوق تنزيل الحزمة يظهر عدّاد فارغ تحته بدأ
     التنزيل»): a SMART update has job.smart but no job.refresh, so
     it fell into the download branch — empty download counter shown
     above the button with «بدأ التنزيل حول…» under it, while its
     real progress/completion painted in the update counter below,
     leaving the empty counter and stale text forever. Smart update
     is an update in the UI too, and any stale download counter is
     cleared when it starts. */
  if(job.refresh||job.smart){
    $('updProgWrap').classList.remove('hidden');
    $('updProgBar').style.width='0%';
    $('updProgTxt').textContent=job.smart?(L('بدأ تحديث «','Update started for “')+job.name+L('»…','”…')):(L('بدأ تحديث «','Update started for “')+job.name+L('» — يُعاد جلب كل بلاطاتها من جديد…','” — re-fetching all of its tiles…'));
    $('packProgWrap').classList.add('hidden');
    $('packProgBar').style.width='0%';$('packProgTxt').textContent='';
  }else{
    $('packProgWrap').classList.remove('hidden');
    const rp=plainPack&&packResume&&packResume.total?Math.round((packResume.done||0)/packResume.total*100):0;
    $('packProgBar').style.width=rp+'%'; // 1.245: resume never shows 0 again
  }
  if(job.kind==='base'){$('packProgTxt').textContent=L('بدأ تنزيل خريطة أساس عُمان…','Started downloading the Oman base map…');GN.downloadBase()}
  else{if(!job.refresh&&!job.smart)$('packProgTxt').textContent=job.resume?L('يُستأنف التنزيل حول «','Resuming the download around “')+job.name+L('» من حيث توقف — ما نزل لا يُنزَّل من جديد…','” where it stopped — what arrived is not downloaded again…'):L('بدأ التنزيل حول «','Download started around “')+job.name+L('»…','”…');GN.downloadPack(job.name,job.lat,job.lng,job.radius,!!job.refresh,!!job.smart,!!job.resume)}
  updatePackButtons();
}
function queuePack(job){
  if(packJobKey===(job.kind+'|'+job.name)){
    // 1.134: the same pack is already running — a queued twin would
    // restart the job the moment it reaches 100%.
    if(job.smart){$('updProgWrap').classList.remove('hidden');$('updProgTxt').textContent=L('«','“')+job.name+L('» قيد التحديث الآن — الضغطة الثانية لا تضيف شيئًا.','” is already updating — a second tap adds nothing.')}
    else $('packProgTxt').textContent=L('«','“')+job.name+L('» قيد التنزيل الآن — الضغطة الثانية لا تضيف شيئًا.','” is already downloading — a second tap adds nothing.');
    return;
  }
  if(packQueue.some(q=>q.kind===job.kind&&q.name===job.name)){$('packProgTxt').textContent=L('«','“')+job.name+L('» في الانتظار أصلًا.','” is already in the queue.');return}
  packQueue.push(job);
  $('packProgTxt').textContent=L('أُضيفت «','Added “')+job.name+L('»','”')+(job.smart?L(' (تحديث ذكي)',' (smart update)'):(job.refresh?L(' (تحديث كامل)',' (full update)'):''))+L(' إلى الانتظار — ستُنزّل تلقائيًا بعد الحالية، دون ضغطة أخرى. (',' to the queue — it will run automatically after the current one, with no second tap. (')+packQueue.length+L(' في الانتظار)',' in queue)');
}
function renderMapStats(){
  const el=$('mapStats');if(!el||!GN||!GN.mapStats)return;
  try{const s=JSON.parse(GN.mapStats());
    el.textContent=L('على الهاتف الآن: بلاطات متجهية ','On the phone now: vector tiles ')+(s.vec||0)+L(' · بلاطات أقمار ',' · satellite tiles ')+(s.sat||0)+L(' · ملفات خطوط الأسماء ',' · name font files ')+(s.glyphs||0)+'/57';
  }catch(e){}
}
function updatePackButtons(){
  // 1.137: an update carries its OWN stop button in the packs card;
  // the download card's stop/discard belong to downloads only.
  const updRun=packDownloading&&packJobRefresh;
  $('btnStopPack').style.display=(packDownloading&&!packJobRefresh)?'':'none';
  $('btnDiscardPack').style.display=((packDownloading&&!packJobRefresh)||(partialTiles>0&&!updRun)||(packResume&&!packDownloading))?'':'none'; // 1.245
  const cu=$('btnCancelUpdate');if(cu)cu.classList.toggle('hidden',!updRun);
  const delC=$('btnDelCoords');if(delC)delC.classList.toggle('hidden',!coordPlace||packDownloading); // 1.245
  const delS=$('btnDelSearch');if(delS)delS.classList.toggle('hidden',!(searchedPlace||lastSearchQuery)||packDownloading); // 1.245
}
/* 1.295: during a big pack download progress arrived every 10 tiles
   (dozens of JS calls a second at parallel speed), each rewriting
   DOM + buttons and starving taps app-wide. Coalesce to at most
   one paint per 200 ms, latest value wins; the final tile and
   __onPackDone always paint at once. */
let _packProgAt=0,_packProgPending=null,_packProgTimer=null;
window.__onPackProgress=p=>{
  const _now=Date.now();
  if(p&&p.total&&p.done<p.total&&_now-_packProgAt<200){
    _packProgPending=p;
    if(!_packProgTimer)_packProgTimer=setTimeout(()=>{_packProgTimer=null;const q=_packProgPending;_packProgPending=null;if(q)window.__onPackProgress(q)},200-(_now-_packProgAt));
    return;
  }
  _packProgAt=_now;_packProgPending=null;
  if(packJobRefresh){
    $('updProgWrap').classList.remove('hidden');
    const pctU=p.total?Math.round(p.done/p.total*100):0;
    $('updProgBar').style.width=pctU+'%';
    $('updProgTxt').textContent=L('جارٍ تحديث «','Updating “')+packJobName+L('»… ','”… ')+p.done+' / '+p.total+' ('+pctU+L('٪','%')+L(') — حُدّثت حتى الآن: ',') — updated so far: ')+(p.updated||0)+L(' بلاطة',' tiles');
    updatePackButtons();
    return;
  }
  $('packProgWrap').classList.remove('hidden');
  /* 1.245: on resume the native pass re-scans from the first tile but
     skips everything already on the phone; the counter shown never
     falls below where it stopped. */
  const shownDone=Math.max(p.done,packResumeFloor);
  const shownTotal=p.total||(packResume?packResume.total:0);
  if(packResume&&packCurrentJob&&packCurrentJob.kind==='pack'&&!packJobRefresh){
    packResume.done=Math.max(packResume.done||0,p.done);
    packResume.total=shownTotal;packResume.layer=p.layer||packResume.layer||'';
    packResume.status='running';persistPackResume(false);
  }
  const pct=shownTotal?Math.round(shownDone/shownTotal*100):0;
  $('packProgBar').style.width=pct+'%';
  $('packProgTxt').textContent=L('جارٍ التنزيل… ','Downloading… ')+shownDone+' / '+shownTotal+' ('+pct+L('٪','%')+') — '+(p.layer==='sat'?L('طبقة الأقمار','Satellite layer'):(p.layer==='glyphs'?L('خطوط الأسماء العربية','Arabic name fonts'):L('طبقة الطرق المتجهية','Vector roads layer')));
  updatePackButtons();
};
window.__onPackDone=r=>{
  if(_packProgTimer){clearTimeout(_packProgTimer);_packProgTimer=null}_packProgPending=null;
  packDownloading=false;packJobKey='';
  $('btnDownloadPack').disabled=false;
  const PT=packJobRefresh?$('updProgTxt'):$('packProgTxt');
  const PB=packJobRefresh?$('updProgBar'):$('packProgBar');
  /* 1.245: completion/discard clears the saved stopped state; stop or
     a lost connection keeps it, with the furthest progress reached. */
  const plainDone=packCurrentJob&&packCurrentJob.kind==='pack'&&!packJobRefresh;
  if(plainDone&&(r.ok||r.discarded)){
    const doneKind=packResume?packResume.centreKind:'',doneJob=packCurrentJob;
    clearPackResume();
    clearPackCentreResult(doneKind,doneJob); // 1.245 search only; 1.330: coordinate stays until delete/exit
  }
  else if(plainDone&&packResume){
    packResume.status='paused';
    packResume.done=Math.max(packResume.done||0,r.tiles||0);
    persistPackResume(true);
  }
  /* 1.325: pin the estimate to the finished pack's exact centre
     (download AND smart update) before clearPackCentreResult's
     repaint can fall back to «موقعي الحالي» — see _packEstPin. */
  const finishedJob=packCurrentJob;
  if(r.ok&&finishedJob&&finishedJob.kind==='pack'&&isFinite(finishedJob.lat)&&isFinite(finishedJob.lng))
    _packEstPin={lat:finishedJob.lat,lng:finishedJob.lng,radius:+finishedJob.radius||packRadius,
      name:(finishedJob.name||'').replace(/\s*\(\d+\s*(?:كم|km)\)\s*$/,'')};
  packCurrentJob=null;packResumeFloor=0;
  if(r.discarded){
    PT.textContent=packJobRefresh?L('أُلغي التحديث وحُذفت بلاطات هذه الجلسة.','Update cancelled — this session’s tiles were deleted.'):L('أُلغي التنزيل وحُذفت بلاطات هذه الجلسة.','Download cancelled — this session’s tiles were deleted.');
    PB.style.width='0%';partialTiles=0;
  }else if(r.ok){
    if(packJobRefresh&&r.smart){
      const sm=r.sourceMissing||0;
      if(r.ready===0&&sm===0){
        PT.textContent=L('✅ لا تحديثات لـ«','✅ No updates for “')+packJobName+L('»: فُحصت ','”: checked ')+r.tiles+L(' بلاطة وكلها متزامنة أصلًا.',' tiles, and all are already in sync.')+(r.fast?L(' (منها ',' (of them, ')+r.fast+L(' من ذاكرة التحقق — لم يُسأل الخادم عنها)',' came from the verification cache — the server was not asked)'):'')+(r.unverifiable?' ('+r.unverifiable+L(' بلاطة بلا بصمة محفوظة جُلبت مرة واحدة لتثبيت بصمتها.)',' tiles had no saved fingerprint and were fetched once to plant it.)'):'')+(r.baseline?L(' وسُجّلت نسخة بيانات الطرق الحالية خطَّ أساس للفحص القادم.',' The current roads-data build was recorded as the baseline for the next check.'):'');
      }else if(r.fresh===0&&sm>0&&r.ready<=sm){
        PT.textContent=L('✅ لا تحديثات حقيقية لـ«','✅ No real updates for “')+packJobName+L('»: فُحصت ','”: checked ')+r.tiles+L(' بلاطة وكل الموجود متزامن؛ و',' tiles and everything present is in sync; and ')+sm+L(' بلاطة غير موجودة في المصدر أصلًا — سُجّلت الآن وستُتخطّى في كل فحص قادم فلا تُهدر وقتًا عليها.',' tiles do not exist at the source at all — recorded now, and skipped in every future check so no time is wasted on them.')+(r.baseline?L(' وسُجّلت نسخة الطرق الحالية خطَّ أساس.',' The current roads build was recorded as a baseline.'):'');
      }else{
        PT.textContent=L('✅ اكتمل التحديث الذكي لـ«','✅ Smart update for “')+packJobName+L('»: فُحصت ','” complete: checked ')+r.tiles+L(' بلاطة — حُدّثت ',' tiles — updated only ')+r.fresh+L(' فقط (',' (')+r.newTiles+L(' جديدة + ',' new + ')+r.changedTiles+L(' متغيّرة)، و',' changed), and ')+r.synced+L(' كانت متزامنة أصلًا.',' were already in sync.')+(r.fast?L(' (منها ',' (of them, ')+r.fast+L(' من ذاكرة التحقق)',' via the verification cache)'):'')+(sm?L(' و',' And ')+sm+L(' بلاطة غير موجودة في المصدر — سُجّلت لتُتخطّى لاحقًا.',' tiles do not exist at the source — recorded to be skipped later.'):'')+(r.fails?L(' وتعذّر جلب ',' And ')+r.fails+L('.',' could not be fetched.'):'')+(r.unverifiable?L(' و',' And ')+r.unverifiable+L(' بلاطة بلا بصمة جُلبت مرة واحدة لتثبيت بصمتها.',' tiles without a fingerprint were fetched once to plant it.'):'')+(r.baseline?L(' وسُجّلت نسخة الطرق الحالية خطَّ أساس.',' The current roads build was recorded as a baseline.'):'');
      }
    }else if(packJobRefresh){
      PT.textContent=L('✅ اكتمل تحديث «','✅ Update for “')+packJobName+L('»: أُعيد جلب ','” complete: re-fetched ')+r.fresh+L(' عنصرًا · ',' items · ')+r.mb+L(' ميغا — الحزمة الآن متزامنة مع بيانات المصدر.',' MB — the pack is now in sync with the source data.');
    }else if(r.zeroRejected){
      /* 1.329 (Hilal's order): a pack whose size is zero (every tile
         already shared on the phone) is refused entry into the
         downloaded-packs list — the map is ready, but no 0 MB row. */
      PT.textContent=L('✅ فُحص ','✅ Checked ')+r.tiles+L(' عنصرًا — كلها موجودة على هاتفك أصلًا وحجم الحزمة صفر، فلم تُضف إلى قائمة الحزم المنزّلة. الخريطة جاهزة بلا إنترنت.',' items — all already on your phone and the pack size is zero, so it was not added to the downloaded-packs list. The map is ready with no internet.');
    }else if(r.fresh===0){
      PT.textContent=L('✅ فُحص ','✅ Checked ')+r.tiles+L(' عنصرًا — كلها موجودة على هاتفك أصلًا، فلم يُنزَّل شيء جديد. الخريطة جاهزة بلا إنترنت.',' items — all already on your phone, so nothing new was downloaded. The map is ready with no internet.');
    }else if(r.base){
      PT.textContent=L('✅ اكتملت حزمة الأساس: ','✅ Base pack complete: ')+r.fresh+L(' عنصر جديد — كل عُمان ظاهرة الآن عند الزوم البعيد.',' new items — all of Oman now appears at far zoom.');
    }else{
      PT.textContent=L('✅ اكتمل التنزيل: ','✅ Download complete: ')+r.fresh+L(' عنصر جديد · ',' new items · ')+r.mb+L(' ميغا (من أصل ',' MB (of ')+r.tiles+L(' عنصرًا — والباقي كان موجودًا). الخريطة جاهزة بلا إنترنت.',' items — the rest were already present). The map is ready with no internet.');
    }
    PB.style.width='100%';partialTiles=0;
    refreshMapStyle(true); /* 1.312: re-ask every tile, cached voids die */
  }else if(r.cancelled){
    PT.textContent=packJobRefresh?L('أُوقف التحديث — ما جُلب حُدّث، والباقي بقي بنسخته السابقة صالحًا.','Update stopped — what was fetched is updated; the rest kept its previous version, still valid.'):L('أُوقف التنزيل — ما نزل يبقى محفوظًا ويُستكمل لاحقًا.','Download stopped — what arrived stays saved and can be completed later.');
  }else{
    PT.textContent=packJobRefresh?L('تعذّر إكمال التحديث (انقطع الاتصال؟) — ما جُلب حُدّث والباقي بقي صالحًا؛ أعد التحديث لاستكماله.','The update could not finish (connection lost?) — what was fetched is updated and the rest stays valid; run the update again to complete it.'):L('تعذّر إكمال التنزيل (انقطع الاتصال؟) — ما نزل محفوظ، أعد المحاولة لاستكمال الباقي.','The download could not finish (connection lost?) — what arrived is saved; try again to complete the rest.');
  }
  /* 1.325: an update finishing must not leave the empty download
     counter + «بدأ التنزيل» above the button (see startPackJob). */
  if(packJobRefresh&&/^(بدأ التنزيل|يُستأنف التنزيل|Download started|Resuming the download)/.test($('packProgTxt').textContent||'')){
    $('packProgWrap').classList.add('hidden');$('packProgBar').style.width='0%';$('packProgTxt').textContent='';
  }
  renderPacks();
  /* 1.324 (Hilal's report: after downloading a copied-coordinate pack
     and pressing Update — «لا تحديثات» — the estimate above still
     showed thousands of «عنصر جديد» that were never downloaded): the
     estimate was never refreshed when a download/update finished, so
     the pre-download count stayed on screen as if those new items
     were still owed. Repaint it from the tiles now on the phone. */
  refreshPackEst();
  if(packResume&&!packDownloading)paintPackResume(); // 1.245
  // Queue (1.45): a finished download starts the next queued one by itself;
  // any cancel (keep or discard) stops the whole line — predictable.
  if(r.cancelled||r.discarded){packQueue=[]}
  else if(packQueue.length){
    const nxt=packQueue.shift();
    (packJobRefresh?$('updProgTxt'):$('packProgTxt')).textContent+=L(' — ويبدأ الآن: ',' — starting now: ')+nxt.name;
    setTimeout(()=>startPackJob(nxt),700);
  }
};
$('btnOpenMap').onclick=openMap;
$('btnOpenMap2').onclick=openMap;
$('btnOpenMapDl').onclick=()=>{showPage('map');setTimeout(()=>{const el=$('packCard');if(el)el.scrollIntoView({behavior:'smooth'})},150)};
$('btnBackFromMap').onclick=()=>showPage('home');
$('btnLayerRoads').onclick=()=>setMapLayer(false);
$('btnLayerSat').onclick=()=>setMapLayer(true);
$('btnHeadingUp').onclick=()=>{headingUp=!headingUp;$('btnHeadingUp').classList.toggle('gold',headingUp);lastBearingApplied=null;smHeading=null;if(headingUp){applyHeadingUp();keepNavArrowVisible(true)}else if(mapObj){try{mapObj.easeTo({bearing:0,duration:300})}catch(e){}}};
$('btnMyLoc').onclick=()=>{
  hidePackPreviewDot(); // 1.232: returning to my place ends the pack preview dot
  if(!myLoc){if(GN&&GN.requestLocation)GN.requestLocation();alert(L('لا إشارة GPS بعد: امنح التطبيق إذن الموقع وفعّل GPS ثم انتظر ثوانٍ.','No GPS signal yet: grant the app location permission, turn on GPS, then wait a few seconds.'));return}
  if(mapObj)mapObj.flyTo({center:[myLoc.lng,myLoc.lat],zoom:Math.max(mapObj.getZoom(),12),bearing:mapObj.getBearing()}); /* 1.350 bearing kept across zoom flight */
};
let mapFs=false;
$('btnFullMap').onclick=()=>{
  mapFs=!mapFs;
  $('mapCard').classList.toggle('fs',mapFs);
  document.body.classList.toggle('mapfs',mapFs);
  $('btnFullMap').textContent=mapFs?L('✕ إغلاق','✕ Close'):L('⛶ ملء الشاشة','⛶ Fullscreen');
  try{if(GN&&GN.setImmersive)GN.setImmersive(mapFs)}catch(_){}
  setTimeout(()=>{if(mapObj)mapObj.resize()},140);
  setTimeout(()=>{if(mapObj)mapObj.resize()},450);
};
$('btnPinHere').onclick=()=>{
  if(!myLoc){alert(L('بانتظار إشارة GPS…','Waiting for a GPS signal…'));return}
  const d=new Date();
  const nm=L('مكاني','My place'); // 1.240: name only, no time in the name
  const pl=state.places||[];pl.push({name:nm,lat:myLoc.lat,lng:myLoc.lng,savedAt:d.getTime()});
  GN&&GN.savePlaces(JSON.stringify(pl));state.places=pl;
  renderPlaces();renderMapPlaces();
  const mkNew=mapMarkers[mapMarkers.length-1];
  if(mkNew){try{mkNew.togglePopup()}catch(_){}
    setTimeout(()=>{const rb=document.querySelector('.pinRen');if(rb)rb.click()},300);}
  const b=$('btnPinHere');const t=b.textContent;b.textContent=L('✓ ثُبّت: ','✓ Pinned: ')+nm;
  setTimeout(()=>{b.textContent=t},2400);
};
/* 1.225 (Hilal's order): search any place by name, in any country, and
   download the pack around it. Geocoding is online (OpenStreetMap
   Nominatim via the native bridge); the pack itself then works offline.
   25/50 km options are untouched. */
function doPackSearch(){
  const q=($('packSearchInp').value||'').trim();
  if(!q){packSearchMsgKind='empty';paintPackSearchMsg();return}
  if(!GN||!GN.searchPlace){packSearchMsgKind='unavailable';paintPackSearchMsg();return}
  lastSearchQuery=q;packSearchMsgArg='';
  packSearchMsgKind='searching';paintPackSearchMsg();fillPackCenters();
  $('packSearchRes').innerHTML='';
  GN.searchPlace(q,uiLang==='en'?'en':'ar');
}
window.__onPlaceSearch=function(res){
  if(!lastSearchQuery)return; // 1.236: search deleted while reply was in flight
  if(res&&res.lang&&res.lang!==uiLang)return; // stale reply in the previous language
  const box=$('packSearchRes');box.innerHTML='';
  const list=(res&&res.results)||[];
  if(!list.length){packSearchMsgKind='notfound';paintPackSearchMsg();return}
  // 1.229: a re-search after a language switch refreshes the chosen
  // place's name from the nearest result, in the current language.
  if(searchedPlace&&searchedPlace.nameLang!==uiLang){
    let best=null,bd=1e18;
    list.forEach(r=>{const d=(r.lat-searchedPlace.lat)**2+(r.lng-searchedPlace.lng)**2;if(d<bd){bd=d;best=r}});
    if(best&&bd<0.01){searchedPlace.name=best.short||best.name;searchedPlace.nameLang=uiLang;
      const keep=$('packCenter').value;fillPackCenters();if(keep)$('packCenter').value=keep;refreshPackEst();}
  }
  if(packSearchMsgKind!=='centre')packSearchMsgKind='choose';
  paintPackSearchMsg();
  list.forEach(r=>{
    const b=document.createElement('button');b.className='btn small';b.style.display='block';b.style.margin='4px 0';b.style.textAlign='start';
    b.textContent='📍 '+r.name;
    b.onclick=()=>{
      searchedPlace={lat:r.lat,lng:r.lng,name:r.short||r.name,nameLang:uiLang};_packEstPin=null; // 1.325
      fillPackCenters();$('packCenter').value='search';
      packSearchMsgKind='centre';paintPackSearchMsg();
      refreshPackEst();
    };
    box.appendChild(b);
  });
};
$('btnPackSearch').onclick=doPackSearch;
$('packSearchInp').addEventListener('keydown',e=>{if(e.key==='Enter')doPackSearch()});
/* 1.226 (Hilal's order): type/paste coordinates of any place in the world
   as the pack centre, then download 25/50/500 km around it. Accepts
   "lat, lon", "lat lon", geo:lat,lon, lat=.. lon=.., N/E/S/W letters,
   DMS (22°56'00"N 57°32'00"E) and Arabic-Indic digits. Invalid input is
   rejected with a clear message; nothing is guessed silently. */
function parseCoords(raw){
  let s=(''+(raw||'')).trim();
  if(!s)return{err:'empty'};
  s=s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  s=s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'');
  s=s.replace(/٫/g,'.').replace(/،/g,',').replace(/^geo:/i,'').split(/[?;]/)[0];
  const kv=s.match(/lat(?:itude)?\s*[:=]?\s*(-?[\d.]+)[^\d-]+l(?:on|ng)(?:gitude)?\s*[:=]?\s*(-?[\d.]+)/i);
  if(kv)return checkCoords(parseFloat(kv[1]),parseFloat(kv[2]));
  const dms=[...s.matchAll(/(-?\d+(?:\.\d+)?)\s*[°d]\s*(?:(\d+(?:\.\d+)?)\s*['′m]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:["″s])\s*)?([NSEW])?/gi)]
    .filter(m=>m[2]!==undefined||m[4]);
  if(dms.length>=2){
    const val=m=>{let v=Math.abs(parseFloat(m[1]))+(parseFloat(m[2])||0)/60+(parseFloat(m[3])||0)/3600;
      if(parseFloat(m[1])<0||/^[SW]$/i.test(m[4]||''))v=-v;return v};
    let a=dms[0],b=dms[1];
    if(/^[EW]$/i.test(a[4]||'')&&/^[NS]$/i.test(b[4]||'')){const t=a;a=b;b=t}
    return checkCoords(val(a),val(b));
  }
  const parts=s.replace(/([NSEW])/gi,' $1 ').split(/[\s,]+/).filter(Boolean);
  const nums=[];let latSign=0,lngSign=0,seen=0;
  for(const p of parts){
    if(/^[NS]$/i.test(p)){if(seen<=1)latSign=/^S$/i.test(p)?-1:1;continue}
    if(/^[EW]$/i.test(p)){lngSign=/^W$/i.test(p)?-1:1;continue}
    if(/^-?\d+(?:\.\d+)?$/.test(p)){nums.push(parseFloat(p));seen++}
    else return{err:'format'};
  }
  if(nums.length!==2)return{err:'format'};
  const lat=latSign?Math.abs(nums[0])*latSign:nums[0];
  const lng=lngSign?Math.abs(nums[1])*lngSign:nums[1];
  return checkCoords(lat,lng);
}
function checkCoords(lat,lng){
  if(!isFinite(lat)||!isFinite(lng))return{err:'format'};
  if(Math.abs(lat)>90&&Math.abs(lat)<=180&&Math.abs(lng)<=90)return{err:'swapped'};
  if(Math.abs(lat)>90)return{err:'lat'};
  if(Math.abs(lng)>180)return{err:'lng'};
  return{lat:lat,lng:lng};
}
function doPackCoords(){
  const r=parseCoords($('packCoordInp').value);
  if(r.err){packCoordMsgKind='error';packCoordMsgArg=r.err;paintPackCoordMsg();return}
  coordPlace={lat:r.lat,lng:r.lng,placeName:'',nameLang:''};_packEstPin=null; // 1.325
  fillPackCenters();$('packCenter').value='coords';
  packCoordMsgKind='centre';packCoordMsgArg=(GN&&GN.reversePlace)?'fetching':'';
  paintPackCoordMsg();
  refreshPackEst();
  /* 1.227 (Hilal's order): show the place name beside typed coordinates.
     Reverse geocoding is online (Nominatim via the native bridge); if it
     fails or there is no internet the coordinates stand alone, with no
     invented name. */
  if(GN&&GN.reversePlace)GN.reversePlace(r.lat,r.lng,uiLang==='en'?'en':'ar');
}
window.__onCoordName=function(res){
  if(!res)return;
  // 1.231: a downloaded pack's place name re-fetched in the app language
  // (packDisplayName) — cache it under its own language and repaint the
  // list; an empty reply marks the attempt so the stored name stands.
  if(isFinite(res.lat)&&isFinite(res.lng)&&res.lang){
    const key=packNameKey(res.lat,res.lng,res.lang);
    if(packNamePending[key]){
      delete packNamePending[key];
      packNameCache[key]=(res.name||'').trim();
      if(typeof renderPacks==='function')try{renderPacks()}catch(e){}
    }
  }
  if(!coordPlace)return;
  if(res.lang&&res.lang!==uiLang)return; // stale reply in the previous language
  if(Math.abs(coordPlace.lat-res.lat)>1e-9||Math.abs(coordPlace.lng-res.lng)>1e-9)return; // stale reply for older coordinates
  const nm=(res.name||'').trim();
  coordPlace.placeName=nm;coordPlace.nameLang=nm?uiLang:'';
  if(packCoordMsgKind==='centre')packCoordMsgArg='';
  const keep=$('packCenter').value;
  fillPackCenters();$('packCenter').value=keep||'coords';
  paintPackCoordMsg();
  refreshPackEst();
};
/* 1.228 (Hilal's order): delete the typed coordinates from the pack-centre
   list. Downloaded packs keep their place name and location untouched —
   this only removes the centre entry. If the coordinates were the chosen
   centre, selection returns clearly to My current location. */
function doDeleteCoords(){
  if(!coordPlace)return;_packEstPin=null; // 1.325
  if(packResume&&packResume.centreKind==='coords'&&!packDownloading)clearPackResume(); // 1.245
  const wasChosen=$('packCenter').value==='coords';
  coordPlace=null;
  $('packCoordInp').value='';
  fillPackCenters();
  if(wasChosen)$('packCenter').value='loc';
  packCoordMsgKind='deleted';packCoordMsgArg=wasChosen?'wasChosen':'';
  paintPackCoordMsg();
  refreshPackEst();
}
/* 1.236 (Hilal's order): delete the place-name search results like the
   typed coordinates — results, searched place and search box cleared,
   downloaded packs keep their place name and location untouched. If the
   searched place was the chosen centre, selection returns clearly to
   My current location. */
function doDeleteSearch(){
  if(!searchedPlace&&!lastSearchQuery)return;_packEstPin=null; // 1.325
  if(packResume&&packResume.centreKind==='search'&&!packDownloading)clearPackResume(); // 1.245
  const wasChosen=$('packCenter').value==='search';
  searchedPlace=null;lastSearchQuery='';
  $('packSearchInp').value='';
  $('packSearchRes').innerHTML='';
  fillPackCenters();
  if(wasChosen)$('packCenter').value='loc';
  packSearchMsgKind='deleted';packSearchMsgArg=wasChosen?'wasChosen':'';
  paintPackSearchMsg();
  refreshPackEst();
}
$('btnDelSearch').onclick=doDeleteSearch;
$('btnDelCoords').onclick=doDeleteCoords;
$('btnPackCoord').onclick=doPackCoords;
$('packCoordInp').addEventListener('keydown',e=>{if(e.key==='Enter')doPackCoords()});
$('packCenter').addEventListener('change',()=>{_packEstPin=null;refreshPackEst();paintPackResume()}); // 1.245; 1.325 pin ends on his own centre change
document.querySelectorAll('.packR').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.packR').forEach(x=>x.classList.remove('sel'));
  b.classList.add('sel');packRadius=+b.dataset.r;_packEstPin=null;refreshPackEst();paintPackResume(); // 1.245; 1.325
});
$('btnDownloadPack').onclick=()=>{
  if(!GN||!GN.downloadPack)return;
  /* 1.245: the saved stopped download resumes with its exact centre,
     radius and progress — even if GPS/map centre moved since. */
  if(!packDownloading&&packResumeMatchesSelection()){
    const j=packResume.job;
    startPackJob({kind:'pack',name:j.name,lat:j.lat,lng:j.lng,radius:+j.radius,resume:true});
    return;
  }
  /* 1.325: while the estimate is pinned to the finished pack, the
     button downloads that same centre/radius — estimate and action
     can never disagree about which «عناصر جديدة» are meant. */
  const c=_packEstPin?{lat:_packEstPin.lat,lng:_packEstPin.lng,name:_packEstPin.name}:packCenterCoords();
  const dlRadius=_packEstPin?_packEstPin.radius:packRadius;
  if(!c){alert(L('لا موقع معروف بعد: فعّل GPS وانتظر ثوانٍ، أو بدّل إلى «مساحة محددة على الخريطة».','No known location yet: turn on GPS and wait a few seconds, or switch to Selected area on the map.'));return}
  const job={kind:'pack',name:c.name+' ('+dlRadius+L(' كم',' km')+')',lat:c.lat,lng:c.lng,radius:dlRadius};
  job.resumeState=packResumeSnapshot(job); // captured now, even if queued
  if(packDownloading){queuePack(job);return}
  startPackJob(job);
};
$('btnStopPack').onclick=()=>{
  /* 1.245: the stopped state is committed BEFORE cancelling, so even
     removing the app from Recents in the same moment keeps it. */
  if(packResume&&packCurrentJob&&packCurrentJob.kind==='pack'&&!packJobRefresh){
    packResume.status='paused';persistPackResume(true);
  }
  if(GN&&GN.cancelPack)GN.cancelPack();
};
$('btnCancelUpdate').onclick=()=>{if(GN&&GN.cancelPack)GN.cancelPack()};
$('btnDiscardPack').onclick=()=>{
  if(!confirm(L('إلغاء التنزيل وحذف البلاطات التي نزلت في هذه الجلسة؟','Cancel the download and delete the tiles that arrived in this session?')))return;
  if(GN&&GN.cancelPackDiscard)GN.cancelPackDiscard();
  if(!packDownloading){
    const discKind=packResume?packResume.centreKind:'';
    const discJob=packResume?packResume.job:null;
    clearPackResume();clearPackCentreResult(discKind,discJob); // 1.245 search only; 1.330: coordinate stays until delete/exit
    partialTiles=0;updatePackButtons();$('packProgTxt').textContent=L('أُلغي التنزيل وحُذفت بلاطات هذه الجلسة.','Download cancelled — this session’s tiles were deleted.');$('packProgBar').style.width='0%';setTimeout(renderPacks,400)}
};
function fixAgeMs(){return (myLoc&&myLoc.at)?(Date.now()-myLoc.at):Infinity}
function fmtAge(ms){
  const s=Math.round(ms/1000);
  if(uiLang==='en'){
    if(s<90)return'just now';
    const m=Math.round(s/60);if(m<60)return m+' min ago';
    const h=Math.round(m/60);if(h<24)return h+' h ago';
    return Math.round(h/24)+' d ago';
  }
  if(s<90)return'الآن تقريبًا';
  const m=Math.round(s/60);if(m<60)return'قبل '+m+' دقيقة';
  const h=Math.round(m/60);if(h<24)return'قبل '+h+' ساعة';
  return'قبل '+Math.round(h/24)+' يوم';
}
function renderLocStatus(){
  const el=$('locStatus');if(!el)return;
  /* 1.278 (Hilal's report): the location-settings button appeared
     beside «إغلاق» while location was already working. Cause: it was
     shown whenever the fix was stale (>3 min, e.g. sitting still) or
     not yet arrived, regardless of the phone's Location switch. Now
     it shows only when the native side reports Location actually off
     (sig.locOn===false); a stale fix with Location on just waits. */
  const locOff=(typeof sig!=='undefined'&&sig&&sig.locOn===false);
  $('btnLocSettings').classList.toggle('hidden',!locOff);
  if(myLoc&&fixAgeMs()<180000){
    el.textContent=L('📍 موقعك الآن (قراءة حية)','📍 Your location now (live reading)')+(myLoc.acc?L(' — دقة ±',' — accuracy ±')+Math.round(myLoc.acc)+L('م','m'):'');
  }else if(myLoc){
    el.textContent=L('📍 آخر موقع يتذكّره الهاتف — ','📍 Last location the phone remembers — ')+fmtAge(fixAgeMs())+(myLoc.acc?L('، دقة ±',', accuracy ±')+Math.round(myLoc.acc)+L('م','m'):'')+(locOff
      ?L(' — قد لا يكون مكانك الحالي؛ فعّل GPS لتحديثه.',' — it may not be where you are now; turn on GPS to update it.')
      :L(' — الموقع يعمل، بانتظار قراءة أحدث.',' — Location is on, waiting for a fresher reading.'));
  }else{
    el.textContent=locOff
      ?L('📍 موقعك غير معروف بعد — التطبيق لا يستطيع تشغيل GPS بنفسه؛ فعّله من إعدادات الهاتف وامنح التطبيق إذن الموقع.','📍 Your location is not known yet — the app cannot switch GPS on by itself; turn it on in the phone settings and grant the app location permission.')
      :L('📍 الموقع يعمل، بانتظار أول قراءة…','📍 Location is on, waiting for the first reading…');
  }
}
/* 1.344 (Hilal: opening Location settings feels heavy): fire on
   pointerdown — the moment the finger lands, not after click
   synthesis — with instant pressed feedback; a 1 s guard stops the
   following click (or a double tap) opening Settings twice. */
let _locSetAt=0;
function openLocSettingsFast(btn){
  const now=Date.now();if(now-_locSetAt<1000)return;_locSetAt=now;
  if(btn){btn.style.opacity=.55;setTimeout(()=>{btn.style.opacity=''},600)}
  if(GN&&GN.openLocationSettings)GN.openLocationSettings();
}
[$('btnLocSettings'),$('btnLocOn')].forEach(b=>{if(!b)return;
  b.addEventListener('pointerdown',e=>{e.preventDefault();openLocSettingsFast(b)});
  b.onclick=()=>openLocSettingsFast(b);});
/* 1.241 (Hilal's order, 2026-12-16): foggy-yellow box beside
   «مسح كل الخرائط المنزّلة» hides the downloaded-packs list (display
   only — packs themselves untouched); pressing it again shows «إظهار»
   and brings the list back. Label painted via L() (data-nolang keeps
   the static walker off it), repainted on language switch. */
let packsHidden=false;
function paintPackToggle(){
  const b=$('btnTogglePacks'),list=$('packsList');if(!b||!list)return;
  list.classList.toggle('hidden',packsHidden);
  b.textContent=packsHidden?L('إظهار','Show'):L('إخفاء','Hide');
}
function togglePacksHidden(){packsHidden=!packsHidden;paintPackToggle();return packsHidden}
$('btnTogglePacks').onclick=()=>{togglePacksHidden()};
/* 1.241 addition (Hilal, same sitting): same foggy-yellow hide/show
   box for the saved-places list — display only, data untouched.
   1.242 (Hilal): hiding keeps the last two saved places visible and
   hides only those before them; showing restores all.
   1.243 (Hilal): small transparent-white note beside the hide box:
   «يبقى آخر مكانين بدون إخفاء», painted via L() with the label. */
function paintPlacesToggle(){
  const b=$('btnTogglePlaces'),list=$('homePlaces');if(!b||!list)return;
  list.classList.remove('hidden');
  const rows=list.children;
  for(let i=0;i<rows.length;i++)rows[i].classList.toggle('hidden',placesHidden&&i<rows.length-2);
  b.textContent=placesHidden?L('إظهار','Show'):L('إخفاء','Hide');
  const note=$('placesHideNote');if(note)note.textContent=L('يبقى آخر مكانين بدون إخفاء','The last two places are never hidden');
}
function togglePlacesHidden(){placesHidden=!placesHidden;paintPlacesToggle();return placesHidden}
$('btnTogglePlaces').onclick=()=>{togglePlacesHidden()};
/* 1.316: «مسح الكل» is two-step armed like pack deletion, so one
   stray tap can never wipe every pack. */
let clearTilesArmed=false,clearTilesArmT=null;
$('btnClearTiles').onclick=()=>{
  const b=$('btnClearTiles');
  if(!clearTilesArmed){clearTilesArmed=true;b.textContent=L('متأكد؟ مسح كل الحزم والخرائط','Sure? Erase ALL packs and maps');clearTilesArmT=setTimeout(()=>{clearTilesArmed=false;b.textContent=L('مسح كل الخرائط المنزّلة','Erase all downloaded maps')},4000);return}
  clearTimeout(clearTilesArmT);clearTilesArmed=false;b.textContent=L('مسح كل الخرائط المنزّلة','Erase all downloaded maps');
  if(!confirm(L('مسح كل الخرائط المنزّلة وسجلات الحزم؟','Erase all downloaded maps and pack records?')))return;
  GN.clearTiles('ERASE_ALL_PACKS');clearPackResume();partialTiles=0;renderPacks();
  refreshMapStyle(true); /* 1.312: cached tiles must not outlive the erase */
};

/* ---------- language dialog wiring (1.138) ---------- */
$('btnLang').onclick=()=>{$('langDlg').classList.remove('hidden')};
$('langClose').onclick=()=>{$('langDlg').classList.add('hidden')};
$('langDlg').addEventListener('click',e=>{if(e.target===$('langDlg'))$('langDlg').classList.add('hidden')});
$('langOptAr').onclick=()=>{setLang('ar');$('langDlg').classList.add('hidden')};
$('langOptEn').onclick=()=>{setLang('en');$('langDlg').classList.add('hidden')};
restorePackResume(); // 1.245: stopped download survives Recents removal
setLang(uiLang);
