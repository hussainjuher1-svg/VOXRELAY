if(window.self===window.top){window.location.replace('/login');throw new Error('Auth shell required');}
var NAV=[['overview','Overview'],['requests','Requests'],['interpreters','Interpreters'],['schedule','Schedule'],['Organization'],['team','Team'],['policies','Policies'],['billing','Billing'],['Help'],['support','Support']];
var LANGS='Afrikaans, Akan, Albanian, Amharic, Arabic, Armenian, ASL, Azerbaijani, Belarusian, Bengali, Bosnian, Bulgarian, Burmese, Cantonese, Catalan, Chin Hakha, Croatian, Czech, Dari, Danish, Dutch, English, Estonian, Farsi, Finnish, French, Fula, Georgian, German, Greek, Gujarati, Haitian Creole, Hausa, Hebrew, Hindi, Hmong, Hungarian, Icelandic, Igbo, Indonesian, Italian, Japanese, Karen, Kazakh, Khmer, Kinyarwanda, Kirundi, Korean, Kurdish Kurmanji, Kurdish Sorani, Lao, Latvian, Lingala, Lithuanian, Macedonian, Malay, Malayalam, Mandarin Chinese, Mandinka, Maori, Marathi, Mongolian, Nepali, Norwegian, Oromo, Pashto, Polish, Portuguese, Punjabi, Romanian, Russian, Samoan, Serbian, Shona, Sindhi, Sinhala, Slovak, Slovenian, Somali, Spanish, Swahili, Swedish, Tagalog, Tamil, Telugu, Thai, Tibetan, Tigrinya, Tongan, Turkish, Twi, Ukrainian, Urdu, Uzbek, Vietnamese, Wolof, Yoruba, Zulu'.split(', ');
document.getElementById('langs').innerHTML=LANGS.map(function(l){return '<option value="'+l+'">'}).join('');
var side=document.getElementById('side');
var whoEmail='admin@riverside-clinic.org';
var whoRole='Signed in · organization';
function renderSide(){
  side.innerHTML='<div class="logo">“ Vox<b>Relay</b></div>'+NAV.map(function(n){return n.length==1?'<div class="grp">'+n[0]+'</div>':'<a class="nav" href="#'+n[0]+'" data-r="'+n[0]+'"><i></i>'+n[1]+'</a>'}).join('')+'<div class="who"><span id="who-email"></span><small id="who-role"></small><button id="signout-btn" type="button">Sign out</button></div>';
  var _em=document.getElementById('who-email'); if(_em) _em.textContent=whoEmail;
  var _rl=document.getElementById('who-role'); if(_rl) _rl.textContent=whoRole;
  var sob=document.getElementById('signout-btn'); if(sob){sob.onclick=function(){try{parent.postMessage({type:'voxrelay-signout'},window.location.origin)}catch(e){}}}
}
renderSide();
function head(t,s){return '<h1 class="serif">'+t+'</h1><p class="lead">'+s+'</p>'}
function chip(t,k){return '<span class="chip '+(k||'')+'">'+t+'</span>'}
var REQ=[['Arabic ↔ English','Tomorrow, 09:30 · Video · Cardiology','Matched','ok'],['Bengali ↔ English','Tomorrow, 14:00 · Phone · Intake','Finding match','warn'],['French ↔ English','Fri, 11:15 · On site · Pediatrics','Draft',''],['Spanish ↔ English','Mon, 10:00 · Video · Radiology','Matched','ok']];
function reqRows(a){return a.map(function(r){return '<div class="row"><div><b>'+r[0]+'</b><br><span class="d">'+r[1]+'</span></div><div class="acts">'+chip(r[2],r[3])+'<button class="pill sm">Open</button></div></div>'}).join('')}
var P={
overview:function(){return head('Good morning, Riverside','A quick look at today. Everything else has its own page.')+
 '<div class="g3" style="margin-bottom:22px"><div class="card"><div class="n">6</div><div class="l">Open requests</div></div><div class="card"><div class="n">14</div><div class="l">Interpreters available today</div></div><div class="card"><div class="n">3</div><div class="l">Sessions in the next 24 hours</div></div></div>'+
 '<div class="card"><h2 class="serif">Next up</h2><p class="sub">Your coming sessions.</p>'+reqRows(REQ.slice(0,2))+'<div style="margin-top:16px;display:flex;gap:12px;flex-wrap:wrap"><a href="#new-request" class="pill go" style="text-decoration:none">New request</a><a href="#schedule" class="pill" style="text-decoration:none">See schedule</a></div></div>'},
requests:function(){return head('Requests','Ask for an interpreter and follow each request until it is matched.')+
 '<div class="bar"><button class="pill sm on">All</button><button class="pill sm">Open</button><button class="pill sm">Matched</button><button class="pill sm">Draft</button><a href="#new-request" class="pill go" style="margin-left:auto;text-decoration:none">New request</a></div><div class="card">'+reqRows(REQ)+'</div>'},
'new-request':function(){return head('New request','Choose the language pair first. We’ll look for interpreters who work in both.')+'<div class="card"><div class="form" style="padding:0;border:0;background:none"><div class="f"><label for="lf">From language</label><input id="lf" list="langs" placeholder="Search 100+ languages"></div><div class="f"><label for="lt">To language</label><input id="lt" list="langs" placeholder="Search 100+ languages"></div><div class="f"><label for="dt">Date</label><input id="dt" type="date"></div><div class="f"><label for="tm">Time</label><input id="tm" type="time"></div><div class="f full"><label>Format</label><div class="bar" style="margin:0"><button class="pill sm on">Video</button><button class="pill sm">Phone</button><button class="pill sm">On site</button></div></div><div class="f full"><label for="dp">Department</label><input id="dp" placeholder="e.g. Cardiology"></div><div class="f full" style="flex-direction:row;gap:12px"><button class="pill go">Send request</button><button class="pill">Save draft</button></div></div></div>'},
interpreters:function(){var I=[['AK','Amira K.','Arabic · English','Available today','ok'],['SR','Samira R.','Bengali · English','Available tomorrow','warn'],['LM','Luc M.','French · English','Available today','ok'],['CP','Carla P.','Spanish · English','Booked until Fri','']];
 return head('Interpreters','Verified interpreters, by language and availability.')+'<div class="bar"><button class="pill sm on">All languages</button><button class="pill sm">Arabic</button><button class="pill sm">Bengali</button><button class="pill sm">French</button><button class="pill sm">Spanish</button><input list="langs" placeholder="Search 100+ languages" aria-label="Search languages" style="max-width:240px;height:40px;border-radius:999px;font-size:14px"></div><div class="g2">'+
 I.map(function(i){return '<div class="card" style="display:flex;gap:16px;align-items:center"><div class="av">'+i[0]+'</div><div style="flex:1"><b>'+i[1]+'</b><br><span class="d" style="color:var(--muted);font-size:14px">'+i[2]+'</span><br>'+chip(i[3],i[4])+'</div><button class="pill sm">Request</button></div>'}).join('')+'</div>'},
schedule:function(){var D=[['Tomorrow',[REQ[0],REQ[1]]],['Friday',[REQ[2]]],['Monday',[REQ[3]]]];
 return head('Schedule','Booked sessions, by day.')+D.map(function(d){return '<div class="card"><h2 class="serif">'+d[0]+'</h2><p class="sub">'+d[1].length+' session'+(d[1].length>1?'s':'')+'</p>'+reqRows(d[1])+'</div>'}).join('')},
team:function(){var T=[['Dana W.','admin@riverside-clinic.org','Admin'],['Omar H.','scheduler@riverside-clinic.org','Scheduler'],['Lea B.','viewer@riverside-clinic.org','Viewer']];
 return head('Team','Who can book, approve and see sessions.')+'<div class="bar"><button class="pill go" style="margin-left:auto">Invite teammate</button></div><div class="card">'+T.map(function(t){return '<div class="row"><div><b>'+t[0]+'</b><br><span class="d">'+t[1]+'</span></div><div class="acts">'+chip(t[2])+'<button class="pill sm">Manage</button></div></div>'}).join('')+'</div>'},
policies:function(){var L=[['AI note taker with patient information','Interpreters see your rule before using it.',0],['Recording of sessions','Allow audio or video recording.',0],['Briefing before each session','Interpreters must read the briefing first.',1],['Verified interpreters only','Hide interpreters who are not verified.',1]];
 return head('Policies','Rules every interpreter sees before a session.')+'<div class="card">'+L.map(function(p){return '<div class="row"><div><b>'+p[0]+'</b><br><span class="d">'+p[1]+'</span></div><label class="tg acts"><input type="checkbox" role="switch" aria-label="'+p[0]+'"'+(p[2]?' checked':'')+'><span></span></label></div>'}).join('')+'</div>'},
billing:function(){return head('Billing','Usage and invoices for your organization.')+'<div class="g3" style="margin-bottom:22px"><div class="card"><div class="n">42</div><div class="l">Sessions this month</div></div><div class="card"><div class="n">31h</div><div class="l">Interpreting time</div></div><div class="card"><div class="n">Dec 31</div><div class="l">Next invoice</div></div></div><div class="card"><h2 class="serif">Invoices</h2><p class="sub">Download past invoices.</p>'+
 [['November 2026','Paid'],['October 2026','Paid'],['September 2026','Paid']].map(function(v){return '<div class="row"><div><b>'+v[0]+'</b></div><div class="acts">'+chip(v[1],'ok')+'<button class="pill sm">Download</button></div></div>'}).join('')+'</div>'},
support:function(){return head('Support','Questions about requests, interpreters or your account.')+'<div class="g2"><div class="card"><h2 class="serif">Talk to us</h2><p class="sub">We reply within one working day.</p><button class="pill go">Send a message</button></div><div class="card"><h2 class="serif">Common questions</h2><p class="sub">Quick answers.</p><div class="row"><b>How are interpreters verified?</b></div><div class="row"><b>Can I cancel a booking?</b></div><div class="row"><b>How do invites work?</b></div></div></div>'}
};
var app=document.getElementById('app');
function route(){
  var h=(location.hash||'#overview').slice(1);
  if(!P[h])h='overview';
  app.hidden=false;
  document.getElementById('page').innerHTML=P[h]();
  document.getElementById('crumb').textContent=h==='new-request'?'New request':h.charAt(0).toUpperCase()+h.slice(1);
  side.querySelectorAll('.nav').forEach(function(a){if(a.dataset.r===h||(h==='new-request'&&a.dataset.r==='requests'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);route();

/* toast */
var toastEl=document.createElement('div'); toastEl.className='toast'; toastEl.id='toast'; document.body.appendChild(toastEl);
var toastT=null;
function toast(msg){toastEl.textContent=msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(function(){toastEl.classList.remove('show');}, 2200);}

/* delegated actions */
document.addEventListener('click', function(e){
  var t=e.target;
  if(!t) return;
  if(t.matches && t.matches('button.pill') && !t.closest('form')){
    var txt=(t.textContent||'').trim();
    if(txt==='Open'){ toast('Sample request opened. (Demo workspace)'); return; }
    if(txt==='Request'){ toast('Request sent to interpreter. (Demo workspace)'); return; }
    if(txt==='Manage'){ toast('Team management opens here. (Demo workspace)'); return; }
    if(txt==='Download'){ toast('Invoice download will be available when billing is connected.'); return; }
    if(txt==='Send a message'){ toast('Support messaging will be available when connected.'); return; }
    if(txt==='Invite teammate'){ toast('Invite flow will be available when connected.'); return; }
    if(txt==='Send request'){ e.preventDefault(); toast('Request submitted. (Demo workspace)'); location.hash='#requests'; return; }
    if(txt==='Save draft'){ e.preventDefault(); toast('Draft saved. (Demo workspace)'); return; }
  }
});

/* search */
var searchInput=document.querySelector('.top input[aria-label="Search workspace"]');
if(searchInput){
  searchInput.addEventListener('keydown', function(e){
    if(e.key!=='Enter') return;
    var q=(searchInput.value||'').toLowerCase().trim(); if(!q) return;
    var map={overview:['overview','home'],requests:['request','booking','new'],interpreters:['interpreter','language','match'],schedule:['schedule','session','day'],team:['team','invite','member'],policies:['policy','rule','recording'],billing:['billing','invoice','usage'],support:['support','help','question']};
    for(var k in map){ if(map[k].some(function(w){return q.indexOf(w)>=0 || w.indexOf(q)>=0;})){ location.hash=k; return; } }
    toast('No matching section. Try requests, interpreters, schedule, team, policies, billing, or support.');
  });
}
document.addEventListener('keydown', function(e){ if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k'){ e.preventDefault(); if(searchInput) searchInput.focus(); } });

/* auth messages */
window.addEventListener('message', function(ev){
  if(ev.origin!==window.location.origin||ev.source!==window.parent) return;
  var d=ev&&ev.data; if(!d||d.type!=='voxrelay-user') return;
  if(d.email) whoEmail=d.email;
  if(d.roleLabel) whoRole=d.roleLabel;
  var em=document.getElementById('who-email'); var rl=document.getElementById('who-role');
  if(em) em.textContent=whoEmail;
  if(rl) rl.textContent=whoRole;
});
try{parent.postMessage({type:'voxrelay-ready'},window.location.origin)}catch(e){}
