try{if(localStorage.getItem('vx-theme')==='light')document.documentElement.setAttribute('data-vx-theme','light');}catch(e){}
try{if(localStorage.getItem('vx-side')==='collapsed')document.documentElement.setAttribute('data-vx-side','collapsed');}catch(e){}
var I={
  ov:'<path d="M4 11l8-7 8 7v9H4z"/>',
  se:'<rect x="5" y="4" width="14" height="16" rx="3"/><path d="M9 9h6M9 13h6"/>',
  sc:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  tm:'<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  dv:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/>',
  nt:'<path d="M4 20l4-1 11-11-3-3L5 16z"/>',
  sg:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  hl:'<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v5H4zM17 14h3v5h-3z"/>',
  cam:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
  net:'<path d="M4 18h2M9 18h2v-4M14 18h2V9M19 18V5"/>',
  wifi:'<path d="M3 9a14 14 0 0 1 18 0M6 12.5a9 9 0 0 1 12 0M9 16a4 4 0 0 1 6 0"/><circle cx="12" cy="19" r="1"/>',
  dev:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>'
};

var NAV=[
  ['overview','Overview','ov'],
  ['sessions','My sessions','se',4],
  ['rates','Schedule & rates','sc'],
  'Personal toolkit',
  ['terminology','Terminology','tm'],
  ['device','Device check','dv'],
  ['notes','Private notes','nt'],
  'Preferences',
  ['settings','Settings','sg']
];

var $=function(x){return document.getElementById(x)};
function ic(k,c,t){return '<span class="pc"><i style="background:var(--'+c+')"><svg viewBox="0 0 24 24">'+I[k]+'</svg></i>'+t+'</span>'}

var currentPage='overview';
var vxPrevPage='overview';
var activeStreams=[]; var pageGeneration=0;
var signedInEmail='Signed-in interpreter';
var signedInRole='Signed in · interpreter';

function renderSidebar(){
  $('side').innerHTML=
    '<button type="button" class="side-close" aria-label="Close menu">Close</button><div class="lg">“ Vox<b>Relay</b></div>'+
    '<div class="org"><i>I</i><div><b>Independent Practice</b><span>Solo interpreter</span></div></div>'+
    NAV.map(function(n){
      if(typeof n==='string')return '<div class="gl">'+n+'</div>';
      var cnt=n[0]==='sessions'?SESSIONS.length:n[3];
      return '<button type="button" class="nv" data-r="'+n[0]+'"'+(n[0]===currentPage?' aria-current="page"':'')+'><svg viewBox="0 0 24 24">'+I[n[2]]+'</svg>'+n[1]+(cnt?'<span class="ct">'+cnt+'</span>':'')+'</button>';
    }).join('')+
    '<button type="button" class="nv" data-d="sup" style="margin-top:8px"><svg viewBox="0 0 24 24">'+I.hl+'</svg>Privacy &amp; help</button>'+
    '<button type="button" class="side-toggle" id="vx-side-toggle" aria-expanded="true" aria-label="Collapse sidebar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 6l-6 6 6 6M19 6l-6 6 6 6"/></svg><span class="nv-tx">Collapse</span></button>'+'<div class="me"><div class="av">I</div><div><b id="who-email"></b><span id="who-role"></span>'+(window.parent!==window?'<button id="signout-btn" type="button">Sign out</button>':'')+'</div></div>';
  $('who-email').textContent=signedInEmail; $('who-role').textContent=signedInRole;vxSideSync();
}

function vxSideCollapsed(){return document.documentElement.getAttribute('data-vx-side')==='collapsed'}
function vxSideSync(){var c=vxSideCollapsed(),b=$('vx-side-toggle');if(b){b.setAttribute('aria-expanded',c?'false':'true');b.setAttribute('aria-label',c?'Expand sidebar':'Collapse sidebar');var t=b.querySelector('.nv-tx');if(t)t.textContent=c?'Expand':'Collapse'}document.querySelectorAll('.nv').forEach(function(el){if(c)el.title=el.textContent.trim().replace(/\s*\d+$/,'');else el.removeAttribute('title')})}
function vxToggleSide(){if(vxSideCollapsed()){document.documentElement.removeAttribute('data-vx-side');try{localStorage.setItem('vx-side','open')}catch(e){}}else{document.documentElement.setAttribute('data-vx-side','collapsed');try{localStorage.setItem('vx-side','collapsed')}catch(e){}}vxSideSync()}
function closeSettings(){if(currentPage==='settings')navigateTo(vxPrevPage||'overview');var b=document.querySelector('[data-r="settings"]');if(b&&b.focus)b.focus()}
var vxddState=null;
function vxddClose(){if(!vxddState)return;var s=vxddState;vxddState=null;if(s.pop&&s.pop.parentNode)s.pop.parentNode.removeChild(s.pop);s.btn.setAttribute('aria-expanded','false');s.wrap.classList.remove('open');document.removeEventListener('click',vxddDocClick,true);document.removeEventListener('keydown',vxddKeys,true);document.removeEventListener('scroll',vxddScrollClose,true);window.removeEventListener('resize',vxddClose)}
function vxddDocClick(e){if(!vxddState)return;var s=vxddState;if(e.target===s.btn||s.btn.contains(e.target)||s.pop.contains(e.target))return;vxddClose()}
function vxddScrollClose(e){if(vxddState&&!vxddState.pop.contains(e.target))vxddClose()}
function vxddSetAct(i){var s=vxddState;if(!s)return;s.act=i;s.pop.querySelectorAll('.vxdd-opt').forEach(function(r,j){r.classList.toggle('act',j===i)});var row=s.pop.children[i];if(row){if(row.offsetTop<s.pop.scrollTop)s.pop.scrollTop=row.offsetTop;else if(row.offsetTop+row.offsetHeight>s.pop.scrollTop+s.pop.clientHeight)s.pop.scrollTop=row.offsetTop+row.offsetHeight-s.pop.clientHeight}}
function vxddEnabled(sel,i){var o=sel.options[i];return !!(o&&!o.disabled)}
function vxddStep(dir){var s=vxddState;if(!s)return;var n=s.sel.options.length,i=s.act;for(var k=0;k<n;k++){i=(i+dir+n)%n;if(vxddEnabled(s.sel,i)){vxddSetAct(i);return}}}
function vxddPick(){var s=vxddState;if(!s)return;var sel=s.sel,o=sel.options[s.act];if(!o||o.disabled)return;sel.value=o.value;sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}));var b=s.btn;vxddClose();if(b&&b.focus)b.focus()}
function vxddKeys(e){var s=vxddState;if(!s)return;if(e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();vxddStep(1)}else if(e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();vxddStep(-1)}else if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();vxddPick()}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();var b=s.btn;vxddClose();if(b&&b.focus)b.focus()}else if(e.key==='Tab'){vxddClose()}else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.stopPropagation();var buf=(s.typeBuf||'')+e.key.toLowerCase();s.typeBuf=buf;if(s.typeTimer)clearTimeout(s.typeTimer);s.typeTimer=setTimeout(function(){if(vxddState===s)s.typeBuf=''},600);var n=s.sel.options.length,hit=-1;for(var k=1;k<=n&&hit<0;k++){var i=(s.act+k)%n;var o=s.sel.options[i];if(o&&!o.disabled&&o.textContent.trim().toLowerCase().indexOf(buf)===0)hit=i}if(hit>-1)vxddSetAct(hit)}}
function vxddOpen(wrap,sel,btn){
  if(vxddState&&vxddState.sel===sel){vxddClose();return}
  vxddClose();
  var lab=btn.querySelector('.vxdd-lab'),cur=sel.options[sel.selectedIndex];if(lab)lab.textContent=cur?cur.textContent:'';
  var pop=document.createElement('div');pop.className='vxdd-pop';pop.setAttribute('role','listbox');var al=sel.getAttribute('aria-label')||sel.id;if(al)pop.setAttribute('aria-label',al);
  var check='<span class="vxdd-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5"/></svg></span>';
  if(!sel.options.length){var er=document.createElement('div');er.className='vxdd-opt dis';er.textContent='No options available';pop.appendChild(er)}
  for(var i=0;i<sel.options.length;i++){(function(i){var o=sel.options[i];var r=document.createElement('div');r.className='vxdd-opt'+(o.selected?' sel':'')+(o.disabled?' dis':'');r.setAttribute('role','option');r.setAttribute('aria-selected',o.selected?'true':'false');var sp=document.createElement('span');sp.className='vxdd-olab';sp.textContent=o.textContent;r.appendChild(sp);r.innerHTML+=check;r.addEventListener('click',function(){if(vxddState&&vxddState.sel===sel){vxddState.act=i;vxddPick()}});r.addEventListener('mousemove',function(){if(vxddState&&vxddState.sel===sel)vxddSetAct(i)});pop.appendChild(r)})(i)}
  document.body.appendChild(pop);
  var rect=btn.getBoundingClientRect(),wdt=Math.max(rect.width,180),left=Math.max(8,Math.min(rect.left,window.innerWidth-wdt-8));pop.style.left=left+'px';pop.style.width=wdt+'px';pop.style.top=(rect.bottom+6)+'px';var ph=pop.offsetHeight;if(rect.bottom+6+ph>window.innerHeight-8)pop.style.top=Math.max(8,rect.top-ph-6)+'px';
  wrap.classList.add('open');btn.setAttribute('aria-expanded','true');
  vxddState={wrap:wrap,sel:sel,btn:btn,pop:pop,act:sel.selectedIndex>=0?sel.selectedIndex:0,typeBuf:'',typeTimer:0};
  if(!vxddEnabled(sel,vxddState.act)){for(var j=0;j<sel.options.length;j++){if(vxddEnabled(sel,j)){vxddState.act=j;break}}}
  vxddSetAct(vxddState.act);
  document.addEventListener('click',vxddDocClick,true);document.addEventListener('keydown',vxddKeys,true);document.addEventListener('scroll',vxddScrollClose,true);window.addEventListener('resize',vxddClose);
}
function vxEnhanceSelects(scope){
  var root=scope||document;if(!root.querySelectorAll)return;
  root.querySelectorAll('select').forEach(function(sel){
    if(sel.dataset&&sel.dataset.vxdd)return;
    if(sel.parentNode&&sel.parentNode.classList&&sel.parentNode.classList.contains('vxdd-wrap'))return;
    var wrap=document.createElement('div');wrap.className='vxdd-wrap';sel.parentNode.insertBefore(wrap,sel);wrap.appendChild(sel);
    sel.classList.add('vxdd-native');if(sel.dataset)sel.dataset.vxdd='1';sel.setAttribute('tabindex','-1');sel.setAttribute('aria-hidden','true');
    var btn=document.createElement('button');btn.type='button';btn.className='vxdd-btn';btn.setAttribute('aria-haspopup','listbox');btn.setAttribute('aria-expanded','false');
    var lb=sel.id?document.querySelector('label[for="'+sel.id+'"]'):null;if(sel.getAttribute('aria-label'))btn.setAttribute('aria-label',sel.getAttribute('aria-label'));else if(lb)btn.setAttribute('aria-label',lb.textContent.trim());
    var lab=document.createElement('span');lab.className='vxdd-lab';
    var chev=document.createElement('span');chev.className='vxdd-chev';chev.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    btn.appendChild(lab);btn.appendChild(chev);
    if(sel.style&&sel.style.height){btn.style.height=sel.style.height;wrap.style.width='auto';btn.style.width='auto';btn.style.maxWidth='300px'}
    wrap.insertBefore(btn,sel);
    var sync=function(){var o=sel.options[sel.selectedIndex];lab.textContent=o?o.textContent:'';btn.disabled=!!sel.disabled};
    sel._vxddSync=sync;sync();
    sel.addEventListener('change',sync);
    var fm=sel.form;if(fm&&!fm.dataset.vxddReset){fm.dataset.vxddReset='1';fm.addEventListener('reset',function(){setTimeout(function(){fm.querySelectorAll('select[data-vxdd]').forEach(function(x){if(x._vxddSync)x._vxddSync()})},0)})}
    btn.addEventListener('click',function(e){if(e.detail===0)return;vxddOpen(wrap,sel,btn)});
    btn.addEventListener('keydown',function(e){if(vxddState&&vxddState.sel===sel)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Enter'||e.key===' '){e.preventDefault();vxddOpen(wrap,sel,btn)}});
  });
}


/* Independent Interpreter Data (Distinct from Organization Admin) */
var SESSIONS=[];
var sessionsLoading=true, sessionsError='';
var sesSel=0,sesFlt="",sessionFeedback="";

var D=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
var avail=[{on:1,s:"09:00",e:"17:00"},{on:1,s:"09:00",e:"17:00"},{on:1,s:"09:00",e:"17:00"},{on:0,s:"09:00",e:"17:00"},{on:1,s:"09:00",e:"17:00"},{on:0,s:"10:00",e:"14:00"},{on:0,s:"10:00",e:"14:00"}];
var prefs={rate:85,minNotice:"2 hours",buffer:"15 min",currency:"$"};

/* Device preferences — stored only on this device (never session notes). */
var VXSET_KEY='vx-settings';
function vxLoadSettings(){try{var v=localStorage.getItem(VXSET_KEY);var p=v?JSON.parse(v):{};if(!p||typeof p!=='object')return{};if(!p.activeB&&p.pairFrom)p.activeB=p.pairFrom;if(!p.passiveC&&p.pairTo)p.passiveC=p.pairTo;return p}catch(e){return{}}}
var VX_DEFAULT_SYMBOLS=['\u2192','\u2191','\u2193','=','\u2260','\u2713','?','!','Follow-up:','Clarified:','Spelling:'];
function vxTzLabel(tz){try{var f=function(d){var parts=new Intl.DateTimeFormat('en',{timeZone:tz,timeZoneName:'longOffset'}).formatToParts(d);for(var i=0;i<parts.length;i++)if(parts[i].type==='timeZoneName')return parts[i].value;return ''};var now=f(new Date());var jan=f(new Date(2026,0,15));var jul=f(new Date(2026,6,15));return now+(jan!==jul?' \u00b7 observes daylight saving':' \u00b7 no daylight saving')}catch(e){return ''}}
function vxSaveSettings(s){try{localStorage.setItem(VXSET_KEY,JSON.stringify(s))}catch(e){}}
var vxSettings=vxLoadSettings();
function vxApplySettings(){document.body.classList.toggle('vx-reduced-m',!!vxSettings.reduceMotion);document.body.classList.toggle('vx-compact',!!vxSettings.compact);document.body.classList.toggle('vx-pad-sm',vxSettings.padSize==='sm');document.body.classList.toggle('vx-pad-lg',vxSettings.padSize==='lg');document.body.classList.toggle('vx-pad-spacious',vxSettings.padLh==='spacious')}
vxApplySettings();

var LG=`Spanish|Español|C
Mandarin Chinese|普通话|C
Cantonese|廣東話|C
Arabic|العربية|C
Vietnamese|Tiếng Việt|C
Korean|한국어|C
Russian|Русский|C
Tagalog|Tagalog|C
Haitian Creole|Kreyòl ayisyen|C
French|Français|C
Portuguese|Português|C
Polish|Polski|C
German|Deutsch|C
Japanese|日本語|C
Italian|Italiano|C
Persian (Farsi)|فارسی|C
Punjabi|ਪੰਜਾਬੀ|C
Gujarati|ગુજરાતી|C
Urdu|اردو|C
Hindi|हिन्दी|C
Bengali|বাংলা|C
Turkish|Türkçe|C
Somali|Soomaali|C
Amharic|አማርኛ|C
Swahili|Kiswahili|C
Nepali|नेपाली|R
Sinhala|සිංහල|R
Tamil|தமிழ்|R
Telugu|తెలుగు|R
Malayalam|മലയാളം|R
Kannada|ಕನ್ನಡ|R
Marathi|मराठी|R
Pashto|پښتو|R
Dari|دری|R
Sindhi|سنڌي|R
Burmese|မြန်မာ|R
Khmer|ខ្មែរ|R
Lao|ລາວ|R
Thai|ไทย|R
Indonesian|Bahasa Indonesia|R
Malay|Bahasa Melayu|R
Hebrew|עברית|R
Greek|Ελληνικά|R
Ukrainian|Українська|R
Romanian|Română|R
Hmong|Hmoob|R
Tigrinya|ትግርኛ|R
Oromo|Afaan Oromoo|R
Hausa|Hausa|R
Yoruba|Yorùbá|R
Igbo|Igbo|R
Armenian|Հայերեն|R
Georgian|ქართული|R
Albanian|Shqip|R
Serbian|Српски|R
Croatian|Hrvatski|R
Bosnian|Bosanski|R
Bulgarian|Български|R
Czech|Čeština|R
Hungarian|Magyar|R
Dutch|Nederlands|R
Kurdish (Kurmanji)|Kurmancî|R
Kurdish (Sorani)|سۆرانی|R
Uyghur|ئۇيغۇرچە|R
Tibetan|བོད་སྐད་|R
Kinyarwanda|Ikinyarwanda|R
Kirundi|Ikirundi|R
Lingala|Lingála|R
Wolof|Wolof|R
Rohingya|𐴌𐴗𐴥𐴝𐴙𐴚𐴒𐴙𐴝 · Ruáingga|X
Chittagonian|চাটগাঁইয়া|X
Sylheti|ꠍꠤꠟꠐꠤ|X
Hazaragi|هزارگی|X
Balochi|بلوچی|X
Brahui|براہوئی|X
Dzongkha|རྫོང་ཁ་|X
Karen (S'gaw)||X
Karenni (Kayah)||X
Chin (Hakha)|Hakha Lai|X
Kachin (Jingpho)|Jingpho|X
Mon|ဘာသာမန်|X
Shan|တႆး|X
Mien|Iu Mien|X
Mam|Qyol Mam|X
K'iche'|K'iche'|X
Q'anjob'al|Q'anjob'al|X
Mixtec||X
Zapotec||X
Navajo|Diné bizaad|X
Yup'ik|Yugtun|X
Chuukese|Chuuk|X
Marshallese|Kajin M̧ajeļ|X
Samoan|Gagana Sāmoa|X
Tongan|Lea faka-Tonga|X
Hawaiian|ʻŌlelo Hawaiʻi|X
Chamorro|Chamoru|X
Tok Pisin|Tok Pisin|X
Dinka|Thuɔŋjäŋ|X
Nuer|Naath|X
Afar|Qafár af|X
Fulani|Pulaar|X
Krio|Krio|X
Twi|Twi|X`.split("\n").map(function(x){return x.split("|")});
var curLang="Urdu",og={C:1,R:0,X:0},GN={C:"Common",R:"Regional",X:"Rare and low-resource"};
var TERMS={
  Urdu:[["Arrhythmia","بے قاعدہ دھڑکن"],["Blood thinner","خون پتلا کرنے والی دوا"],["Follow-up","دوبارہ معائنہ"]],
  Bengali:[["Arrhythmia","অনিয়মিত হৃদস্পন্দন"],["Blood thinner","রক্ত পাতলা করার ওষুধ"],["Follow-up","ফলো-আপ"]],
  Hindi:[["Arrhythmia","अनियमित धड़कन"],["Blood thinner","खून पतला करने की दवा"],["Follow-up","दोबारा जाँच"]]
};

var activeNoteSession=null,noteLive=false;
var RN=["Provider","Patient","Family or other","Interpreter"],curSpk=0,sec=0;
var turns=[];

function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function sessionTime(a){var d=new Date(a.start_at);return Number.isNaN(d.getTime())?'Time unavailable':d.toLocaleString()}
function sessionStatus(a){return String(a.status||'unknown').replace(/_/g,' ')}
function sesRow(a){
  return '<div class="rw"><div class="tm"><small>Start</small><b>'+esc(sessionTime(a))+'</b></div><div class="ti"><b>'+esc(a.ref)+'</b><small>'+esc(a.language_pair)+' · '+esc(a.duration_minutes)+' min · '+esc(a.modality)+'</small></div><span class="ch pl">'+esc(sessionStatus(a))+'</span></div>';
}
function vxFriendlyErr(err,fallback){var m=err&&err.message?String(err.message):'';if(!m||/unexpected token|not valid json|syntaxerror|failed to fetch|networkerror|load failed/i.test(m))return fallback;return m}
async function loadSessions(){
  var generation=pageGeneration; sessionsLoading=true;sessionsError='';
  try{
    var response=await fetch('/api/assignments',{credentials:'same-origin'});
    if(!response.ok)throw new Error('Could not load your sessions. Please retry.');
    var json=await response.json();if(!Array.isArray(json.data))throw new Error('Invalid sessions response.');
    if(generation!==pageGeneration)return;
    SESSIONS=json.data;sessionsLoading=false;renderSidebar();
  }catch(err){if(generation!==pageGeneration)return;sessionsLoading=false;sessionsError=vxFriendlyErr(err,'Could not load your sessions. Please retry.');SESSIONS=[];renderSidebar()}
  if(currentPage==='overview')renderOverviewSessions();
  if(currentPage==='sessions')initSessions(true);
}
function renderOverviewSessions(){
  if(!$('overview-sessions'))return;
  $('overview-sessions').innerHTML=sessionsLoading?'<p class="sb">Loading sessions…</p>':sessionsError?'<p class="sb" role="alert">'+esc(sessionsError)+' <button type="button" class="bt ol sm" id="retry-sessions">Retry</button></p>':SESSIONS.length?SESSIONS.slice(0,3).map(sesRow).join(''):'<p class="sb">No assignments scheduled yet.</p>';
  if($('retry-sessions'))$('retry-sessions').onclick=loadSessions;
  if($('overview-count'))$('overview-count').textContent=sessionsLoading?'—':sessionsError?'Unavailable':String(SESSIONS.length);
}

var P={
  overview:function(){
    return '<header class="ph"><h1 class="pt">Welcome back, <em>'+esc(vxSettings.name||'interpreter')+'.</em></h1>'+
      '<p class="lead">Your practice has '+ic('se','sky','<b id="overview-count">—</b> assignments')+'. Review your schedule and prepare for upcoming work.</p></header>'+
      '<div class="gd">'+
        '<section class="cd c7"><div class="ch2"><div><h2>Upcoming sessions</h2><p class="sb">Direct client bookings and clinic invitations.</p></div><button type="button" class="bt ol sm" data-go="sessions">View all</button></div>'+
          '<div id="overview-sessions" aria-live="polite"></div>'+
        '</section>'+
        '<section class="cd c5 t-bu"><div class="ch2"><div><h2>Weekly practice</h2><p class="sb">Rates and weekly availability are still a preview and are not saved.</p></div></div>'+
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="bt sm" data-d="log">Create assignment</button><button type="button" class="bt ol sm" data-go="rates">View schedule preview</button></div>'+
        '</section>'+
        '<section class="cd c7"><div class="ch2"><div><h2>Personal prep toolkit</h2><p class="sb">Explore preparation tools below.</p></div></div>'+
          '<div class="ni"><div><b>Private terminology</b><small>Open your saved terminology.</small></div><button type="button" class="bt ol sm" data-go="terminology">Open terms</button></div>'+
          '<div class="ni"><div><b>Hardware &amp; acoustics</b><small>Check your microphone, headphones, camera, and device.</small></div><button type="button" class="bt ol sm" data-go="device">Run check</button></div>'+
          '<div class="ni"><div><b>Session shorthand pad</b><small>Try language and speaker notes with sample text.</small></div><button type="button" class="bt ol sm" data-go="notes">Open notes</button></div>'+
        '</section>'+
        '<section class="cd c5 t-lav"><div class="ch2"><div><h2>Privacy boundary</h2><p class="sb">Design concept; security integration comes later.</p></div><span class="ch pl">Preview</span></div>'+
          '<div class="ni"><span>Audio &amp; video checks</span><span class="ch pl">Browser permissions</span></div>'+
          '<div class="ni"><span>Custom glossaries</span><span class="ch pl">Account records</span></div>'+
          '<div class="ni"><span>Assignments</span><span class="ch pl">Account records</span></div>'+
        '</section>'+
      '</div>';
  },
  sessions:function(){
    return '<header class="ph"><h1 class="pt">My <em>sessions.</em></h1><p class="ps" style="margin:0">Review your saved assignments and offers.</p></header>'+
      '<div class="fl" id="fl"><button type="button" aria-pressed="true" data-f="">All</button><button type="button" aria-pressed="false" data-f="scheduled">Scheduled</button><button type="button" aria-pressed="false" data-f="offered">Offered</button><button type="button" aria-pressed="false" data-f="completed">Completed</button><button type="button" class="bt ol sm" id="ics-btn" style="margin-left:auto">Import .ics</button><input type="file" id="ics-file" accept=".ics,text/calendar" hidden></div>'+
      '<p id="ics-status" class="sb" role="status" style="margin:-10px 0 16px"></p>'+
      '<div class="gd"><div class="c5" id="alist"></div><div class="cd c7 det" id="adet"></div></div>';
  },
  rates:function(){
    return '<header class="ph"><h1 class="pt">Schedule &amp; <em>rates.</em></h1><p class="ps" style="margin:0">Control your working hours, hourly rate, and blocked dates as an independent interpreter.</p></header>'+
      '<div class="gd">'+
        '<div class="cd c7"><h2 style="margin-bottom:16px">Weekly open hours</h2><div id="avl"></div><div style="display:flex;gap:12px;align-items:center;margin-top:20px"><button type="button" class="bt" id="sv">Save schedule</button><span id="svm" role="status" style="font-size:14px;color:var(--mut)"></span></div></div>'+
        '<div class="cd c5 t-bu"><h2 style="margin-bottom:6px">Independent terms</h2><p class="sb" style="margin-bottom:18px">Your personal booking defaults.</p>'+
          '<div class="f"><label for="pr-rate">Standard hourly rate (USD)</label><input id="pr-rate" type="number" min="20" value="'+prefs.rate+'"></div>'+
          '<div class="f"><label for="pr-notice">Minimum notice</label><select id="pr-notice"><option'+(prefs.minNotice==='1 hour'?' selected':'')+'>1 hour</option><option'+(prefs.minNotice==='2 hours'?' selected':'')+'>2 hours</option><option'+(prefs.minNotice==='24 hours'?' selected':'')+'>24 hours</option></select></div>'+
          '<div class="f"><label for="pr-buf">Break between sessions</label><select id="pr-buf"><option'+(prefs.buffer==='10 min'?' selected':'')+'>10 min</option><option'+(prefs.buffer==='15 min'?' selected':'')+'>15 min</option><option'+(prefs.buffer==='30 min'?' selected':'')+'>30 min</option></select></div>'+
          '<button type="button" class="bt" id="sv-prefs">Update preferences</button><span id="pvm" style="margin-left:10px;font-size:13px;color:var(--mut)"></span>'+
        '</div>'+
        '<div class="cd c12"><div class="ch2"><div><h2>Saved date exceptions &amp; custom hours</h2><p class="sb">Block specific dates or set custom availability saved directly to your account.</p></div></div>'+
          '<form id="avail-form" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin:14px 0 8px">'+
            '<div style="display:grid;gap:4px"><label for="av-date" style="font-size:12px;font-weight:500">Date</label><input class="inp" id="av-date" type="date" required></div>'+
            '<div style="display:grid;gap:4px"><label for="av-kind" style="font-size:12px;font-weight:500">Status</label><select class="sel" id="av-kind"><option value="unavailable">Unavailable</option><option value="custom">Custom hours</option></select></div>'+
            '<div style="display:grid;gap:4px;flex:1;min-width:160px"><label for="av-win" style="font-size:12px;font-weight:500">Window (optional)</label><input class="inp" id="av-win" maxlength="80" placeholder="e.g. 13:00–17:00 or Morning only"></div>'+
            '<button type="submit" class="bt sm">Save date</button>'+
          '</form>'+
          '<p id="av-status" class="sb" role="status"></p>'+
          '<div id="av-list" style="margin-top:8px"></div>'+
        '</div>'+
      '</div>';
  },
  terminology:function(){
    return '<header class="ph"><h1 class="pt">Your <em>terminology.</em></h1><p class="ps" style="margin:0">Manage your personal glossary across '+LG.length+' languages. Avoid entering sensitive information.</p></header>'+
      '<div class="gd">'+
        '<div class="cd c5"><div class="ch2"><div><h2>Languages</h2><p class="sb" id="cnt"></p></div><span class="ch pl" id="sel"></span></div>'+
          '<input class="inp" id="lq" style="width:100%;margin-top:8px" placeholder="Search '+LG.length+' languages" aria-label="Search languages">'+
          '<div class="ll" id="ll"></div></div>'+
        '<div class="cd c7"><div class="ch2"><div><h2 id="lh"></h2><p class="sb">Terms are saved to your signed-in account.</p></div></div>'+
          '<input class="inp" id="tq" style="width:100%;margin:12px 0" placeholder="Search your terms" aria-label="Search your terms">'+
          '<p id="term-status" class="sb" role="status"></p><div id="tl"></div>'+
          '<form id="af" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;padding-top:16px;border-top:1px solid var(--hair)">'+
            '<input class="inp" id="te" style="flex:1;min-width:140px" placeholder="English term" aria-label="English term">'+
            '<input class="inp" id="tt" style="flex:1;min-width:140px" placeholder="Translation" aria-label="Translation">'+
            '<button class="bt" type="submit">Add term</button></form></div>'+
      '</div>';
  },
  device:function(){
    return '<header class="ph"><h1 class="pt">Device <em>check.</em></h1><p class="ps" style="margin:0">Try device checks in this browser. Permissions may be requested.</p></header>'+
      '<div class="cd" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">'+
        '<div><h2 id="sh">Not checked yet</h2><p class="sb" id="ss">Run all six checks or test individual hardware below.</p></div>'+
        '<button type="button" class="bt clay" id="all">Run all checks</button></div>'+
      '<div class="dgrid">'+
        '<div class="cd dv"><div class="dh"><svg viewBox="0 0 24 24">'+I.dv+'</svg><b>Microphone</b><span class="ch pl" id="s-mic" style="margin-left:auto">Pending</span></div><div class="wave" id="wave" aria-hidden="true"></div><p class="sb" id="r-mic">Speak and watch the bars move.</p><button type="button" class="bt ol sm" id="b-mic" style="align-self:flex-start;margin-top:auto">Test microphone</button></div>'+
        '<div class="cd dv"><div class="dh"><svg viewBox="0 0 24 24">'+I.hl+'</svg><b>Headphones</b><span class="ch pl" id="s-hp" style="margin-left:auto">Pending</span></div><p class="sb" id="r-hp">Plays a short tone in your left ear, then your right.</p><div id="hpq" hidden style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="bt sm" id="hy">Heard both</button><button type="button" class="bt ol sm" id="hn">Did not</button></div><button type="button" class="bt ol sm" id="b-hp" style="align-self:flex-start;margin-top:auto">Play test sound</button></div>'+
        '<div class="cd dv"><div class="dh"><svg viewBox="0 0 24 24">'+I.cam+'</svg><b>Camera</b><span class="ch pl" id="s-cam" style="margin-left:auto">Pending</span></div><video class="cam" id="cam" muted playsinline hidden></video><p class="sb" id="r-cam">Check your framing and front lighting.</p><button type="button" class="bt ol sm" id="b-cam" style="align-self:flex-start;margin-top:auto">Start camera</button></div>'+
        '<div class="cd dv"><div class="dh"><svg viewBox="0 0 24 24">'+I.net+'</svg><b>Connection</b><span class="ch pl" id="s-net" style="margin-left:auto">Pending</span></div><dl class="mini"><dt>Status</dt><dd id="n-s">–</dd><dt>Delay</dt><dd id="n-d">–</dd><dt>Speed</dt><dd id="n-r">–</dd></dl><button type="button" class="bt ol sm" id="b-net" style="align-self:flex-start;margin-top:auto">Test connection</button></div>'+
        '<div class="cd dv"><div class="dh"><svg viewBox="0 0 24 24">'+I.wifi+'</svg><b>Wi-Fi or wired</b><span class="ch pl" id="s-wifi" style="margin-left:auto">Pending</span></div><dl class="mini"><dt>Type</dt><dd id="w-t">–</dd></dl><p class="sb" id="w-tip">A wired connection is steadiest. On Wi-Fi, sit near your router.</p></div>'+
        '<div class="cd dv"><div class="dh"><svg viewBox="0 0 24 24">'+I.dev+'</svg><b>This device</b><span class="ch pl" id="s-dev" style="margin-left:auto">Pending</span></div><dl class="mini"><dt>Browser</dt><dd id="d-b">–</dd><dt>Video calls</dt><dd id="d-v">–</dd><dt>Battery</dt><dd id="d-p">–</dd><dt>Screen</dt><dd id="d-s">–</dd></dl><button type="button" class="bt ol sm" id="b-dev" style="align-self:flex-start;margin-top:auto">Check device</button></div>'+
      '</div>'+
      '<div class="cd" style="margin-top:24px"><h2>Before you join</h2><p class="sb" style="margin-bottom:12px">Quick room checklist.</p><div class="chk"><label><input type="checkbox">Quiet room with the door closed</label><label><input type="checkbox">Notifications and other calls silenced</label><label><input type="checkbox">Camera at eye level, light in front of you</label><label><input type="checkbox">Briefing and terminology reviewed</label></div></div>';
  },
  notes:function(){
    var sBadge=activeNoteSession?'<span class="ch ok">'+esc(activeNoteSession.ref)+' · '+esc(activeNoteSession.language_pair)+'</span>':'';
    return '<header class="ph"><h1 class="pt">Private <em>notes.</em></h1><p class="ps" style="margin:0">Real-time interpreter note taker powered by Groq Whisper &amp; Gemini. Audio is processed ephemerally for speech detection only and never stored; zero fake samples.</p></header>'+
      '<div class="gd">'+
        '<div class="c8" style="display:grid;gap:20px;align-content:start">'+
          '<div class="cd">'+
            '<div class="live-bar">'+
              '<div class="live-pill">'+
                '<button type="button" class="'+(noteLive?'bt sm clay':'bt sm')+'" id="live-toggle" aria-pressed="'+(noteLive?'true':'false')+'"><span class="live-dot" aria-hidden="true"></span><span>'+(noteLive?'Live note taker · On':'Turn on Note Taker')+'</span></button>'+
                '<button type="button" class="bt ol sm" id="tab-audio-btn" hidden>+ Call tab audio (headphones)</button>'+
                '<span class="vad-meter" id="vad-meter" aria-live="polite"><span class="vad-bars" id="vad-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span id="detector-status">Detector idle · Press Turn on Note Taker</span></span>'+
                sBadge+
              '</div>'+
              '<div class="tm-ctl">'+
                '<span id="tm" style="font-family:var(--mono);font-size:14px;color:var(--mut)">00:00</span>'+
                '<select class="sel" id="dl" aria-label="Dictation language" style="height:34px"><option value="en-US">English</option><option value="ur-PK">Urdu</option><option value="bn-BD">Bengali</option><option value="hi-IN">Hindi</option><option value="ar-SA">Arabic</option><option value="es-US">Spanish</option></select>'+
              '</div>'+
            '</div>'+
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">'+
              '<div id="who" style="display:flex;gap:6px;flex-wrap:wrap"></div>'+
              '<button type="button" class="bt ol sm" id="turns-toggle">Turn log (0)</button>'+
            '</div>'+
            '<div id="turns-wrap">'+
              '<form id="tf" style="display:flex;gap:8px;margin-bottom:10px"><input class="inp" id="ti" autocomplete="off" style="flex:1;height:38px" placeholder="Quick speaker line (e.g. dr: echo Wed 3:30pm · Alt+1–4)" aria-label="Type what was said"><button class="bt sm" type="submit">Add</button></form>'+
              '<div class="convo" id="convo" style="margin:0 0 12px"></div>'+
              '<div id="smp" hidden style="display:flex;align-items:center;gap:10px;margin-bottom:14px"><span class="ch pl">Detected conversation</span><button class="bt ol sm" id="smc" type="button">Clear turns</button></div>'+
            '</div>'+
            '<div class="chips" id="sym" style="margin-bottom:10px"></div>'+
            '<textarea class="pad" id="pad" placeholder="Turn on Note Taker to listen via mic/headphones, or jot shorthand directly… (Ctrl+Enter to Flow clean)"></textarea>'+
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+
              '<button type="button" class="bt sm clay" data-ai="tidy">Flow clean</button>'+
              '<button type="button" class="bt sm" data-ai="details">Capture details</button>'+
              '<button type="button" class="bt ol sm" data-ai="summary">Summarize</button>'+
              '<button type="button" class="bt ol sm" data-ai="actions">Action items</button>'+
              '<button type="button" class="bt ol sm" data-ai="label">Label speakers</button>'+
              '<button type="button" class="bt ol sm" data-ai="debrief">Debrief prompts</button>'+
              '<button type="button" class="bt ol sm" id="cp">Copy all</button>'+
              '<button type="button" class="bt ol sm" id="cl">Clear</button>'+
            '</div>'+
            '<div class="pad-foot">'+
              '<span>Audio processed ephemerally by Groq Whisper &amp; Gemini (zero audio saved); never enter patient identifiers.</span>'+
              '<span class="mic-quiet" id="vad-model-tag">STT: whisper-large-v3-turbo · Flow: gemini</span>'+
            '</div>'+
          '</div>'+
          '<div class="cd" id="out" hidden><h2 id="oh"></h2><div id="ob" class="flow-out"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="bt sm" id="oa">Add to notes</button><button type="button" class="bt ol sm" id="oc">Copy result</button></div></div>'+
        '</div>'+
        '<div class="c4" style="display:grid;gap:20px;align-content:start">'+
          '<div class="cd t-bu">'+
            '<h2>Live detail radar</h2>'+
            '<p class="sb" style="margin-bottom:14px">Auto-captured as you type — never miss dates, numbers, or spellings.</p>'+
            '<div class="radar-sec" id="radar-sec-nums"><p class="radar-lbl">Numbers, times &amp; dates</p><div class="chips" id="radar-nums"><span class="sb">Dates, times, and numbers appear here.</span></div></div>'+
            '<div class="radar-sec" id="radar-sec-gloss"><p class="radar-lbl">Glossary terms spotted</p><div class="chips" id="sp"></div></div>'+
            '<div class="radar-sec"><p class="radar-lbl">Speakers &amp; languages</p><div id="parts"></div><div class="chips" id="lh2" style="margin-top:8px"></div></div>'+
          '</div>'+
          '<div class="cd"><h2>Quick dictionary</h2><p class="sb" style="margin-bottom:10px">Tap to insert into your pad.</p><div class="chips" id="tc"></div></div>'+
        '</div>'+
      '</div>';
  },
  settings:function(){
    var st=vxSettings;
    var langOpts=function(sel,allowNone){return (allowNone?'<option value="">None</option>':'')+LG.map(function(l){return '<option value="'+esc(l[0])+'"'+(l[0]===sel?' selected':'')+'>'+esc(l[0])+'</option>'}).join('')};
    var specs=['Medical','Cardiology','Oncology','Pediatrics','Mental health','Legal','Court','Intake','Conference','Community'];
    var specChips=specs.map(function(sp){var on=(st.specialties||[]).indexOf(sp)>-1;return '<button type="button" class="st-chip" data-spec="'+esc(sp)+'" aria-pressed="'+on+'">'+esc(sp)+'</button>'}).join('');
    var certNames=['CCHI','NBCMI','Court Certified','State Licensed','ATA','Other'];
    var certRows=(st.certs&&st.certs.length?st.certs:[{name:'CCHI',license:'',expiry:''}]).map(function(c,i){
      var opts=certNames.map(function(n){return '<option value="'+n+'"'+(n===c.name?' selected':'')+'>'+n+'</option>'}).join('');
      return '<div class="cert-row" data-cert="'+i+'"><div><label for="cert-name-'+i+'">Certification</label><select id="cert-name-'+i+'" class="sel" data-cert-field="name">'+opts+'</select></div><div><label for="cert-lic-'+i+'">License number</label><input id="cert-lic-'+i+'" class="inp" data-cert-field="license" maxlength="40" autocomplete="off" placeholder="e.g. CCHI-2481" value="'+esc(c.license||'')+'"></div><div><label for="cert-exp-'+i+'">Renewal expiry</label><input id="cert-exp-'+i+'" class="inp" data-cert-field="expiry" type="date" value="'+esc(c.expiry||'')+'"></div><div><button type="button" class="bt ol sm cert-rm" data-cert-rm="'+i+'" aria-label="Remove certification '+(i+1)+'">Remove</button></div></div>';
    }).join('');
    var zones=[];try{zones=Intl.supportedValuesOf('timeZone')}catch(e){}
    if(!zones||!zones.length)zones=['UTC','America/New_York','America/Chicago','America/Denver','America/Los_Angeles','Europe/London','Europe/Berlin','Africa/Cairo','Asia/Dubai','Asia/Karachi','Asia/Dhaka','Asia/Kolkata','Asia/Singapore','Australia/Sydney'];
    var curTz=st.tz||(function(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch(e){return 'UTC'}})();
    var tzOpts=zones.map(function(z){return '<option value="'+esc(z)+'"'+(z===curTz?' selected':'')+'>'+esc(z.replace(/_/g,' '))+'</option>'}).join('');
    var tg=function(id,label,desc,on){return '<div class="set-row"><div><b>'+label+'</b><small>'+desc+'</small></div><div class="set-ctl"><label class="tg"><input type="checkbox" id="'+id+'" aria-label="'+label+'"'+(on?' checked':'')+'><span></span></label></div></div>'};
    return '<div class="st-root vx-set-ov" id="vx-set-ov"><div class="vx-set" role="dialog" aria-modal="true" aria-labelledby="vx-set-title">'+
    '<div class="vx-set-rail"><div class="vx-set-head"><div><h1 class="vx-set-title" id="vx-set-title">Workspace <em>settings.</em></h1><p>Preferences for this practice, stored only on this device.</p></div><button type="button" class="vx-set-x" id="vx-set-close" aria-label="Close settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>'+
    '<div class="vx-set-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="vx-set-q" type="search" placeholder="Search settings" aria-label="Search settings sections" autocomplete="off"></div>'+
    '<div class="st-tabs" role="tablist" aria-orientation="vertical" aria-label="Settings sections">'+
      '<button type="button" class="st-tab" role="tab" id="tab-profile" data-tab="profile" aria-selected="true" aria-controls="panel-profile"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-5.5 7-5.5s7 1.9 7 5.5"/></svg>Profile &amp; credentials</button>'+
      '<button type="button" class="st-tab" role="tab" id="tab-audio" data-tab="audio" aria-selected="false" aria-controls="panel-audio" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>Audio &amp; note taker</button>'+
      '<button type="button" class="st-tab" role="tab" id="tab-practice" data-tab="practice" aria-selected="false" aria-controls="panel-practice" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg>Practice defaults</button>'+
      '<button type="button" class="st-tab" role="tab" id="tab-privacy" data-tab="privacy" aria-selected="false" aria-controls="panel-privacy" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/></svg>Privacy &amp; data</button>'+
      '<button type="button" class="st-tab" role="tab" id="tab-ergo" data-tab="ergonomics" aria-selected="false" aria-controls="panel-ergonomics" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15z"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg>Notifications &amp; ergonomics</button>'+
    '</div><p class="vx-set-foot">Changes save automatically on this device.</p></div>'+
    '<div class="vx-set-main">'+
    '<section class="st-panel" id="panel-profile" role="tabpanel" aria-labelledby="tab-profile"><div class="gd">'+
      '<section class="cd c7"><div class="ch2"><div><h2>Profile</h2><p class="sb">Shown on confirmations for direct client bookings.</p></div></div>'+
        '<div class="f"><label for="set-name">Display name</label><input id="set-name" maxlength="40" autocomplete="off" placeholder="interpreter" value="'+esc(st.name||'')+'"></div>'+
        '<div class="f"><label for="set-bio">Bio / headline</label><textarea id="set-bio" maxlength="200" placeholder="One line direct clients see when you confirm a booking.">'+esc(st.bio||'')+'</textarea></div>'+
        '<div class="dgrid" style="margin-top:0">'+
          '<div class="f"><label for="set-native">Native language (A)</label><select id="set-native">'+langOpts(st.nativeA||'')+'</select></div>'+
          '<div class="f"><label for="set-active">Active language (B)</label><select id="set-active">'+langOpts(st.activeB||'')+'</select></div>'+
          '<div class="f"><label for="set-passive">Passive language (C)</label><select id="set-passive">'+langOpts(st.passiveC||'',true)+'</select></div>'+
        '</div>'+
        '<div class="f"><label for="set-dialect">Dialect tag (optional)</label><input id="set-dialect" maxlength="40" autocomplete="off" placeholder="e.g. Levantine, Castilian, Mexican" value="'+esc(st.dialect||'')+'"></div>'+
        '<p class="set-note">Saved on this device only. New assignments start with your Active B + Passive C pair.</p>'+
      '</section>'+
      '<section class="cd c5"><div class="ch2"><div><h2>Specialties</h2><p class="sb">Tap to mark the settings you accept.</p></div></div>'+
        '<div style="display:flex;gap:8px;flex-wrap:wrap">'+specChips+'</div>'+
      '</section>'+
      '<section class="cd c12"><div class="ch2"><div><h2>Certifications</h2><p class="sb">Keep your credentials current for direct clients and agencies.</p></div></div>'+
        '<div id="set-certs">'+certRows+'</div>'+
        '<button type="button" class="bt ol sm" id="set-cert-add" style="margin-top:14px">Add certification</button>'+
      '</section>'+
    '</div></section>'+
    '<section class="st-panel" id="panel-audio" role="tabpanel" aria-labelledby="tab-audio" hidden><div class="gd">'+
      '<section class="cd c7"><div class="ch2"><div><h2>Devices</h2><p class="sb">Defaults for the Note Taker. Named devices appear after permission is granted once.</p></div></div>'+
        '<div class="f"><label for="set-mic">Microphone</label><select id="set-mic"></select></div>'+
        '<div class="f"><label for="set-out">Headphones / output</label><select id="set-out"></select></div>'+
        '<div class="f"><label for="set-cam">Camera</label><select id="set-cam"></select></div>'+
        '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><button type="button" class="bt ol sm" id="set-dev-refresh">Refresh device list</button><span class="set-save" id="set-device-note" role="status"></span></div>'+
        '<div class="f" style="margin-top:18px"><label for="set-stt">Default dictation language</label><select id="set-stt">'+
          '<option value="auto"'+(!st.stt||st.stt==='auto'?' selected':'')+'>Auto-detect</option>'+
          '<option value="en-US"'+(st.stt==='en-US'?' selected':'')+'>English</option>'+
          '<option value="ur-PK"'+(st.stt==='ur-PK'?' selected':'')+'>Urdu</option>'+
          '<option value="bn-BD"'+(st.stt==='bn-BD'?' selected':'')+'>Bengali</option>'+
          '<option value="hi-IN"'+(st.stt==='hi-IN'?' selected':'')+'>Hindi</option>'+
          '<option value="ar-SA"'+(st.stt==='ar-SA'?' selected':'')+'>Arabic</option>'+
          '<option value="es-US"'+(st.stt==='es-US'?' selected':'')+'>Spanish</option>'+
        '</select></div>'+
      '</section>'+
      '<section class="cd c5"><div class="ch2"><div><h2>Live Detail Radar</h2><p class="sb">What the radar surfaces while you type.</p></div></div>'+
        tg('set-radar-nums','Numbers &amp; dosages','Doses, measurements and vital-style numbers.',st.radarNums!==false)+
        tg('set-radar-dates','Dates &amp; times','Days, clock times and durations.',st.radarDates!==false)+
        tg('set-radar-gloss','Glossary matches','Terms from your glossary spotted in the text.',st.radarGloss!==false)+
        '<div class="ch2" style="margin-top:22px"><div><h2>Shorthand symbols</h2><p class="sb">Quick-insert presets on the pad.</p></div></div>'+
        '<div class="st-syms" id="set-syms"></div>'+
        '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><input class="inp" id="set-sym-input" maxlength="24" placeholder="New symbol, e.g. Rx:" aria-label="New shorthand symbol" style="flex:1;min-width:140px"><button type="button" class="bt ol sm" id="set-sym-add">Add symbol</button></div>'+
      '</section>'+
    '</div></section>'+
    '<section class="st-panel" id="panel-practice" role="tabpanel" aria-labelledby="tab-practice" hidden><div class="gd">'+
      '<section class="cd c7"><div class="ch2"><div><h2>Practice defaults</h2><p class="sb">Applied to new bookings. Weekly hours and rates stay in Schedule &amp; rates.</p></div></div>'+
        '<div class="f"><label for="set-tz">Practice timezone</label><select id="set-tz">'+tzOpts+'</select></div>'+
        '<p class="set-note" id="set-tz-note" role="status">'+esc(vxTzLabel(curTz))+'</p>'+
        '<div class="dgrid" style="margin-top:16px">'+
          '<div class="f"><label for="set-buffer">Vocal-recovery buffer</label><select id="set-buffer">'+
            '<option value="0"'+(st.buffer==='0'?' selected':'')+'>None (0 min)</option>'+
            '<option value="10"'+(st.buffer==='10'?' selected':'')+'>10 minutes</option>'+
            '<option value="15"'+(!st.buffer||st.buffer==='15'?' selected':'')+'>15 minutes</option>'+
            '<option value="30"'+(st.buffer==='30'?' selected':'')+'>30 minutes</option>'+
          '</select></div>'+
          '<div class="f"><label for="set-block">Minimum billable block</label><select id="set-block">'+
            '<option value="30"'+(!st.block||st.block==='30'?' selected':'')+'>30 minutes</option>'+
            '<option value="45"'+(st.block==='45'?' selected':'')+'>45 minutes</option>'+
            '<option value="60"'+(st.block==='60'?' selected':'')+'>60 minutes</option>'+
          '</select></div>'+
          '<div class="f"><label for="set-cancel">Cancellation notice</label><select id="set-cancel">'+
            '<option value="24h"'+(!st.cancel||st.cancel==='24h'?' selected':'')+'>24 hours</option>'+
            '<option value="48h"'+(st.cancel==='48h'?' selected':'')+'>48 hours</option>'+
          '</select></div>'+
        '</div>'+
        '<div class="f"><label for="set-currency">Default currency</label><select id="set-currency">'+
          ['USD|US dollar','EUR|Euro','GBP|Pound sterling','AED|UAE dirham','SAR|Saudi riyal','BDT|Bangladeshi taka','INR|Indian rupee','PKR|Pakistani rupee'].map(function(c){var p=c.split('|');return '<option value="'+p[0]+'"'+((st.currency||'USD')===p[0]?' selected':'')+'>'+p[0]+' — '+p[1]+'</option>'}).join('')+
        '</select></div>'+
      '</section>'+
      '<section class="cd c5"><div class="ch2"><div><h2>Invoicing</h2><p class="sb">Printed in the footer of invoices for direct bookings.</p></div></div>'+
        '<div class="f"><label for="set-invoice">Payment instructions / footer text</label><textarea id="set-invoice" maxlength="500" placeholder="e.g. Payment due within 14 days. Bank details are on the invoice footer.">'+esc(st.invoice||'')+'</textarea></div>'+
        '<p class="set-note">Stored on this device. Nothing is sent until you issue an invoice.</p>'+
      '</section>'+
    '</div></section>'+
    '<section class="st-panel" id="panel-privacy" role="tabpanel" aria-labelledby="tab-privacy" hidden><div class="gd">'+
      '<section class="cd c7"><div class="ch2"><div><h2>Privacy controls</h2><p class="sb">Session audio and notes stay ephemeral by design.</p></div></div>'+
        tg('set-eph','Ephemeral, zero-retention audio','Audio is processed for speech detection only and is never stored.',true)+
        '<p class="set-note" id="set-eph-note" role="status"></p>'+
        '<div class="f" style="margin-top:16px"><label for="set-wipe">Shorthand pad auto-wipe</label><select id="set-wipe">'+
          '<option value="tab-close"'+(!st.wipe||st.wipe==='tab-close'?' selected':'')+'>On tab close</option>'+
          '<option value="15"'+(st.wipe==='15'?' selected':'')+'>After 15 minutes idle</option>'+
          '<option value="30"'+(st.wipe==='30'?' selected':'')+'>After 30 minutes idle</option>'+
          '<option value="never"'+(st.wipe==='never'?' selected':'')+'>Never (manual clear only)</option>'+
        '</select></div>'+
        '<p class="set-note">The pad already lives only in memory; this timer also wipes it after inactivity.</p>'+
        '<div style="display:flex;gap:12px;align-items:center;margin-top:18px;flex-wrap:wrap"><button type="button" class="bt ol sm" id="set-clear">Clear saved preferences</button><span class="set-save" id="set-status" role="status"></span></div>'+
      '</section>'+
      '<section class="cd c5 t-bu"><div class="ch2"><div><h2>Export your data</h2><p class="sb">Downloads from your account records.</p></div></div>'+
        '<div style="display:grid;gap:10px;justify-items:start">'+
          '<button type="button" class="bt ol sm" id="set-exp-gloss-csv">Glossaries (CSV)</button>'+
          '<button type="button" class="bt ol sm" id="set-exp-gloss-json">Glossaries (JSON)</button>'+
          '<button type="button" class="bt ol sm" id="set-exp-sessions">Session log (CSV)</button>'+
        '</div>'+
        '<p class="set-note" id="set-export-status" role="status"></p>'+
      '</section>'+
      '<section class="cd c12"><div class="ch2"><div><h2>Account security</h2><p class="sb">Managed by your VoxRelay sign-in.</p></div></div>'+
        '<div class="set-kv"><span>Email</span><b>'+esc(signedInEmail)+'</b></div>'+
        '<div class="set-kv"><span>Signed in as</span><b>'+esc(signedInRole)+'</b></div>'+
        '<div class="set-kv"><span>Workspace</span><b>Independent Practice</b></div>'+
        '<div class="set-row"><div><b>Change password</b><small>Sends a secure reset link to your sign-in email.</small></div><div class="set-ctl"><button type="button" class="bt ol sm" id="set-chpw">Change password</button></div></div>'+
        '<div class="set-row"><div><b>Sign out other sessions</b><small>Keeps this session signed in; every other device signs out.</small></div><div class="set-ctl"><button type="button" class="bt ol sm" id="set-signout-others">Sign out elsewhere</button></div></div>'+
        '<p class="set-note" id="set-sec-status" role="status"></p>'+
      '</section>'+
    '</div></section>'+
    '<section class="st-panel" id="panel-ergonomics" role="tabpanel" aria-labelledby="tab-ergo" hidden><div class="gd">'+
      '<section class="cd c7"><div class="ch2"><div><h2>Reminders &amp; prompts</h2><p class="sb">Stored on this device as your preferences.</p></div></div>'+
        tg('set-remind','15-minute prep reminder','A heads-up before each session so the brief and glossary are open and ready.',!!st.remind)+
        tg('set-devprompt','Daily device check prompt','Once a day, on first open, the workspace opens Device check.',!!st.devPrompt)+
      '</section>'+
      '<section class="cd c5"><div class="ch2"><div><h2>Readability &amp; motion</h2><p class="sb">Pad comfort and animation, applied instantly.</p></div></div>'+
        '<div class="f"><label for="set-padsize">Pad font size</label><select id="set-padsize">'+
          '<option value="md"'+(!st.padSize||st.padSize==='md'?' selected':'')+'>Regular (18px)</option>'+
          '<option value="sm"'+(st.padSize==='sm'?' selected':'')+'>Small (16px)</option>'+
          '<option value="lg"'+(st.padSize==='lg'?' selected':'')+'>Large (20px)</option>'+
        '</select></div>'+
        '<div class="f"><label for="set-padlh">Pad line spacing</label><select id="set-padlh">'+
          '<option value="comfort"'+(!st.padLh||st.padLh==='comfort'?' selected':'')+'>Comfortable</option>'+
          '<option value="spacious"'+(st.padLh==='spacious'?' selected':'')+'>Spacious</option>'+
        '</select></div>'+
        tg('set-rm','Reduce motion','Stops animation across the workspace. Follows your system setting by default.',!!st.reduceMotion)+
      '</section>'+
    '</div></section>'+
    '</div></div></div>';
  }

};

var T={
  overview:['Overview','Log session','log'],
  sessions:['My sessions','Log session','log'],
  rates:['Schedule & rates','Log session','log'],
  terminology:['Terminology','Private notes','notes'],
  device:['Device check','Overview','overview'],
  notes:['Private notes','Terminology','terminology'],
  settings:['Settings','Overview','overview']
};

function navigateTo(page){vxddClose();if(window.parent!==window&&!vxBooted)return;
  if(pageGeneration > 0 && page !== currentPage && window.parent !== window) window.parent.postMessage({type:'voxrelay-loading-navigation', section:page}, location.origin);
  pageGeneration++;
  activeStreams.forEach(function(s){s.getTracks().forEach(function(t){t.stop()})});activeStreams=[];
  if(window.__vxClockTimer){clearInterval(window.__vxClockTimer);window.__vxClockTimer=null}
  if(window.__vxFlowDebounce){clearTimeout(window.__vxFlowDebounce);window.__vxFlowDebounce=null}
  if(window.__vxStopAudioCapture){window.__vxStopAudioCapture();window.__vxStopAudioCapture=null}
  if(!P[page])page='overview';
  currentPage=page;if(page!=='settings')vxPrevPage=page;
  try{if(location.hash.slice(1)!==page)history.replaceState(null,'','#'+page)}catch(e){}
  renderSidebar();
  var pg=$('pg');pg.className='up';pg.innerHTML=P[page]();
  pg.querySelectorAll('.up>*:not(.gd),.up .gd>*').forEach(function(c,i){if(c.closest('.vx-set-ov'))return;c.style.setProperty('--i',i)});
  $('bc').replaceChildren(document.createTextNode('Independent Practice / '), Object.assign(document.createElement('b'), { textContent: T[page][0] }));
  var ta=$('ta');ta.replaceChildren();
  var kb=document.createElement('button');kb.type='button';kb.className='kb';kb.id='kb';
  kb.append(document.createTextNode('Search '), Object.assign(document.createElement('span'), { textContent: 'or jump' }), Object.assign(document.createElement('kbd'), { textContent: 'Ctrl K' }));
  var actBtn=document.createElement('button');actBtn.type='button';actBtn.className='bt';
  if(T[page][2]==='log'){actBtn.dataset.d='log';actBtn.textContent='+ '+T[page][1];}
  else{actBtn.dataset.go=T[page][2];actBtn.textContent=T[page][1];}
  var thBtn=document.createElement('button');thBtn.type='button';thBtn.className='th';thBtn.id='vx-theme-btn';var thLight=document.documentElement.getAttribute('data-vx-theme')==='light';thBtn.setAttribute('aria-pressed',thLight?'true':'false');thBtn.setAttribute('aria-label',thLight?'Switch to dark theme':'Switch to light theme');thBtn.innerHTML='<svg class="ic-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="ic-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg><span class="th-for-dark">Light</span><span class="th-for-light">Dark</span>';ta.append(kb, thBtn, actBtn);
  document.title='VoxRelay · '+T[page][0];
  document.body.classList.remove('open');
  window.scrollTo(0,0);
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
    pg.querySelectorAll('[data-n]').forEach(function(e){
      var n=+e.dataset.n,s=null;
      function f(t){s=s||t;var p=Math.min(1,(t-s)/850);e.textContent=Math.round(n*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f)}
      e.textContent='0';requestAnimationFrame(f);
    });
  }
  if(page==='sessions'){initSessions();loadSessions()}
  if(page==='overview'){renderOverviewSessions();loadSessions()}
  if(page==='rates')initRates();
  if(page==='terminology')initTerminology();
  if(page==='device')initDevice();
  if(page==='notes'){initNotes();applySettingsToNotes()}
  if(page==='settings')initSettings();
  vxEnhanceSelects(pg);
}

function parseIcsDateVal(raw){
  var clean=String(raw||'').trim();
  var m=clean.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/i);
  if(!m)return null;
  var y=+m[1],mo=+m[2]-1,d=+m[3],h=+(m[4]||9),mi=+(m[5]||0),s=+(m[6]||0);
  var dt=m[7]?new Date(Date.UTC(y,mo,d,h,mi,s)):new Date(y,mo,d,h,mi,s);
  return Number.isNaN(dt.getTime())?null:dt;
}
function parseIcsTimingSlots(icsText){
  var unfolded=String(icsText||'').replace(/\r?\n[ \t]/g,'');
  var lines=unfolded.split(/\r?\n/),slots=[],cur=null;
  lines.forEach(function(line){
    if(/^BEGIN:VEVENT$/i.test(line.trim())){cur={};return}
    if(/^END:VEVENT$/i.test(line.trim())){
      if(cur&&cur.start){
        var mins=cur.end?Math.max(15,Math.min(1440,Math.round((cur.end-cur.start)/60000))):45;
        slots.push({start_at:cur.start.toISOString(),duration_minutes:mins});
      }
      cur=null;return;
    }
    if(!cur)return;
    var dm=line.match(/^(DTSTART|DTEND)(?:;[^:]*)?:(.+)$/i);
    if(dm){
      var dt=parseIcsDateVal(dm[2]);
      if(dt){if(dm[1].toUpperCase()==='DTSTART')cur.start=dt;else cur.end=dt;}
    }
  });
  return slots.slice(0,25);
}

function initSessions(){
  var sessionEvents={};
  function render(){
    if(currentPage!=='sessions')return;
    if(sessionsLoading){$('alist').innerHTML='<div class="cd" role="status">Loading sessions…</div>';$('adet').innerHTML='<div class="adet-empty"><span class="adet-empty-t">Session details</span><p class="sb" style="margin:0">Loading session details…</p></div>';return}
    if(sessionsError){$('alist').innerHTML='<div class="cd se-card" role="alert"><span>'+esc(sessionsError)+'</span><button type="button" class="bt ol sm" id="retry-sessions">Retry</button></div>';$('adet').innerHTML='<div class="adet-empty"><span class="adet-empty-t">Session details</span><p class="sb" style="margin:0">Details appear here once your sessions load.</p></div>';$('retry-sessions').onclick=loadSessions;return}
    var list=SESSIONS.map(function(a,i){return[a,i]}).filter(function(x){return !sesFlt||x[0].status===sesFlt});
    if(!list.length){$('alist').innerHTML='<div class="cd">No sessions match this filter.</div>';$('adet').innerHTML='<div class="adet-empty"><span class="adet-empty-t">Session details</span><p class="sb" style="margin:0">Pick a session to see its details here.</p></div>';return}
    if(!list.some(function(x){return x[1]===sesSel}))sesSel=list[0][1];
    $('alist').innerHTML=list.map(function(x){var a=x[0];return '<button type="button" class="pick" data-i="'+x[1]+'" aria-pressed="'+(x[1]===sesSel)+'"><div><b>'+esc(a.ref)+'</b><small>'+esc(sessionTime(a))+' · '+esc(a.language_pair)+'</small></div><span class="ch pl">'+esc(sessionStatus(a))+'</span></button>'}).join('');
    var a=SESSIONS[sesSel], items=Array.isArray(a.checklist)?a.checklist:[], editable=['scheduled','rescheduled','preparation_required','ready'].indexOf(a.status)>=0;
    var actions='';
    if(a.status==='offered')actions+='<button type="button" class="bt sm" data-action="accept">Accept</button><button type="button" class="bt ol sm" data-action="decline">Decline</button>';
    if(['scheduled','rescheduled','preparation_required'].indexOf(a.status)>=0)actions+='<button type="button" class="bt ol sm" data-action="mark_ready">Mark ready</button>';
    if(editable)actions+='<button type="button" class="bt sm" data-action="start_session">Start session</button><button type="button" class="bt ol sm" data-action="cancel">Cancel assignment</button>';
    if(a.status==='in_progress')actions+='<label for="close-reason">Close-out category</label><select id="close-reason"><option value="">Choose category</option><option value="none">No exception</option><option value="late_start">Late start</option><option value="patient_no_show">No show</option><option value="technical_issue">Technical issue</option><option value="cancelled_late">Cancelled late</option><option value="other">Other</option></select><button type="button" class="bt sm" data-action="close_out">Complete</button>';
    var evRows=Array.isArray(sessionEvents[a.id])?sessionEvents[a.id]:[];
    var liveMarkersHtml=a.status==='in_progress'
      ?'<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--hair)">'+
          '<p class="mn" style="margin-bottom:8px">Live session markers</p>'+
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">'+
            '<button type="button" class="bt ol sm" data-marker="clarification">+ Clarification</button>'+
            '<button type="button" class="bt ol sm" data-marker="pace_pause">+ Pace pause</button>'+
            '<button type="button" class="bt ol sm" data-marker="technical_issue">+ Technical issue</button>'+
          '</div>'+
          '<div id="marker-list" class="chips">'+(evRows.length?evRows.map(function(ev){var t=new Date(ev.created_at);return '<span class="spt">'+esc(String(ev.type||'').replace(/_/g,' '))+' · '+(Number.isNaN(t.getTime())?'':esc(t.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})))+'</span>'}).join(''):'<span class="sb">Tap above to mark operational pauses or clarifications.</span>')+'</div>'+
        '</div>'
      :'';
    var checklist=items.map(function(item,i){return '<div><label><input type="checkbox" data-check="'+i+'" '+(item.done?'checked ':'')+(editable?'':'disabled')+'> '+esc(item.label)+'</label> '+(editable?'<button type="button" class="bt ol sm" data-remove="'+i+'" aria-label="Remove '+esc(item.label)+'">Remove</button>':'')+'</div>'}).join('');
    var addForm=editable&&items.length<30?'<form id="checklist-form"><label for="checklist-item">New preparation item</label><input id="checklist-item" maxlength="160" required><button type="submit" class="bt ol sm">Add item</button></form>':'';
    var reschedule=editable?'<form id="reschedule-form"><label for="reschedule-start">New start time</label><input id="reschedule-start" type="datetime-local"><label for="reschedule-duration">New duration (minutes)</label><input id="reschedule-duration" type="number" min="1" max="1440"><button type="submit" class="bt ol sm">Reschedule</button></form>':'';
    $('adet').innerHTML='<div class="ch2"><div><h2>'+esc(a.ref)+'</h2><p class="sb">Saved assignment</p></div><span class="ch pl">'+esc(sessionStatus(a))+'</span></div>'+
      '<dl><dt>When</dt><dd>'+esc(sessionTime(a))+'</dd><dt>Language pair</dt><dd>'+esc(a.language_pair)+'</dd><dt>Duration &amp; modality</dt><dd>'+esc(a.duration_minutes)+' min · '+esc(a.modality)+'</dd></dl>'+
      '<section aria-label="Preparation checklist"><h3>Preparation checklist</h3>'+(checklist||'<p class="sb">No checklist items yet.</p>')+addForm+'</section>'+
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">'+actions+'</div>'+liveMarkersHtml+reschedule+
      '<p id="session-feedback" role="status">'+esc(sessionFeedback)+'</p>'+
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="bt clay" id="launch-notes">Turn on Note Taker</button><button type="button" class="bt" data-go="terminology">Prepare terms</button><button type="button" class="bt ol" data-go="device">Device check</button></div>';
    if(a.status==='in_progress'&&!sessionEvents[a.id]){
      fetch('/api/ops?resource=session_event&assignment_id='+encodeURIComponent(a.id),{credentials:'same-origin'})
        .then(function(r){return r.ok?r.json():null})
        .then(function(j){if(j&&Array.isArray(j.data)){sessionEvents[a.id]=j.data;if(currentPage==='sessions'&&SESSIONS[sesSel]&&SESSIONS[sesSel].id===a.id)render()}})
        .catch(function(){});
    }
    if($('launch-notes'))$('launch-notes').onclick=function(){
      activeNoteSession={id:a.id,ref:a.ref,language_pair:a.language_pair};
      noteLive=true;
      var pair=String(a.language_pair||'').toLowerCase();
      LG.forEach(function(row){if(pair.indexOf(row[0].toLowerCase())>=0)curLang=row[0]});
      navigateTo('notes');
    };
    $('adet').querySelectorAll('[data-marker]').forEach(function(btn){
      btn.onclick=async function(){
        btn.disabled=true;
        try{
          var r=await fetch('/api/ops?resource=session_event',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({assignment_id:a.id,type:btn.dataset.marker})});
          var j=await r.json().catch(function(){return {}});
          if(r.ok&&j.data){sessionEvents[a.id]=(sessionEvents[a.id]||[]).concat([j.data]);sessionFeedback='Marker logged.';render()}
        }catch(e){}finally{btn.disabled=false}
      };
    });
    async function update(action,extra){
      var controls=$('adet').querySelectorAll('button,input,select');controls.forEach(function(c){c.disabled=true});$('session-feedback').textContent='Saving…';
      try{
        var payload=Object.assign({action:action,expected_updated_at:a.updated_at},extra||{});
        var response=await fetch('/api/assignments?id='+encodeURIComponent(a.id),{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
        var result=await response.json().catch(function(){return {}});
        if(!response.ok){sessionFeedback=result.error||'Unable to update assignment.';if(response.status===409){await loadSessions();return}throw new Error(sessionFeedback)}
        sessionFeedback=action==='mark_ready'&&result.data&&result.data.status!=='ready'?'Not ready yet. Complete the checklist and pass a device check.':'Assignment updated.';
        await loadSessions();
      }catch(err){sessionFeedback=vxFriendlyErr(err,'Unable to update assignment.');if(currentPage==='sessions')render()}
      finally{controls.forEach(function(c){c.disabled=false})}
    }
    $('adet').querySelectorAll('[data-action]').forEach(function(button){button.onclick=function(){var action=button.dataset.action,extra={};if(action==='close_out'){extra.exception_category=$('close-reason').value;if(!extra.exception_category){$('session-feedback').textContent='Choose a close-out category.';return}}update(action,extra)}});
    $('adet').querySelectorAll('[data-check]').forEach(function(box){box.onchange=function(){var idx=Number(box.dataset.check);update('update_preparation',{checklist:items.map(function(item,i){return {label:item.label,done:i===idx?box.checked:item.done}})})}});
    $('adet').querySelectorAll('[data-remove]').forEach(function(button){button.onclick=function(){var idx=Number(button.dataset.remove);update('update_preparation',{checklist:items.filter(function(_,i){return i!==idx})})}});
    if($('checklist-form'))$('checklist-form').onsubmit=function(e){e.preventDefault();var label=$('checklist-item').value.trim();if(label)update('update_preparation',{checklist:items.concat([{label:label,done:false}])})};
    if($('reschedule-form'))$('reschedule-form').onsubmit=function(e){e.preventDefault();var start=$('reschedule-start').value,duration=$('reschedule-duration').value,extra={};if(start){var date=new Date(start);if(Number.isNaN(date.getTime())){$('session-feedback').textContent='Enter a valid date.';return}extra.start_at=date.toISOString()}if(duration)extra.duration_minutes=Number(duration);if(!start&&!duration){$('session-feedback').textContent='Provide a new start or duration.';return}update('reschedule',extra)};
    document.querySelectorAll('.pick').forEach(function(b){b.onclick=function(){sesSel=+b.dataset.i;sessionFeedback='';render()}});
  }
  document.querySelectorAll('#fl button[data-f]').forEach(function(b){b.onclick=function(){sesFlt=b.dataset.f;document.querySelectorAll('#fl button[data-f]').forEach(function(x){x.setAttribute('aria-pressed',x===b)});b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');render()}});
  if($('ics-btn')&&$('ics-file')){
    $('ics-btn').onclick=function(){$('ics-file').click()};
    $('ics-file').onchange=async function(){
      var file=this.files&&this.files[0];this.value='';if(!file)return;
      $('ics-status').textContent='Reading timing slots from .ics (discarding titles & attendees)…';
      try{
        var txt=await file.text(),slots=parseIcsTimingSlots(txt);
        if(!slots.length){$('ics-status').textContent='No VEVENT DTSTART entries found in this .ics file.';return}
        var tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',imported=0;
        for(var idx=0;idx<slots.length;idx++){
          var sl=slots[idx],body=JSON.stringify({start_at:sl.start_at,duration_minutes:sl.duration_minutes,language_pair:'Interpreter session',modality:'video_remote',time_zone:tz});
          var ik=vrGetIcsKey(body);
          var res=await fetch('/api/assignments',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Idempotency-Key':ik},body:body});
          if(res.ok){vrClearIcsKey(body);imported++;}
        }
        $('ics-status').textContent='Imported '+imported+' timing-only session'+(imported===1?'':'s')+' (event titles and attendees discarded).';
        await loadSessions();
      }catch(err){$('ics-status').textContent='Unable to import .ics file.'}
    };
  }
  render();
}

function initRates(){
  $('avl').innerHTML=D.map(function(d,i){
    var x=avail[i];
    return '<div class="av-row"><b>'+d+'</b><label class="tg"><input type="checkbox" class="sw" data-i="'+i+'" aria-label="'+d+' available"'+(x.on?' checked':'')+'><span></span></label><div class="t'+(x.on?'':' off')+'"><input class="inp" type="time" value="'+x.s+'" aria-label="Start"> <span>to</span> <input class="inp" type="time" value="'+x.e+'" aria-label="End"></div></div>';
  }).join('');
  document.querySelectorAll('.sw').forEach(function(s){s.onchange=function(){avail[+s.dataset.i].on=s.checked?1:0;s.closest('.av-row').querySelector('.t').classList.toggle('off',!s.checked)}});
  $('sv').onclick=function(){$('svm').textContent='Preview only — schedule is not saved.'};
  $('sv-prefs').onclick=function(){
    prefs.rate=Math.max(20,Number($('pr-rate').value)||85);
    prefs.minNotice=$('pr-notice').value;
    prefs.buffer=$('pr-buf').value;
    $('pvm').textContent='Preview only — not saved.';
  };
  var generation=pageGeneration;
  function currentRates(){return currentPage==='rates'&&pageGeneration===generation}
  async function loadAvail(){
    if(!$('av-list'))return;
    try{
      var r=await fetch('/api/ops?resource=availability',{credentials:'same-origin'});
      var j=await r.json().catch(function(){return {}});
      if(!currentRates()||!r.ok||!Array.isArray(j.data))return;
      var box=$('av-list');box.innerHTML='';
      if(!j.data.length){box.innerHTML='<p class="sb">No saved date blocks or custom windows yet.</p>';return}
      j.data.forEach(function(item){
        var row=document.createElement('div');row.className='ni';
        var info=document.createElement('div');
        var b=document.createElement('b');b.textContent=item.date+' · '+(item.kind==='custom'?'Custom hours':'Unavailable');
        var sm=document.createElement('small');sm.textContent=item.window_label||'Full day';
        info.appendChild(b);info.appendChild(sm);
        var rm=document.createElement('button');rm.type='button';rm.className='bt ol sm';rm.textContent='Remove';
        rm.onclick=async function(){rm.disabled=true;try{await fetch('/api/ops?resource=availability&id='+encodeURIComponent(item.id),{method:'DELETE',credentials:'same-origin'});await loadAvail()}finally{rm.disabled=false}};
        row.appendChild(info);row.appendChild(rm);box.appendChild(row);
      });
    }catch(e){}
  }
  if($('avail-form'))$('avail-form').onsubmit=async function(e){
    e.preventDefault();var dt=$('av-date').value,kd=$('av-kind').value,wn=$('av-win').value.trim();
    if(!dt)return;
    $('av-status').textContent='Saving…';
    try{
      var r=await fetch('/api/ops?resource=availability',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:dt,kind:kd,window_label:wn})});
      var j=await r.json().catch(function(){return {}});
      if(!r.ok)throw new Error(j.error||'Could not save date.');
      $('av-status').textContent='Date saved to account.';$('avail-form').reset();await loadAvail();
    }catch(err){$('av-status').textContent=err.message||'Could not save date.'}
  };
  void loadAvail();
}

function initTerminology(){
  function lr(){
    var q=$('lq').value.toLowerCase(),box=$('ll'),tot=0;box.innerHTML='';$('sel').textContent=curLang;
    var allButton=document.createElement('button');allButton.type='button';allButton.textContent='All saved terms';allButton.setAttribute('aria-pressed',curLang==='All languages');allButton.onclick=function(){curLang='All languages';lr();tr()};box.appendChild(allButton);
    ['C','R','X'].forEach(function(k){
      var it=LG.filter(function(l){return l[2]===k&&(!q||(l[0]+' '+l[1]).toLowerCase().indexOf(q)>=0)});
      if(!it.length)return;tot+=it.length;
      var d=document.createElement('details');d.className='g2';d.open=!!q||!!og[k];d.ontoggle=function(){if(!q)og[k]=d.open?1:0};
      var m=document.createElement('summary');m.textContent=GN[k]+' · '+it.length;d.appendChild(m);
      it.forEach(function(l){
        var b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',l[0]===curLang);
        var x=document.createElement('span');x.textContent=l[0];var y=document.createElement('span');y.textContent=l[1];
        b.appendChild(x);b.appendChild(y);b.onclick=function(){curLang=l[0];lr();tr()};d.appendChild(b);
      });
      box.appendChild(d);
    });
    $('cnt').textContent=LG.length+' languages';if(!tot)box.innerHTML='<p class="sb">No language found.</p>';
  }
  var generation=pageGeneration, records=[], loading=true, loadError='';
  function current(){return currentPage==='terminology'&&pageGeneration===generation}
  function status(message){if(current())$('term-status').textContent=message}
  function tr(){
    if(!current())return;
    var q=$('tq').value.toLowerCase(),all=records.filter(function(t){var lang=String(t.target_lang||'');if(curLang==='All languages')return true;if(lang.toLowerCase()===curLang.toLowerCase())return true;try{return new Intl.DisplayNames(['en'],{type:'language'}).of(lang).toLowerCase()===curLang.toLowerCase()}catch(e){return false}}),f=all.filter(function(t){return !q||(t.label+' '+t.target_term).toLowerCase().indexOf(q)>=0});
    $('lh').textContent=curLang==='All languages'?'All saved terms':'English ↔ '+curLang;$('tl').innerHTML='';
    f.forEach(function(t){
      var r=document.createElement('div');r.className='trm';var b=document.createElement('b');b.textContent=t.label;var v=document.createElement('span');v.textContent=t.target_term+(curLang==='All languages'?' ('+(t.target_lang||'unspecified')+')':'');v.dir='auto';
      var del=document.createElement('button');del.type='button';del.className='bt ol sm';del.textContent='Remove';del.setAttribute('aria-label','Remove '+t.label);
      del.onclick=async function(){del.disabled=true;status('Removing term…');try{var response=await fetch('/api/terms?id='+encodeURIComponent(t.id),{method:'DELETE',credentials:'same-origin'});if(!response.ok)throw new Error('Could not remove term.');await load()}catch(err){status(err.message||'Could not remove term.')}finally{del.disabled=false}};
      r.appendChild(b);r.appendChild(v);r.appendChild(del);$('tl').appendChild(r);
    });
    if(!loading&&loadError){var er=document.createElement('div');er.className='trm';var em=document.createElement('span');em.textContent=loadError;var rb=document.createElement('button');rb.type='button';rb.className='bt ol sm';rb.textContent='Retry';rb.onclick=function(){load()};er.appendChild(em);er.appendChild(rb);$('tl').appendChild(er)}
    else if(!loading&&!f.length){var p=document.createElement('p');p.className='sb';p.textContent=all.length?'No terms match your search.':'No terms yet for '+curLang+'. Add your first below.';$('tl').appendChild(p)}
  }
  async function load(){
    loading=true;loadError='';status('Loading your terms…');tr();
    try{var response=await fetch('/api/terms',{credentials:'same-origin'});if(!response.ok)throw new Error('Could not load your terms. Please retry.');var json=await response.json();if(!Array.isArray(json.data))throw new Error('Invalid terminology response.');if(!current())return;records=json.data;loading=false;loadError='';status('');tr()}
    catch(err){if(!current())return;loading=false;loadError=vxFriendlyErr(err,'Could not load your terms. Please retry.');tr();status(loadError)}
  }
  $('lq').oninput=lr;$('tq').oninput=tr;
  $('af').onsubmit=async function(e){
    e.preventDefault();var a=$('te').value.trim(),b=$('tt').value.trim(),lang=curLang,button=this.querySelector('button');if(!a||!b)return;
    if(lang==='All languages'){status('Choose a target language before adding a term.');return}
    if([...lang].length>24){status('This language name is too long to save. Please choose another language.');return}
    button.disabled=true;status('Saving term…');
    try{var response=await fetch('/api/terms',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({label:a,target_term:b,source_lang:'English',target_lang:lang})});var json=await response.json().catch(function(){return {}});if(!response.ok)throw new Error(json.error||'Could not save term.');if(!current())return;$('te').value='';$('tt').value='';await load()}
    catch(err){status(err.message||'Could not save term.')}finally{button.disabled=false}
  };
  lr();tr();load();
}

function initDevice(){
  var generation=pageGeneration;
  function current(){return generation===pageGeneration}
  var DS={mic:0,hp:0,cam:0,net:0,wifi:0,dev:0},DN={mic:"Microphone",hp:"Headphones",cam:"Camera",net:"Connection",wifi:"Wi-Fi",dev:"Device"};
  function st(k,v,t){DS[k]=v;var e=$('s-'+k);if(!e)return;e.textContent=t;e.className='ch '+(v===1?'ok':v===2?'wr':'pl');sum()}
  function sum(){var n=0,w=[],m=[];Object.keys(DS).forEach(function(k){if(DS[k])n++;else m.push(DN[k]);if(DS[k]===2)w.push(DN[k])});
    $('sh').textContent=!n?'Not checked yet':w.length?'Needs attention':n===6?'Ready to join':n+' of 6 checked';
    $('ss').textContent=w.length?w.join(', ')+' needs a look.':n===6?'Everything looks steady.':n?'Remaining: '+m.join(', '):'Run all six checks or test individual hardware below.'}
  var w=$('wave'),mt=null;for(var i=0;i<32;i++)w.appendChild(document.createElement('i'));var bars=w.children;
  function idle(){for(var i=0;i<bars.length;i++)bars[i].style.height=(7+Math.abs(Math.sin(i*.55))*20+Math.abs(Math.sin(i*.16+1.2))*9)+'px'}idle();
  var gum=function(c){return navigator.mediaDevices&&navigator.mediaDevices.getUserMedia?navigator.mediaDevices.getUserMedia(c):Promise.reject()};
  function micTest(){return new Promise(function(res){var b=$('b-mic');b.disabled=true;$('r-mic').textContent='Listening for 3 seconds…';
    function saveDeviceCheck(good,peak){
      fetch('/api/ops?resource=device_check',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({result:good?'pass':'fail',peak_level:Math.min(100,Math.round((peak/255)*100)),latency_ms:null,assignment_id:activeNoteSession?activeNoteSession.id:null})})
        .then(function(r){if(r.ok&&current()&&good)$('r-mic').textContent='Voice clear · readiness saved to account.'})
        .catch(function(){});
    }
    function fin(msg,good,peak){if(!current()){res();return}b.disabled=false;b.textContent='Test again';$('r-mic').textContent=msg;st('mic',good?1:2,good?'Ready':'Blocked');if(typeof peak==='number')saveDeviceCheck(good,peak);res()}
    gum({audio:true}).then(function(s){if(!current()){s.getTracks().forEach(function(t){t.stop()});res();return}activeStreams.push(s);var C=window.AudioContext||window.webkitAudioContext;if(!C){s.getTracks().forEach(function(t){t.stop()});fin('Audio analysis is not available in this browser.',false);return}var c=new C(),an=c.createAnalyser();an.fftSize=64;c.createMediaStreamSource(s).connect(an);var d=new Uint8Array(an.frequencyBinCount),pk=0;
      mt=setInterval(function(){an.getByteFrequencyData(d);for(var i=0;i<bars.length;i++){var v=d[i%d.length];if(v>pk)pk=v;bars[i].style.height=(6+v/255*44)+'px'}},60);
      setTimeout(function(){clearInterval(mt);s.getTracks().forEach(function(t){t.stop()});c.close();if(current())idle();fin(pk>25?'Voice is coming through clearly.':'Very quiet. Check mic or mute switch.',pk>25,pk)},3000)}).catch(function(){fin('Microphone permission blocked in this browser preview.',false)})})}
  fetch('/api/ops?resource=device_check',{credentials:'same-origin'})
    .then(function(r){return r.ok?r.json():null})
    .then(function(j){if(!current()||!j||!Array.isArray(j.data)||!j.data.length)return;var last=j.data[0];if(last.result==='pass')st('mic',1,'Saved pass');else if(last.result==='fail')st('mic',2,'Failed')})
    .catch(function(){});
  $('b-mic').onclick=micTest;
  $('b-hp').onclick=function(){var C=window.AudioContext||window.webkitAudioContext;if(!C){$('r-hp').textContent='Browser cannot play test tone.';return}
    var c=new C(),o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner?c.createStereoPanner():null;o.frequency.value=440;g.gain.value=.1;o.connect(g);
    if(p){g.connect(p);p.connect(c.destination);p.pan.value=-1;setTimeout(function(){p.pan.value=1},650)}else g.connect(c.destination);
    o.start();$('r-hp').textContent='Playing left, then right.';setTimeout(function(){o.stop();c.close();if(current()){$('hpq').hidden=false;$('r-hp').textContent='Did you hear both sides?'}},1300)};
  $('hy').onclick=function(){st('hp',1,'Ready');$('hpq').hidden=true;$('r-hp').textContent='Both sides working.'};
  $('hn').onclick=function(){st('hp',2,'Needs a look');$('hpq').hidden=true;$('r-hp').textContent='Check headset connection and volume.'};
  var cs=null;
  function camStart(){return new Promise(function(res){if(cs){cs.getTracks().forEach(function(t){t.stop()});cs=null;$('cam').hidden=true;$('b-cam').textContent='Start camera';res();return}
    gum({video:{width:640,height:360}}).then(function(s){if(!current()){s.getTracks().forEach(function(t){t.stop()});res();return}activeStreams.push(s);cs=s;var v=$('cam');v.srcObject=s;v.hidden=false;v.play();$('b-cam').textContent='Stop camera';$('r-cam').textContent='Camera active. Check framing and front light.';st('cam',1,'Ready');res()}).catch(function(){if(current()){$('r-cam').textContent='Camera permission blocked in this preview.';st('cam',2,'Blocked')}res()})})}
  $('b-cam').onclick=camStart;
  function netGo(){return new Promise(function(res){var b=$('b-net');b.disabled=true;var c=navigator.connection||{},on=navigator.onLine;$('n-s').textContent=on?'Online':'Offline';$('n-d').textContent='Not measured';$('n-r').textContent=c.downlink?c.downlink+' Mbps (browser estimate)':'Unavailable';st('net',on?1:2,on?'Online':'Offline');var t=c.type;$('w-t').textContent=t==='wifi'?'Wi-Fi':t==='ethernet'?'Wired':'Browser default';st('wifi',t==='ethernet'||t==='wifi'?1:0,t==='ethernet'?'Wired':t==='wifi'?'Wi-Fi':'Unknown');b.disabled=false;b.textContent='Test again';res()})}
  $('b-net').onclick=netGo;
  function devGo(){return new Promise(function(res){var ua=navigator.userAgent,br=/Edg\//.test(ua)?'Edge':/Firefox\//.test(ua)?'Firefox':/Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'Browser',ok=!!(navigator.mediaDevices&&window.RTCPeerConnection);$('d-b').textContent=br;$('d-v').textContent=ok?'Supported':'Limited';$('d-s').textContent=screen.width+' × '+screen.height;$('d-p').textContent='Not checked';st('dev',ok?1:2,ok?'Ready':'Limited');$('b-dev').textContent='Check again';res()})}
  $('b-dev').onclick=devGo;
  $('all').onclick=function(){var b=this;b.disabled=true;b.textContent='Checking…';devGo().then(function(){return current()?netGo():null}).then(function(){return current()?micTest():null}).then(function(){if(current()){b.disabled=false;b.textContent='Run again'}})};
}

function copyText(button,text,label){try{navigator.clipboard.writeText(text).then(function(){button.textContent='Copied'},function(){button.textContent='Copy blocked'})}catch(e){button.textContent='Copy blocked'}setTimeout(function(){button.textContent=label},1500)}
function initNotes(){
  var pad=$('pad');try{localStorage.removeItem("vx-notes")}catch(e){}
  var lastAiText='', flowSeq=0;
  function mmss(n){return('0'+Math.floor(n/60)).slice(-2)+':'+('0'+n%60).slice(-2)}
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e}
  function inlineMd(str){
    return esc(str)
      .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
      .replace(/`([^`]+)`/g,'<code>$1</code>');
  }
  function renderFlowMd(md){
    var lines=String(md||'').split(/\r?\n/),html=[],inList=null;
    function closeList(){if(inList){html.push('</'+inList+'>');inList=null}}
    lines.forEach(function(rawLine){
      var line=rawLine.trim();
      if(!line){closeList();return}
      if(/^#{2,4}\s+/.test(line)){closeList();html.push('<h3 dir="auto">'+inlineMd(line.replace(/^#{2,4}\s+/,''))+'</h3>');return}
      if(/^[-•*]\s+/.test(line)){
        if(inList!=='ul'){closeList();inList='ul';html.push('<ul>')}
        html.push('<li dir="auto">'+inlineMd(line.replace(/^[-•*]\s+/,''))+'</li>');return;
      }
      if(/^\d+[.)]\s+/.test(line)){
        if(inList!=='ol'){closeList();inList='ol';html.push('<ol>')}
        html.push('<li dir="auto">'+inlineMd(line.replace(/^\d+[.)]\s+/,''))+'</li>');return;
      }
      closeList();
      html.push('<p dir="auto">'+inlineMd(line)+'</p>');
    });
    closeList();
    return html.join('');
  }
  function setDetectorStatus(msg){
    var elStatus=$('detector-status');
    if(elStatus)elStatus.textContent=msg;
  }
  function paintVadBars(rms){
    var barsBox=$('vad-bars');
    if(!barsBox)return;
    var kids=barsBox.children, scale=Math.min(1,rms/0.12);
    for(var i=0;i<kids.length;i++){
      var h=rms>0.015?Math.round(4+scale*10*(0.65+0.35*Math.sin(Date.now()/120+i))):4;
      kids[i].style.height=h+'px';
    }
  }
  var audioCtx=null, micStream=null, tabStream=null, vadRaf=null, sliceTimer=null, activeRecorder=null, slicePeakRms=0, isSendingClip=false;
  function stopAudioCapture(){
    if(vadRaf){clearInterval(vadRaf);vadRaf=null}
    if(sliceTimer){clearInterval(sliceTimer);sliceTimer=null}
    if(activeRecorder&&activeRecorder.state!=='inactive'){try{activeRecorder.stop()}catch(e){}}
    activeRecorder=null;
    if(micStream){micStream.getTracks().forEach(function(t){t.stop()});micStream=null}
    if(tabStream){tabStream.getTracks().forEach(function(t){t.stop()});tabStream=null}
    if(audioCtx){try{audioCtx.close()}catch(e){}audioCtx=null}
    paintVadBars(0);
    if($('tab-audio-btn')){$('tab-audio-btn').hidden=true;$('tab-audio-btn').textContent='+ Call tab audio (headphones)'}
  }
  window.__vxStopAudioCapture=stopAudioCapture;

  function blobToBase64(blob){
    return new Promise(function(resolve,reject){
      var reader=new FileReader();
      reader.onloadend=function(){
        var out=String(reader.result||'');
        resolve(out.indexOf(',')>=0?out.split(',')[1]:out);
      };
      reader.onerror=reject;
      reader.readAsDataURL(blob);
    });
  }

  async function processRecordedChunk(blob,peak){
    if(!noteLive||currentPage!=='notes'||isSendingClip)return;
    if(peak<0.015||blob.size<1400){
      setDetectorStatus(tabStream?'Listening (Mic + Call) · Quiet (no speech)':'Listening (Mic) · Quiet (no speech)');
      return;
    }
    isSendingClip=true;
    setDetectorStatus('Speech detected · Transcribing…');
    try{
      var b64=await blobToBase64(blob);
      var glossHint=[];
      Object.keys(TERMS).forEach(function(k){(TERMS[k]||[]).slice(0,12).forEach(function(row){glossHint.push(row[0])})});
      var res=await fetch('/api/ops?resource=notes_audio',{
        method:'POST',
        credentials:'same-origin',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({audio_base64:b64,mime_type:blob.type||'audio/webm',glossary:glossHint.slice(0,25)})
      });
      var json=await res.json().catch(function(){return {}});
      if(!noteLive||currentPage!=='notes')return;
      if(res.ok&&json.speechDetected&&json.transcript){
        turns.push({r:curSpk,l:$('dl').options[$('dl').selectedIndex].text,t:json.transcript,s:sec,a:0});
        turnsOpen=true;syncTurnsWrap();rend();
        setDetectorStatus('Captured live via '+(json.model||json.provider||'STT'));
        scheduleLiveCapture(120);
      }else{
        setDetectorStatus('Listening · No clear speech in last slice');
      }
    }catch(e){
      setDetectorStatus('Speech upload paused — check sign-in or type notes');
    }finally{
      isSendingClip=false;
    }
  }

  function startAudioPipeline(stream){
    var AC=window.AudioContext||window.webkitAudioContext;
    var MR=window.MediaRecorder;
    if(!AC||!MR){setDetectorStatus('Live audio recorder unavailable · type notes below');return}
    audioCtx=new AC();
    var dest=audioCtx.createMediaStreamDestination();
    var analyser=audioCtx.createAnalyser();analyser.fftSize=512;
    var micSource=audioCtx.createMediaStreamSource(stream);
    micSource.connect(analyser);
    micSource.connect(dest);
    if(tabStream&&tabStream.getAudioTracks().length){
      var tabSource=audioCtx.createMediaStreamSource(tabStream);
      tabSource.connect(analyser);
      tabSource.connect(dest);
    }
    var buf=new Float32Array(analyser.fftSize);
    slicePeakRms=0;
    vadRaf=setInterval(function(){
      if(!noteLive)return;
      analyser.getFloatTimeDomainData(buf);
      var sum=0;for(var i=0;i<buf.length;i++)sum+=buf[i]*buf[i];
      var rms=Math.sqrt(sum/buf.length);
      if(rms>slicePeakRms)slicePeakRms=rms;
      paintVadBars(rms);
    },80);

    var mime=MR.isTypeSupported&&MR.isTypeSupported('audio/webm;codecs=opus')?'audio/webm;codecs=opus':'audio/webm';
    function spinSlice(){
      if(!noteLive||!audioCtx)return;
      var chunks=[], peakSnapshot=0;
      try{activeRecorder=new MR(dest.stream,{mimeType:mime})}catch(e){activeRecorder=new MR(dest.stream)}
      activeRecorder.ondataavailable=function(ev){if(ev.data&&ev.data.size>0)chunks.push(ev.data)};
      activeRecorder.onstop=function(){
        var blob=new Blob(chunks,{type:mime});
        void processRecordedChunk(blob,peakSnapshot);
      };
      slicePeakRms=0;
      activeRecorder.start();
      setTimeout(function(){
        peakSnapshot=slicePeakRms;
        if(activeRecorder&&activeRecorder.state==='recording')activeRecorder.stop();
      },4500);
    }
    spinSlice();
    sliceTimer=setInterval(spinSlice,4800);
    setDetectorStatus(tabStream?'Listening (Mic + Call audio) · Speak now':'Listening (Mic) · Speak now');
  }

  async function beginLiveAudio(){
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
      setDetectorStatus('Waiting for voice or typed notes · Mic unavailable in this preview');
      return;
    }
    setDetectorStatus('Requesting microphone…');
    try{
      micStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      if(!noteLive||currentPage!=='notes'){stopAudioCapture();return}
      if($('tab-audio-btn')&&navigator.mediaDevices.getDisplayMedia)$('tab-audio-btn').hidden=false;
      startAudioPipeline(micStream);
    }catch(e){
      setDetectorStatus('Mic blocked or missing · allow mic or type notes below');
    }
  }

  if($('tab-audio-btn'))$('tab-audio-btn').onclick=async function(){
    if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia)return;
    try{
      var ds=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
      ds.getVideoTracks().forEach(function(t){t.stop()});
      if(!ds.getAudioTracks().length){setDetectorStatus('No call audio shared — check "Share tab audio"');return}
      if(tabStream)tabStream.getTracks().forEach(function(t){t.stop()});
      tabStream=ds;
      $('tab-audio-btn').textContent='Call tab audio linked ✓';
      if(micStream){
        if(vadRaf){clearInterval(vadRaf);vadRaf=null}
        if(sliceTimer){clearInterval(sliceTimer);sliceTimer=null}
        if(activeRecorder&&activeRecorder.state!=='inactive'){try{activeRecorder.stop()}catch(e){}}
        if(audioCtx){try{audioCtx.close()}catch(e){}audioCtx=null}
        startAudioPipeline(micStream);
      }
    }catch(e){}
  };

  function updateLiveUi(){
    var btn=$('live-toggle');
    if(btn){
      btn.className=noteLive?'bt sm clay':'bt sm';
      btn.setAttribute('aria-pressed',noteLive?'true':'false');
      var lbl=btn.querySelector('span:last-child');
      if(lbl)lbl.textContent=noteLive?'Live note taker · On':'Turn on Note Taker';
    }
  }
  function scheduleLiveCapture(delayMs){
    if(window.__vxFlowDebounce){clearTimeout(window.__vxFlowDebounce);window.__vxFlowDebounce=null}
    if(!noteLive)return;
    var detailsBtn=document.querySelector('[data-ai="details"]');
    if(!detailsBtn)return;
    window.__vxFlowDebounce=setTimeout(function(){
      window.__vxFlowDebounce=null;
      if(currentPage==='notes'&&noteLive&&(pad.value.trim()||turns.length)){
        void runFlowAction(detailsBtn,{quiet:Boolean(lastAiText)});
      }
    },delayMs);
  }
  function startClock(withMic){
    noteLive=true;updateLiveUi();
    if(!window.__vxClockTimer){
      window.__vxClockTimer=setInterval(function(){sec+=1;var t=$('tm');if(t)t.textContent=mmss(sec)},1000);
    }
    if(withMic&&!micStream){void beginLiveAudio()}
    if(pad.value.trim()||turns.length){
      turnsOpen=turns.length>0;syncTurnsWrap();
      scheduleLiveCapture(40);
    }else if(!withMic){
      setDetectorStatus('Live typed mode · Waiting for notes');
    }
  }
  function stopClock(){
    noteLive=false;updateLiveUi();
    stopAudioCapture();
    setDetectorStatus('Detector paused · Notes kept above');
    if(window.__vxClockTimer){clearInterval(window.__vxClockTimer);window.__vxClockTimer=null}
    if(window.__vxFlowDebounce){clearTimeout(window.__vxFlowDebounce);window.__vxFlowDebounce=null}
  }
  if($('live-toggle'))$('live-toggle').onclick=function(){
    if(noteLive)stopClock();else{startClock(true)}
  };
  var turnsOpen=turns.length>0;
  function syncTurnsWrap(){
    if($('turns-wrap'))$('turns-wrap').hidden=!turnsOpen;
    if($('turns-toggle'))$('turns-toggle').textContent=turnsOpen?'Hide turns':'Turn log ('+turns.length+')';
  }
  if($('turns-toggle'))$('turns-toggle').onclick=function(){turnsOpen=!turnsOpen;syncTurnsWrap()};
  syncTurnsWrap();
  if(noteLive)startClock(true);
  function selectSpeaker(idx){
    curSpk=idx;
    document.querySelectorAll('#who button').forEach(function(x,j){x.setAttribute('aria-pressed',j===idx)});
  }
  function parsePrefixAndText(raw){
    var m=raw.match(/^(dr|doc|prov|provider|pt|patient|fm|fam|family|int|interpreter)\s*:\s*(.+)$/i);
    if(!m)return {speaker:curSpk,text:raw};
    var tag=m[1].toLowerCase();
    var spk=/^(dr|doc|prov)/.test(tag)?0:/^pt|patient/.test(tag)?1:/^(fm|fam|family)/.test(tag)?2:3;
    selectSpeaker(spk);
    return {speaker:spk,text:m[2].trim()};
  }
  function ins(s){var a=pad.selectionStart||pad.value.length;pad.value=pad.value.slice(0,a)+s+pad.value.slice(pad.selectionEnd||a);pad.focus();pad.selectionStart=pad.selectionEnd=a+s.length;sv()}
  function spot(){
    var rawAll=turns.map(function(x){return x.t}).join(' ')+' '+pad.value;
    var t=rawAll.toLowerCase(),seen={},box=$('sp');box.innerHTML='';
    Object.keys(TERMS).forEach(function(k){TERMS[k].forEach(function(x){var key=x[0].toLowerCase();if(seen[key]||t.indexOf(key)<0)return;seen[key]=1;box.appendChild(el('span','spt',x[0]+' · '+x[1]))})});
    if(!box.children.length)box.innerHTML='<span class="sb">Terms appear here as you work.</span>';
    var nBox=$('radar-nums');
    if(nBox){
      var hits=rawAll.match(/\b(?:\d+(?:\.\d+)?\s*(?:mg|ml|mcg|days?|weeks?|months?|hours?|am|pm|%)|\d{1,2}:\d{2}|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)\b/gi)||[];
      var seenN={};nBox.innerHTML='';
      hits.forEach(function(h){var k=h.toLowerCase();if(seenN[k])return;seenN[k]=1;nBox.appendChild(el('span','spt',h))});
      if(!nBox.children.length)nBox.innerHTML='<span class="sb">Dates, times, and numbers appear here.</span>';
    }
  }
  function sv(){try{localStorage.removeItem("vx-notes")}catch(e){}spot()}
  function rend(){
    var c=$('convo');c.innerHTML='';
    if(!turns.length)c.innerHTML='<p class="sb">No conversation yet. Type a line below.</p>';
    turns.forEach(function(t,i){
      var d=el('div','turn');d.dataset.r=t.r;var h=el('div','th');
      var rl=el('button','rl',RN[t.r]);rl.type='button';rl.onclick=function(){t.r=(t.r+1)%4;rend()};
      var x=el('button','x','×');x.type='button';x.onclick=function(){turns.splice(i,1);rend()};
      h.appendChild(rl);h.appendChild(el('span','ch pl',t.l));h.appendChild(el('span','ts',mmss(t.s)));h.appendChild(x);
      var p=el('p','',t.t);p.dir='auto';d.appendChild(h);d.appendChild(p);c.appendChild(d);
    });
    c.scrollTop=c.scrollHeight;$('smp').hidden=!turns.length;syncTurnsWrap();
    var pr=$('parts'),by={},lc={};pr.innerHTML='';turns.forEach(function(t){(by[t.r]=by[t.r]||{})[t.l]=1;lc[t.l]=(lc[t.l]||0)+1});
    Object.keys(by).sort().forEach(function(k){var r=el('div','prt');r.appendChild(el('b','',RN[k]));r.appendChild(el('span','',Object.keys(by[k]).join(', ')));pr.appendChild(r)});
    var lh=$('lh2');lh.innerHTML='';Object.keys(lc).forEach(function(k){lh.appendChild(el('span','spt',k+' · '+lc[k]))});
    var tc=$('tc');tc.innerHTML='';(TERMS[curLang]||[]).forEach(function(t){var b=el('button','',t[0]);b.type='button';b.onclick=function(){ins(t[0]+' ')};tc.appendChild(b)});
    spot();
  }
  RN.forEach(function(n,i){var b=el('button','bt ol sm',n);b.type='button';b.title='Shortcut: Alt+'+(i+1);b.setAttribute('aria-pressed',i===curSpk);b.onclick=function(){selectSpeaker(i)};$('who').appendChild(b)});
  (vxSettings.symbols&&vxSettings.symbols.length?vxSettings.symbols:VX_DEFAULT_SYMBOLS).forEach(function(s){var b=el('button','',s);b.type='button';b.onclick=function(){ins(s+' ')};$('sym').appendChild(b)});
  $('tf').onsubmit=function(e){e.preventDefault();var v=$('ti').value.trim();if(!v)return;startClock(false);var parsed=parsePrefixAndText(v);if(!parsed.text)return;turns.push({r:parsed.speaker,l:$('dl').options[$('dl').selectedIndex].text,t:parsed.text,s:sec,a:0});$('ti').value='';turnsOpen=true;syncTurnsWrap();rend();scheduleLiveCapture(320)};
  $('smc').onclick=function(){turns=[];syncTurnsWrap();rend();if(noteLive)scheduleLiveCapture(200)};
  pad.oninput=function(){if(pad.value.trim())startClock(false);sv();scheduleLiveCapture(1100)};$('cl').onclick=function(){pad.value='';sv()};
  $('cp').onclick=function(){copyText(this,turns.map(function(t){return '['+mmss(t.s)+'] '+RN[t.r]+' ('+t.l+'): '+t.t}).join('\n')+(pad.value?'\n\nMy notes:\n'+pad.value:''),'Copy all')};
  $('oc').onclick=function(){copyText(this,lastAiText||$('ob').textContent,'Copy result')};

  /* AI Note-Taker Flow (Gemini <-> Groq failover via /api/ops?resource=notes_ai, with local fallback) */
  function localFlowFallback(k){
    if(k==='label') return turns.length?turns.map(function(t){return '['+mmss(t.s)+'] '+RN[t.r]+' ('+t.l+'): '+t.t}).join('\n'):'No conversation lines yet.';
    if(k==='details'){
      var allTxt=[pad.value].concat(turns.map(function(t){return RN[t.r]+': '+t.t})).filter(Boolean).join('\n');
      if(!allTxt.trim()) return 'Add shorthand lines or session notes first to extract key details.';
      var nums=(allTxt.match(/\b(?:\d+(?:\.\d+)?\s*(?:mg|ml|mcg|days?|weeks?|months?|hours?|am|pm|%)|\d{1,2}:\d{2}|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)\b/gi)||[]);
      return '### Easy-to-Miss Details\n'+(nums.length?nums.slice(0,8).map(function(d){return '- **'+d+'**'}).join('\n'):'- No numbers or dates detected yet.')+(turns.length?'\n\n### Who Said What\n'+turns.slice(0,6).map(function(t){return '- **'+RN[t.r]+':** '+t.t}).join('\n'):'');
    }
    if(k==='tidy'){
      var raw=pad.value.trim();
      if(!raw) return 'Write a few shorthand notes above first.';
      return raw.replace(/\b(?:um+|uh+|er+|ah+)\b[\s,]*/gi,'').replace(/\s*→\s*/g,' leads to ').replace(/\s*↑\s*/g,' increased ').replace(/\s*↓\s*/g,' decreased ').replace(/\s*≠\s*/g,' differs from ').replace(/\s*✓\s*/g,' confirmed ').replace(/\s+/g,' ').replace(/([.!?])\s*/g,'$1\n');
    }
    if(k==='actions'){
      var lines=(turns.map(function(t){return t.t}).join('\n')+'\n'+pad.value).split(/\n+/).filter(Boolean);
      var picked=lines.filter(function(t){return /\b(follow|call|send|schedule|review|confirm|bring|check|book|ask|next|need|must|should|appointment)\b/i.test(t)});
      return (picked.length?picked:lines.slice(-3)).map(function(t,i){return (i+1)+'. '+t}).join('\n')||'No action items yet.';
    }
    if(k==='debrief') return 'Debrief prompts:\n- What went well?\n- Were there terms or moments needing follow-up?\n- Did any speaker need clarification?\n- Are there terminology updates to add?';
    var langs={};turns.forEach(function(t){langs[t.l]=1});
    return 'Session summary ('+turns.length+' turns · Languages: '+Object.keys(langs).join(', ')+'):\n'+(turns.length?turns.map(function(t){return '• '+RN[t.r]+': '+t.t}).join('\n'):'No turns recorded.');
  }
  async function runFlowAction(b,opts){
    var k=b.dataset.ai,label=b.textContent,quiet=Boolean(opts&&opts.quiet),seq=++flowSeq;
    if(!pad.value.trim()&&!turns.length){lastAiText=localFlowFallback(k);$('oh').textContent=label;$('ob').innerHTML=renderFlowMd(lastAiText);$('out').hidden=false;return}
    $('oh').textContent=label+(quiet?' · Updating live…':' · Flow AI');
    if(!quiet){
      $('ob').innerHTML='<div class="flow-thinking"><div class="flow-thinking-bar"><span class="flow-thinking-orb"></span><span>Detecting conversation terms &amp; key details…</span></div><div class="flow-skel"></div><div class="flow-skel"></div><div class="flow-skel"></div></div>';
    }
    $('out').hidden=false;
    var glossary=[];Object.keys(TERMS).forEach(function(langKey){(TERMS[langKey]||[]).forEach(function(row){glossary.push({term:row[0],translation:row[1]||''})})});
    var flowTurns=turns.map(function(t){return {speaker:RN[t.r],lang:t.l,text:t.t,ts:mmss(t.s)}});
    try{
      var res=await fetch('/api/ops?resource=notes_ai',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:k,notes:pad.value,turns:flowTurns,glossary:glossary.slice(0,40),locale:'en'})});
      var json=await res.json().catch(function(){return {}});
      if(seq!==flowSeq||currentPage!=='notes')return;
      if(!res.ok||typeof json.text!=='string') throw new Error(json.error||'fallback');
      var badge=json.provider&&json.provider!=='local-flow'?' · '+json.provider:'';
      lastAiText=json.text;
      $('oh').textContent=label+badge;$('ob').innerHTML=renderFlowMd(json.text);
    }catch(e){
      if(seq!==flowSeq||currentPage!=='notes')return;
      lastAiText=localFlowFallback(k);
      $('oh').textContent=label+' · Local flow';$('ob').innerHTML=renderFlowMd(lastAiText);
    }
    $('out').hidden=false;
  }
  document.querySelectorAll('[data-ai]').forEach(function(b){b.onclick=function(){void runFlowAction(b)}});
  function onNotesKey(e){
    if(e.altKey&&['1','2','3','4'].indexOf(e.key)>=0){e.preventDefault();selectSpeaker(Number(e.key)-1)}
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();var tidyBtn=document.querySelector('[data-ai="tidy"]');if(tidyBtn)void runFlowAction(tidyBtn)}
  }
  pad.addEventListener('keydown',onNotesKey);
  $('ti').addEventListener('keydown',onNotesKey);
  $('oa').onclick=function(){pad.value+=(pad.value?'\n\n':'')+(lastAiText||$('ob').textContent);sv()};
  if(!$('or')){
    var rep=document.createElement('button');rep.type='button';rep.id='or';rep.className='bt ol sm';rep.textContent='Replace shorthand';
    rep.onclick=function(){var txt=lastAiText||$('ob').textContent;if(txt){pad.value=txt;sv()}};
    var oaBtn=$('oa');if(oaBtn&&oaBtn.parentNode)oaBtn.parentNode.insertBefore(rep,oaBtn.nextSibling);
  }
  rend();
}

function initSettings(){
  var toastEl=$('set-toast'),toastText=$('set-toast-text'),toastTimer=0,saveTimer=0;
  function toast(msg){
    if(!toastEl)return;
    if(toastText)toastText.textContent=msg;
    toastEl.hidden=false;
    if(window.requestAnimationFrame)requestAnimationFrame(function(){toastEl.classList.add('on')});else toastEl.classList.add('on');
    if(toastTimer)clearTimeout(toastTimer);
    toastTimer=setTimeout(function(){toastEl.classList.remove('on');setTimeout(function(){try{toastEl.hidden=true}catch(e){}},300)},2600);
  }
  function markDirty(){
    vxSaveSettings(vxSettings);
    toast('Saving\u2026');
    if(saveTimer)clearTimeout(saveTimer);
    saveTimer=setTimeout(function(){toast('Preferences saved on this device')},450);
  }
  function bindText(id,key){var el=$(id);if(el)el.addEventListener('input',function(){vxSettings[key]=el.value;markDirty()})}
  function bindSelect(id,key){var el=$(id);if(el)el.addEventListener('change',function(){vxSettings[key]=el.value;markDirty()})}
  function bindToggle(id,key,after){var el=$(id);if(el)el.addEventListener('change',function(){vxSettings[key]=el.checked;if(after)after(el.checked);markDirty()})}

  /* Tabs */
  var tabs=document.querySelectorAll('.st-tab');
  var tablistEl=document.querySelector('.st-tabs'),thumb=null;
  if(tablistEl){thumb=document.createElement('span');thumb.className='st-thumb';thumb.setAttribute('aria-hidden','true');tablistEl.insertBefore(thumb,tablistEl.firstChild)}
  function moveThumb(instant){
    if(!thumb||!tablistEl)return;
    var act=tablistEl.querySelector('.st-tab[aria-selected="true"]');if(!act)return;
    var h=act.offsetHeight;if(!h)return;
    if(instant)thumb.style.transition='none';
    thumb.style.height=h+'px';thumb.style.transform='translateY('+act.offsetTop+'px)';thumb.classList.add('on');
    if(instant){void thumb.offsetHeight;thumb.style.transition=''}
  }
  function activateTab(name){
    tabs.forEach(function(t){
      var on=t.dataset.tab===name;
      t.setAttribute('aria-selected',on?'true':'false');
      if(on)t.removeAttribute('tabindex');else t.setAttribute('tabindex','-1');
      var p=$('panel-'+t.dataset.tab);if(p)p.hidden=!on;
    });
    moveThumb(false);
  }
  tabs.forEach(function(t){t.addEventListener('click',function(){activateTab(t.dataset.tab)})});
  var setQ=$('vx-set-q');if(setQ)setQ.addEventListener('input',function(){var q=setQ.value.toLowerCase();tabs.forEach(function(t){t.style.display=t.textContent.toLowerCase().indexOf(q)>-1?'':'none'})});
  var setX=$('vx-set-close');if(setX)setX.addEventListener('click',function(){closeSettings()});
  var setOv=$('vx-set-ov');if(setOv)setOv.addEventListener('click',function(e){if(e.target===setOv)closeSettings()});
  var tablist=document.querySelector('.st-tabs');
  if(tablist)tablist.addEventListener('keydown',function(e){
    if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft'&&e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    var list=[].slice.call(tabs),i=list.indexOf(document.activeElement);if(i<0)return;
    var n=(i+((e.key==='ArrowRight'||e.key==='ArrowDown')?1:-1)+list.length)%list.length;
    activateTab(list[n].dataset.tab);list[n].focus();e.preventDefault();
  });
  moveThumb(true);
  var fq0=$('vx-set-q');if(fq0)fq0.focus();
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){moveThumb(true)});
  if(!window.__vxTabResize){window.__vxTabResize=true;window.addEventListener('resize',function(){moveThumb(false)})}

  /* Profile & credentials */
  bindText('set-name','name');
  bindText('set-bio','bio');
  bindText('set-dialect','dialect');
  bindSelect('set-native','nativeA');
  bindSelect('set-active','activeB');
  bindSelect('set-passive','passiveC');
  document.querySelectorAll('[data-spec]').forEach(function(b){b.addEventListener('click',function(){
    var sp=b.dataset.spec,arr=(vxSettings.specialties||[]).slice(),i=arr.indexOf(sp);
    if(i>-1)arr.splice(i,1);else arr.push(sp);
    vxSettings.specialties=arr;b.setAttribute('aria-pressed',i>-1?'false':'true');markDirty();
  })});
  function ensureCerts(){if(!vxSettings.certs||!vxSettings.certs.length)vxSettings.certs=[{name:'CCHI',license:'',expiry:''}];return vxSettings.certs}
  var certBox=$('set-certs');
  if(certBox){
    var certEdit=function(e){
      var f=e.target.getAttribute&&e.target.getAttribute('data-cert-field');if(!f)return;
      var row=e.target.closest?e.target.closest('[data-cert]'):null;if(!row)return;
      ensureCerts()[+row.dataset.cert][f]=e.target.value;markDirty();
    };
    certBox.addEventListener('input',certEdit);
    certBox.addEventListener('change',certEdit);
    certBox.addEventListener('click',function(e){
      var rm=e.target.closest&&e.target.closest('[data-cert-rm]');if(!rm)return;
      ensureCerts().splice(+rm.dataset.certRm,1);
      if(!vxSettings.certs.length)vxSettings.certs=[{name:'CCHI',license:'',expiry:''}];
      vxSaveSettings(vxSettings);navigateTo('settings');toast('Preferences saved on this device');
    });
  }
  var certAdd=$('set-cert-add');
  if(certAdd)certAdd.addEventListener('click',function(){
    ensureCerts().push({name:'NBCMI',license:'',expiry:''});
    vxSaveSettings(vxSettings);navigateTo('settings');toast('Preferences saved on this device');
  });

  /* Audio & note taker defaults */
  function fillDevices(selId,kind,fallbackLabel,key){
    var sel=$(selId);if(!sel)return;
    var finish=function(list){
      var saved=vxSettings[key]||'';
      var html='<option value="">System default — '+fallbackLabel+'</option>';
      var n=0,found=false;
      (list||[]).filter(function(d){return d.kind===kind}).forEach(function(d){
        n++;var label=d.label||(fallbackLabel+' '+n);
        if(saved&&d.deviceId===saved)found=true;
        html+='<option value="'+esc(d.deviceId||'')+'"'+(saved&&d.deviceId===saved?' selected':'')+'>'+esc(label)+'</option>';
      });
      sel.innerHTML=html;
      if(saved&&!found)vxSettings[key]='';
    };
    if(navigator.mediaDevices&&navigator.mediaDevices.enumerateDevices){
      navigator.mediaDevices.enumerateDevices().then(function(list){
        finish(list);
        var note=$('set-device-note');
        if(note){var unnamed=(list||[]).some(function(d){return !d.label});note.textContent=unnamed?'Grant microphone or camera permission in Device check once to show device names.':''}
      }).catch(function(){finish([])});
    }else finish([]);
  }
  function loadDevices(){
    fillDevices('set-mic','audioinput','Microphone','mic');
    fillDevices('set-out','audiooutput','Output','out');
    fillDevices('set-cam','videoinput','Camera','cam');
  }
  loadDevices();
  var devRefresh=$('set-dev-refresh');if(devRefresh)devRefresh.addEventListener('click',loadDevices);
  if(!window.__vxDevListener&&navigator.mediaDevices&&navigator.mediaDevices.addEventListener){window.__vxDevListener=true;navigator.mediaDevices.addEventListener('devicechange',loadDevices)}
  bindSelect('set-mic','mic');
  bindSelect('set-out','out');
  bindSelect('set-cam','cam');
  bindSelect('set-stt','stt');
  bindToggle('set-radar-nums','radarNums');
  bindToggle('set-radar-dates','radarDates');
  bindToggle('set-radar-gloss','radarGloss');
  function curSyms(){return (vxSettings.symbols&&vxSettings.symbols.length)?vxSettings.symbols.slice():VX_DEFAULT_SYMBOLS.slice()}
  function renderSyms(){
    var box=$('set-syms');if(!box)return;box.innerHTML='';
    curSyms().forEach(function(sym,i){
      var chip=document.createElement('span');chip.className='st-sym';
      var label=document.createElement('span');label.textContent=sym;chip.appendChild(label);
      var rm=document.createElement('button');rm.type='button';rm.textContent='\u00d7';rm.setAttribute('aria-label','Remove symbol '+sym);rm.dataset.symRm=String(i);
      chip.appendChild(rm);box.appendChild(chip);
    });
  }
  renderSyms();
  var symBox=$('set-syms');
  if(symBox)symBox.addEventListener('click',function(e){
    var rm=e.target.closest&&e.target.closest('[data-sym-rm]');if(!rm)return;
    var arr=curSyms();arr.splice(+rm.dataset.symRm,1);
    vxSettings.symbols=arr;vxSaveSettings(vxSettings);renderSyms();toast('Preferences saved on this device');
  });
  var symAdd=$('set-sym-add'),symIn=$('set-sym-input');
  function addSym(){
    if(!symIn)return;var v=symIn.value.trim();if(!v)return;
    var arr=curSyms();if(arr.indexOf(v)===-1&&arr.length<24)arr.push(v);
    vxSettings.symbols=arr;symIn.value='';vxSaveSettings(vxSettings);renderSyms();toast('Preferences saved on this device');
  }
  if(symAdd)symAdd.addEventListener('click',addSym);
  if(symIn)symIn.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();addSym()}});

  /* Practice defaults */
  bindSelect('set-buffer','buffer');
  bindSelect('set-block','block');
  bindSelect('set-cancel','cancel');
  bindSelect('set-currency','currency');
  bindText('set-invoice','invoice');
  var tzSel=$('set-tz');
  if(tzSel)tzSel.addEventListener('change',function(){
    vxSettings.tz=tzSel.value;
    var n=$('set-tz-note');if(n)n.textContent=vxTzLabel(tzSel.value);
    markDirty();
  });

  /* Privacy & data */
  var eph=$('set-eph');
  if(eph)eph.addEventListener('change',function(){
    if(!eph.checked){
      eph.checked=true;vxSettings.ephemeral=true;
      var n=$('set-eph-note');if(n)n.textContent='Zero-retention stays on \u2014 session audio is never stored in VoxRelay.';
      toast('Zero-retention audio is always on');
    }else{vxSettings.ephemeral=true;markDirty()}
  });
  bindSelect('set-wipe','wipe');
  var clearBtn=$('set-clear');
  if(clearBtn)clearBtn.addEventListener('click',function(){
    vxSettings={};
    try{localStorage.removeItem(VXSET_KEY)}catch(e){}
    vxApplySettings();navigateTo('settings');
    var st2=$('set-status');if(st2)st2.textContent='Preferences cleared on this device.';
    toast('Preferences cleared on this device');
  });
  function csvEscape(v){var t=String(v==null?'':v);return /[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t}
  function download(name,text,type){
    var blob=new Blob([text],{type:type});var url=URL.createObjectURL(blob);
    var a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
    setTimeout(function(){URL.revokeObjectURL(url)},4000);
  }
  function exportStatus(msg){var n=$('set-export-status');if(n)n.textContent=msg}
  async function fetchJson(url){
    var r=await fetch(url,{credentials:'same-origin'});
    if(!r.ok)throw new Error('Request failed ('+r.status+')');
    return r.json();
  }
  async function exportGlossaries(fmt){
    exportStatus('Preparing glossary export\u2026');
    try{
      var json=await fetchJson('/api/terms');
      var rows=Array.isArray(json.data)?json.data:[];
      if(fmt==='json'){download('voxrelay-glossaries.json',JSON.stringify(rows,null,2),'application/json')}
      else{
        var lines=[['label','target_term','source_lang','target_lang'].join(',')];
        rows.forEach(function(t){lines.push([t.label,t.target_term,t.source_lang,t.target_lang].map(csvEscape).join(','))});
        download('voxrelay-glossaries.csv',lines.join('\n'),'text/csv');
      }
      exportStatus('Exported '+rows.length+' glossary term'+(rows.length===1?'':'s')+'.');
    }catch(err){exportStatus('Export failed \u2014 sign in and try again.')}
  }
  async function exportSessions(){
    exportStatus('Preparing session log\u2026');
    try{
      var json=await fetchJson('/api/assignments');
      var rows=Array.isArray(json.data)?json.data:[];
      var lines=[['ref','start_at','language_pair','duration_minutes','modality','status'].join(',')];
      rows.forEach(function(a){lines.push([a.ref,a.start_at,a.language_pair,a.duration_minutes,a.modality,a.status].map(csvEscape).join(','))});
      download('voxrelay-sessions.csv',lines.join('\n'),'text/csv');
      exportStatus('Exported '+rows.length+' session'+(rows.length===1?'':'s')+'.');
    }catch(err){exportStatus('Export failed \u2014 sign in and try again.')}
  }
  var egc=$('set-exp-gloss-csv');if(egc)egc.addEventListener('click',function(){exportGlossaries('csv')});
  var egj=$('set-exp-gloss-json');if(egj)egj.addEventListener('click',function(){exportGlossaries('json')});
  var esx=$('set-exp-sessions');if(esx)esx.addEventListener('click',function(){exportSessions()});
  function secStatus(msg){var n=$('set-sec-status');if(n)n.textContent=msg}
  var chpw=$('set-chpw');
  if(chpw)chpw.addEventListener('click',function(){
    if(window.parent!==window){window.parent.postMessage({type:'voxrelay-change-password'},window.location.origin);secStatus('Opening the secure password reset\u2026')}
    else secStatus('Open this from your signed-in workspace to change your password.');
  });
  var soo=$('set-signout-others');
  if(soo)soo.addEventListener('click',function(){
    if(window.parent!==window){window.parent.postMessage({type:'voxrelay-signout-others'},window.location.origin);secStatus('Signing out your other sessions\u2026')}
    else secStatus('Open this from your signed-in workspace to manage sessions.');
  });
  if(!window.__vxSecListener){
    window.__vxSecListener=true;
    window.addEventListener('message',function(ev){
      if(ev.source!==window.parent||ev.origin!==window.location.origin||!ev.data||ev.data.type!=='voxrelay-security-result')return;
      if(ev.data.action!=='signout-others')return;
      secStatus(ev.data.ok?'Other sessions signed out. This session stays signed in.':'Could not sign out other sessions \u2014 please try again.');
    });
  }

  /* Notifications & ergonomics */
  bindToggle('set-remind','remind');
  bindToggle('set-devprompt','devPrompt');
  bindSelect('set-padsize','padSize');
  bindSelect('set-padlh','padLh');
  bindToggle('set-rm','reduceMotion',function(){vxApplySettings()});
  var ps=$('set-padsize');if(ps)ps.addEventListener('change',function(){vxApplySettings()});
  var pl=$('set-padlh');if(pl)pl.addEventListener('change',function(){vxApplySettings()});
}

function applySettingsToNotes(){
  try{
    var dl=$('dl');
    if(dl&&vxSettings.stt&&vxSettings.stt!=='auto'){
      for(var i=0;i<dl.options.length;i++){if(dl.options[i].value===vxSettings.stt){dl.selectedIndex=i;break}}
    }
    var nums=$('radar-sec-nums'),gloss=$('radar-sec-gloss');
    if(nums)nums.hidden=!(vxSettings.radarNums!==false||vxSettings.radarDates!==false);
    if(gloss)gloss.hidden=vxSettings.radarGloss===false;
    if(window.__vxWipeTimer){clearTimeout(window.__vxWipeTimer);window.__vxWipeTimer=null}
    var mins=vxSettings.wipe==='15'?15:vxSettings.wipe==='30'?30:0;
    var pad=$('pad');
    if(mins>0&&pad&&!pad.__vxWipeBound){
      pad.__vxWipeBound=true;
      var arm=function(){
        if(window.__vxWipeTimer)clearTimeout(window.__vxWipeTimer);
        window.__vxWipeTimer=setTimeout(function(){
          try{pad.value='';turns=[];var smc=$('smc');if(smc)smc.click()}catch(e){}
        },mins*60000);
      };
      pad.addEventListener('input',arm);
      arm();
    }
  }catch(e){}
}

function maybeDevicePrompt(){
  try{
    if(!vxSettings.devPrompt)return;
    var h=location.hash.replace('#','');if(h&&h!=='overview')return;
    var today=new Date().toISOString().slice(0,10);
    if(localStorage.getItem('vx-devprompt')===today)return;
    localStorage.setItem('vx-devprompt',today);
    navigateTo('device');
  }catch(e){}
}

/* Slide-in Drawer (Log New Independent Session & Privacy Help) */
var DR=$('dr'),OV=$('ov'),pendingAssignmentCreation=null;
var VR_CREATE_KEY='voxrelay:assignment-create-key',VR_ICS_KEYS='voxrelay:ics-import-keys';
function vrDigest(payload){
  var h1=0x811c9dc5,h2=0x9e3779b9;
  for(var i=0;i<payload.length;i++){
    var ch=payload.charCodeAt(i);
    h1=Math.imul(h1^ch,0x01000193)>>>0;
    h2=Math.imul(h2^(ch+i),0x85ebca6b)>>>0;
  }
  return h1.toString(16).padStart(8,'0')+h2.toString(16).padStart(8,'0')+'-'+payload.length;
}
function vrGetCreateKey(payload){
  var digest=vrDigest(payload);
  try{
    var raw=window.sessionStorage.getItem(VR_CREATE_KEY);
    if(raw){var saved=JSON.parse(raw);if(saved&&saved.digest===digest&&typeof saved.key==='string'&&saved.key)return saved.key;}
  }catch(_){}
  var key=crypto.randomUUID();
  try{window.sessionStorage.setItem(VR_CREATE_KEY,JSON.stringify({digest:digest,key:key}));}catch(_){}
  return key;
}
function vrClearCreateKey(){try{window.sessionStorage.removeItem(VR_CREATE_KEY);}catch(_){}}
function vrReadIcsKeys(){
  try{
    var raw=window.sessionStorage.getItem(VR_ICS_KEYS);
    if(!raw)return {};
    var parsed=JSON.parse(raw);
    return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{};
  }catch(_){return {};}
}
function vrGetIcsKey(payload){
  var digest=vrDigest(payload),map=vrReadIcsKeys();
  if(typeof map[digest]==='string'&&map[digest])return map[digest];
  var key=crypto.randomUUID();
  map[digest]=key;
  try{window.sessionStorage.setItem(VR_ICS_KEYS,JSON.stringify(map));}catch(_){}
  return key;
}
function vrClearIcsKey(payload){
  var digest=vrDigest(payload),map=vrReadIcsKeys();
  if(!(digest in map))return;
  delete map[digest];
  try{
    if(!Object.keys(map).length)window.sessionStorage.removeItem(VR_ICS_KEYS);
    else window.sessionStorage.setItem(VR_ICS_KEYS,JSON.stringify(map));
  }catch(_){}
}
function openDrawer(kind){
  if(kind==='log'){
    DR.innerHTML='<button type="button" class="x" data-x aria-label="Close">✕</button><h2>Create an assignment</h2><p class="sb" style="margin:0 0 20px">Add timing and language details only. Do not enter patient or client identifiers.</p>'+
      '<form id="log-form">'+
        '<div class="f"><label for="lf-lang">Language pair</label><input id="lf-lang" required maxlength="64" placeholder="e.g. English ↔ Urdu"></div>'+
        '<div class="f"><label for="lf-start">Start date and time</label><input id="lf-start" type="datetime-local" required></div>'+
        '<div class="f"><label for="lf-dur">Duration (minutes)</label><input id="lf-dur" type="number" min="1" max="1440" step="1" required value="45"></div>'+
        '<div class="f"><label for="lf-mode">Modality</label><select id="lf-mode"><option value="video_remote">Video remote</option><option value="over_the_phone">Phone</option><option value="onsite">On site</option><option value="scheduled">Scheduled</option><option value="relay">Relay</option></select></div>'+
        '<button type="submit" class="bt clay">Save assignment</button><p id="log-status" class="sb" role="status"></p>'+
      '</form>';
    DR.classList.add('on');OV.classList.add('on');vxEnhanceSelects(DR);
    if(vxSettings.activeB&&vxSettings.passiveC)$('lf-lang').value=vxSettings.activeB+' \u2194 '+vxSettings.passiveC;else if(vxSettings.activeB)$('lf-lang').value=vxSettings.activeB;
    $('log-form').onsubmit=async function(e){
      e.preventDefault();var form=this,button=form.querySelector('button[type=submit]'),status=$('log-status'),start=new Date($('lf-start').value);
      if(Number.isNaN(start.getTime())){status.textContent='Please enter a valid start time.';return}
      button.disabled=true;status.textContent='Saving…';
      try{
        var payload=JSON.stringify({start_at:start.toISOString(),duration_minutes:Number($('lf-dur').value),language_pair:$('lf-lang').value.trim(),modality:$('lf-mode').value,time_zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});
        if(!pendingAssignmentCreation||pendingAssignmentCreation.payload!==payload)pendingAssignmentCreation={payload:payload,key:vrGetCreateKey(payload)};
        var response=await fetch('/api/assignments',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Idempotency-Key':pendingAssignmentCreation.key},body:payload});
        var json=await response.json().catch(function(){return {}});
        if(!response.ok)throw new Error(json.error||'Unable to save assignment.');
        pendingAssignmentCreation=null;vrClearCreateKey();status.textContent='Assignment saved.';form.reset();
        if(currentPage==='overview'||currentPage==='sessions')loadSessions();
      }catch(err){status.textContent=err.message||'Could not confirm creation. Retry with the same details.'}finally{button.disabled=false}
    };
    return;
  }
  DR.innerHTML='<button type="button" class="x" data-x aria-label="Close">✕</button><h2>Privacy &amp; help</h2><p class="sb">Some tools remain previews; assignments and terminology are connected to your account.</p>'+
    '<div class="ni"><div><b>Example data</b><small>Rates and some tools are examples. Assignments and terminology use your account.</small></div></div>'+
    '<div class="ni"><div><b>Notes</b><small>The shorthand pad is stored in this browser. Do not enter sensitive information. Dictation is unavailable; typed notes remain on this browser.</small></div></div>';
  DR.classList.add('on');OV.classList.add('on');
}
function closeAll(){vxddClose();DR.classList.remove('on');OV.classList.remove('on');pal(false)}

document.addEventListener('click',function(e){
  if(e.target.closest('.side-toggle')){vxToggleSide();return}
  if(e.target.closest('.side-close')){document.body.classList.remove('open');return}
  if(e.target.closest('#signout-btn')){if(window.parent!==window)window.parent.postMessage({type:'voxrelay-signout'},location.origin);return}
  var navBtn=e.target.closest('.nv[data-r]');if(navBtn){e.preventDefault();navigateTo(navBtn.dataset.r);return}
  var d=e.target.closest('[data-d]');if(d){e.preventDefault();openDrawer(d.dataset.d);return}
  var g=e.target.closest('[data-go]');if(g){e.preventDefault();navigateTo(g.dataset.go);return}
  if(e.target.closest('[data-x]')||e.target===OV){closeAll();return}
  var thb=e.target.closest('#vx-theme-btn');if(thb){var nowLight=document.documentElement.getAttribute('data-vx-theme')==='light';if(nowLight){document.documentElement.removeAttribute('data-vx-theme');try{localStorage.setItem('vx-theme','dark');}catch(err){}}else{document.documentElement.setAttribute('data-vx-theme','light');try{localStorage.setItem('vx-theme','light');}catch(err){}}thb.setAttribute('aria-pressed',String(!nowLight));thb.setAttribute('aria-label',nowLight?'Switch to dark theme':'Switch to light theme');return}
  if(e.target.closest('#kb')){pal(true);return}
});
$('burger').onclick=function(){document.body.classList.toggle('open')};

var PL=[['Overview','overview','Page'],['My sessions','sessions','Page'],['Schedule & rates','rates','Page'],['Terminology','terminology','Page'],['Device check','device','Page'],['Private notes','notes','Page'],['Settings','settings','Page'],['Log a session','drawer:log','Action'],['Privacy & help','drawer:sup','Drawer']];
function pal(o){$('pal').classList.toggle('on',o);if(o){OV.classList.add('on');$('pi').value='';pf('');setTimeout(function(){$('pi').focus()},50)}else if(!DR.classList.contains('on'))OV.classList.remove('on')}
function pf(q){var pl=$('pl');pl.replaceChildren();PL.filter(function(x){return x[0].toLowerCase().indexOf(q.toLowerCase())>-1}).forEach(function(x,i){var a=document.createElement('a');if(!i)a.className='on';a.dataset.p=x[1];a.append(document.createTextNode(x[0]),Object.assign(document.createElement('span'),{textContent:x[2]}));pl.appendChild(a);})}
function goPal(t){var v=t.dataset.p;pal(false);if(v.indexOf('drawer:')===0)openDrawer(v.split(':')[1]);else navigateTo(v)}
$('pi').oninput=function(){pf(this.value)};
$('pi').onkeydown=function(e){if(e.key==='Enter'){var a=$('pl').querySelector('a');if(a)goPal(a)}};
$('pl').onclick=function(e){var a=e.target.closest('a');if(a)goPal(a)};
document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(document.querySelector('.vx-set-ov'))closeSettings();else{closeAll();document.body.classList.remove('open')}}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();pal(true)}});
if(window.self===window.top){window.location.replace('/login');}
var vxBooted=false;
function vxBoot(pass){
  if(vxBooted)return;vxBooted=true;
  if(pass){navigateTo(routeHash());maybeDevicePrompt();if(window.parent!==window)window.parent.postMessage({type:'voxrelay-ready'},window.location.origin);return}
  var pg0=$('pg');if(pg0)pg0.innerHTML='<div class="gd"><section class="cd c12"><h2>Sign-in required</h2><p class="sb">Please sign in to open your interpreter workspace.</p><p><a class="bt" href="/login?returnTo=%2Fapp">Sign in</a></p></section></div>';
}
window.addEventListener('message',function(ev){if(ev.source!==window.parent||ev.origin!==window.location.origin||!ev.data||ev.data.type!=='voxrelay-user')return;signedInEmail=typeof ev.data.email==='string'?ev.data.email:signedInEmail;signedInRole=typeof ev.data.roleLabel==='string'?ev.data.roleLabel:signedInRole;renderSidebar();vxBoot(true)});
function routeHash(){var h=location.hash.slice(1);return ({assignments:'sessions',availability:'rates','device-check':'device','ai-note-taker':'notes'})[h]||h||'overview'}
window.addEventListener('hashchange',function(){var h=routeHash();if(vxBooted&&P[h]&&h!==currentPage)navigateTo(h)});
if(window.parent===window){vxBoot(true)}else{
  if(typeof fetch==='function'){fetch('/api/auth',{credentials:'include'}).then(function(r){if(!r.ok){vxBoot(true);return null}return r.json()}).then(function(d){if(d&&(d.authenticated||d.user))vxBoot(true);else if(d&&d.authenticated===false)vxBoot(false);else if(d)vxBoot(true)}).catch(function(){vxBoot(true)})}
  setTimeout(function(){vxBoot(true)},1500);
}
