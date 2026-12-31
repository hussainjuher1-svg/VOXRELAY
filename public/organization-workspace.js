(function(){
if(window.self===window.top){window.location.replace('/login');return;}
var own=function(o,k){return Object.prototype.hasOwnProperty.call(o,k)};
var I={ov:'<path d="M4 11l8-7 8 7v9H4z"/>',as:'<rect x="5" y="4" width="14" height="16" rx="3"/><path d="M9 9h6M9 13h6"/>',in:'<circle cx="9" cy="9" r="3"/><path d="M3 19c0-3 3-5 6-5s6 2 6 5M16 7a3 3 0 0 1 0 6M18 19c0-2-1-3.5-3-4.3"/>',av:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',ru:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>',tm:'<circle cx="12" cy="8" r="3.2"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>',ac:'<path d="M3 12h4l3-7 4 14 3-7h4"/>'};
var NAV=[['overview','Overview','ov'],['assignments','Assignments','as'],['interpreters','Interpreters','in'],['availability','Availability','av'],'Organization',['rules','Rules','ru'],['team','Team','tm'],['activity','Activity','ac']];
var DAYS=[[1,'Mon'],[2,'Tue'],[3,'Wed'],[4,'Thu'],[5,'Fri']];
var DAY_FULL={1:'Monday',2:'Tuesday',3:'Wednesday',4:'Thursday',5:'Friday',6:'Saturday',7:'Sunday'};
var MOD_LABELS={video_remote:'Video',over_the_phone:'Phone',onsite:'On site',scheduled:'Scheduled',relay:'Relay'};
var ROLE_LABELS={owner:'Owner',admin:'Admin',coordinator:'Coordinator',interpreter:'Interpreter'};
var DEFAULT_RULES={version:0,ai_note_taker:false,recording_allowed:false,require_briefing_ack:true,identifier_check:true,verified_only:true};
var $=function(x){return document.getElementById(x)};
try{var vt=localStorage.getItem('vx-theme');if(vt==='light'||vt==='dark')document.documentElement.setAttribute('data-vx-theme',vt);}catch(e){}
try{if(localStorage.getItem('vx-side')==='collapsed')document.documentElement.setAttribute('data-vx-side','collapsed')}catch(e){}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function safeUrl(v){
  var s=String(v||'').trim();
  if(!s||/[\x00-\x1f\x7f]/.test(s)||s.indexOf('//')===0)return '';
  try{
    var u=new URL(s,window.location.origin);
    if(u.protocol!=='https:'&&u.protocol!=='http:')return '';
    if(u.origin!==window.location.origin||u.pathname!=='/login')return '';
    return u.href;
  }catch(e){return ''}
}
function initialsOf(name,email){var src=String(name||String(email||'').split('@')[0]||'VR').trim();var p=src.split(/\s+/).filter(Boolean);var chars=function(x){return Array.from(x)};return (p.length>=2?chars(p[0])[0]+chars(p[p.length-1])[0]:chars(src).slice(0,2).join('')).toUpperCase()}
function shortRole(r){var k=String(r||'').toLowerCase();return own(ROLE_LABELS,k)?ROLE_LABELS[k]:String(r||'Member')}
function statusMeta(row){
  var st=String(row.status||'scheduled');
  var hasBriefing=String(row.briefing||'').trim().length>0;
  if(st==='ready'||st==='completed')return {key:'ok',label:st==='completed'?'Completed':'Confirmed'};
  if(st==='in_progress')return {key:'ok',label:'In progress'};
  if(st==='offered')return {key:'wr',label:'Awaiting reply'};
  if(st==='preparation_required'||(!hasBriefing&&st!=='cancelled'))return {key:'bd',label:'Needs briefing'};
  if(st==='cancelled')return {key:'dfd',label:'Cancelled'};
  if(st==='rescheduled')return {key:'wr',label:'Rescheduled'};
  return {key:'ok',label:'Scheduled'};
}
function formatWhen(iso){
  var d=new Date(iso);
  if(Number.isNaN(d.getTime()))return {top:'TBD',bot:'--:--',full:'Unscheduled'};
  var now=new Date();
  var tom=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  var same=function(a,b){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate()};
  var top=same(d,now)?'Today':same(d,tom)?'Tomorrow':d.toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
  var bot=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:false});
  return {top:top,bot:bot,full:top+' '+bot};
}
function isToday(iso){
  var d=new Date(iso);
  if(Number.isNaN(d.getTime()))return false;
  var n=new Date();
  return d.getFullYear()===n.getFullYear()&&d.getMonth()===n.getMonth()&&d.getDate()===n.getDate();
}
function ic(k,c,t){return '<span class="pc"><i style="background:var(--'+c+')"><svg viewBox="0 0 24 24">'+I[k]+'</svg></i>'+t+'</span>'}
function api(path,opts){
  var cfg=Object.assign({credentials:'same-origin',headers:{}},opts||{});
  if(cfg.body&&typeof cfg.body!=='string'){cfg.body=JSON.stringify(cfg.body);cfg.headers['Content-Type']='application/json';}
  return fetch(path,cfg).then(function(r){
    return r.json().catch(function(){return {};}).then(function(body){
      if(!r.ok){var err=new Error(body&&body.error?body.error:('Request failed ('+r.status+')'));err.status=r.status;throw err;}
      return body;
    });
  });
}

var STATE={
  loading:true,
  error:null,
  errorStatus:0,
  org:null,
  viewer:{id:'',email:'',full_name:'',role:''},
  permissions:{canCreateAssignments:false,canEditRules:false,canManageTeam:false,canViewAudit:false},
  assignments:[],
  roster:[],
  availability:[],
  rules:Object.assign({},DEFAULT_RULES),
  team:[],
  invitations:[],
  audit:[],
  coverage:[],
  attention:[]
};
var hostEmail='';
var activeFilter='all';
var drawerSeq=0;
var lastTrigger=null;
var rulesWriteChain=Promise.resolve();
var toastEl=null;
var toastTimer=null;
function clearWorkspaceState(errMsg,status){
  STATE={
    loading:false,
    error:errMsg||null,
    errorStatus:status||0,
    org:null,
    viewer:{id:'',email:'',full_name:'',role:''},
    permissions:{canCreateAssignments:false,canEditRules:false,canManageTeam:false,canViewAudit:false},
    assignments:[],
    roster:[],
    availability:[],
    rules:Object.assign({},DEFAULT_RULES),
    team:[],
    invitations:[],
    audit:[],
    coverage:[],
    attention:[]
  };
  hostEmail='';
  if(DR){DR.classList.remove('on');DR.innerHTML='';}
  if(OV)OV.classList.remove('on');
  var palEl=$('pal');if(palEl)palEl.classList.remove('on');
}
function handleAuthLoss(err){
  if(err&&(err.status===401||err.status===403)){
    clearWorkspaceState(err.message||'Session expired. Please sign in again.',err.status);
    route();
    if(err.status===401&&window.parent!==window){
      try{window.parent.postMessage({type:'voxrelay-auth-expired'},window.location.origin)}catch(e){}
    }
    return true;
  }
  return false;
}
function toast(msg,isErr){
  if(!toastEl){toastEl=document.createElement('div');toastEl.className='toast';toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');document.body.appendChild(toastEl);}
  toastEl.textContent=msg;
  toastEl.className='toast on'+(isErr?' err':'');
  if(toastTimer)clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){toastEl.classList.remove('on')},4200);
}
function vxSideCollapsed(){return document.documentElement.getAttribute('data-vx-side')==='collapsed'}
function vxSideSync(){var c=vxSideCollapsed(),b=$('vx-side-toggle');if(b){b.setAttribute('aria-expanded',c?'false':'true');b.setAttribute('aria-label',c?'Expand sidebar':'Collapse sidebar');var t=b.querySelector('.nv-tx');if(t)t.textContent=c?'Expand':'Collapse'}document.querySelectorAll('[data-r]').forEach(function(el){if(c)el.title=el.textContent.trim().replace(/\s*\d+$/,'');else el.removeAttribute('title')})}
function vxToggleSide(){if(vxSideCollapsed()){document.documentElement.removeAttribute('data-vx-side');try{localStorage.setItem('vx-side','open')}catch(e){}}else{document.documentElement.setAttribute('data-vx-side','collapsed');try{localStorage.setItem('vx-side','collapsed')}catch(e){}}vxSideSync()}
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

function renderSide(){
  var orgName=STATE.org&&STATE.org.name?STATE.org.name:'Organization';
  var orgInit=orgName.trim().charAt(0).toUpperCase()||'O';
  var viewerName=STATE.viewer.full_name||String(STATE.viewer.email||hostEmail||'Member').split('@')[0];
  var viewerEmail=STATE.viewer.email||hostEmail||'';
  var roleTxt=STATE.viewer.role?shortRole(STATE.viewer.role):'Organization';
  var counts={
    assignments:STATE.assignments.length,
    interpreters:STATE.roster.length,
    team:STATE.team.length+STATE.invitations.length
  };
  $('side').innerHTML=
    '<div class="lg">\u201c Vox<b>Relay</b></div>'+
    '<div class="org"><i>'+esc(orgInit)+'</i><div><b>'+esc(orgName)+'</b><span>'+esc(roleTxt)+' \u00b7 '+esc(viewerName)+'</span></div></div>'+
    NAV.map(function(n){
      if(typeof n==='string')return '<div class="gl">'+esc(n)+'</div>';
      var ct=counts[n[0]];
      return '<a class="nv" href="#'+n[0]+'" data-r="'+n[0]+'"><svg viewBox="0 0 24 24">'+I[n[2]]+'</svg>'+esc(n[1])+(ct?'<span class="ct">'+esc(ct)+'</span>':'')+'</a>';
    }).join('')+
    '<button type="button" class="side-toggle" id="vx-side-toggle" aria-expanded="true" aria-label="Collapse sidebar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 6l-6 6 6 6M19 6l-6 6 6 6"/></svg><span class="nv-tx">Collapse</span></button>'+'<div class="me"><div class="av">'+esc(initialsOf(viewerName,viewerEmail))+'</div><div><b>'+esc(viewerName)+'</b><span id="who-email">'+esc(viewerEmail)+'</span>'+(window.parent!==window?'<button id="signout-btn" type="button">Sign out</button>':'')+'</div></div>';
  vxSideSync();
  var b=$('signout-btn');
  if(b)b.addEventListener('click',function(){b.disabled=true;clearWorkspaceState('Signing out\u2026',0);route();if(window.parent!==window)window.parent.postMessage({type:'voxrelay-signout'},window.location.origin)});
}
function rosterById(id){for(var i=0;i<STATE.roster.length;i++){if(STATE.roster[i].id===id)return STATE.roster[i]}return null}
function actorName(actorId){
  if(!actorId)return 'System';
  for(var i=0;i<STATE.team.length;i++){if(STATE.team[i].user_id===actorId)return STATE.team[i].display_name}
  if(STATE.viewer.id&&STATE.viewer.id===actorId)return STATE.viewer.full_name||'You';
  return 'Member '+String(actorId).slice(0,6);
}
function ar(a){
  var w=formatWhen(a.start_at);
  var r=a.roster_id?rosterById(a.roster_id):null;
  var whoName=r?r.display_name:'Unassigned';
  var whoInit=r?(r.initials||initialsOf(r.display_name)):(a.roster_id?'IN':'—');
  var st=statusMeta(a);
  var title=a.category||a.ref||'Assignment';
  var mod=own(MOD_LABELS,a.modality)?MOD_LABELS[a.modality]:(a.modality||'Video');
  return '<div class="rw cl" data-edit-as="'+esc(a.id)+'" tabindex="0" role="button" aria-label="Open '+esc(title)+' briefing"><div class="tm"><small>'+esc(w.top)+'</small><b>'+esc(w.bot)+'</b></div><div class="ti"><b>'+esc(title)+'</b><small><span class="av xs">'+esc(whoInit)+'</span>'+esc(whoName)+' \u00b7 '+esc(a.language_pair||'\u2014')+' \u00b7 '+esc(mod)+'</small></div><span class="ch '+esc(st.key)+'">'+esc(st.label)+'</span></div>';
}
function cvr(c){
  var n=Number(c.needed)||0,f=Number(c.available)||0,m=Math.max(n,f,1),q='';
  for(var i=0;i<m;i++)q+='<i class="'+(i<n?(i<f?'':'miss'):'sp')+'"></i>';
  var sh=f<n;
  return '<div class="cv'+(sh?' gp':'')+'"><span>'+esc(c.language)+'</span><div class="sg">'+q+'</div><span class="st">'+(sh?(n-f)+' short':'Covered')+'</span></div>';
}
function statusView(){
  if(STATE.loading){
    return '<header class="ph"><h1 class="pt">Loading <em>workspace.</em></h1><p class="ps" style="margin:0">Connecting to your organization records\u2026</p></header><div class="cd"><p class="empty">Fetching live assignments, roster, availability, rules, and activity.</p></div>';
  }
  if(STATE.error){
    var hint=STATE.errorStatus===404?'Ask your platform administrator to assign this account to an active organization, then retry.':STATE.errorStatus===403?'Your account does not have coordinator or admin access to this organization desk.':STATE.errorStatus===401?'Sign in again to access live organization records.':'Check your connection and retry loading live organization records.';
    return '<header class="ph"><h1 class="pt">Workspace <em>unavailable.</em></h1><p class="ps" style="margin:0">'+esc(STATE.error)+'</p></header><div class="errb"><p style="margin:0 0 16px">'+esc(hint)+'</p><button class="bt sm" type="button" data-retry>Retry</button></div>';
  }
  return null;
}
function renderRulesPreview(v){
  var pvt=$('pvt');
  if(!pvt)return;
  var rows=[
    ['AI note taker: ',v.ai_note_taker?'allowed':'not allowed'],
    ['Recording: ',v.recording_allowed?'allowed':'off'],
    ['Briefing: ',v.require_briefing_ack?'you must confirm before the session':'optional'],
    ['Identifier check: ',v.identifier_check?'warning enabled':'off'],
    ['Verified roster: ',v.verified_only?'required':'all interpreters allowed']
  ];
  pvt.replaceChildren();
  rows.forEach(function(r){var p=document.createElement('p');p.append(document.createTextNode(r[0]),Object.assign(document.createElement('b'),{textContent:r[1]}));pvt.appendChild(p);});
  var foot=document.createElement('p');foot.style.cssText='opacity:.6;margin-top:14px;font-size:13px';
  foot.textContent=v.version?'Policy version v'+v.version+' \u00b7 shown to interpreters before every session.':'Default policy \u00b7 save a change to record version 1.';
  pvt.appendChild(foot);
}
function formatAuditEntry(ev){
  var meta=ev.metadata||{};
  var actor=actorName(ev.actor_id);
  var t=String(ev.type||'event');
  var ref=ev.object_ref?' ('+ev.object_ref+')':'';
  var msg;
  if(t==='rules_updated')msg=actor+' updated governance rules'+(ev.policy_version?' to v'+ev.policy_version:'')+'.';
  else if(t==='assignment_created')msg=actor+' created assignment '+String(ev.object_ref||'')+'.';
  else if(t==='briefing_updated')msg=actor+' updated the briefing for '+String(ev.object_ref||'')+'.';
  else if(t==='interpreter_invited')msg=actor+' invited an interpreter to the roster.';
  else if(t==='interpreter_added')msg=actor+' added an interpreter to the roster.';
  else if(t==='interpreter_updated')msg=actor+' updated an interpreter profile'+(meta.credentials_status?' ('+meta.credentials_status+')':'')+'.';
  else if(t==='availability_updated')msg=actor+' updated availability for '+(DAY_FULL[Number(meta.day_of_week)]||'a day')+' ('+String(meta.status||'updated')+').';
  else if(t==='member_invited')msg=actor+' invited a team member as '+shortRole(meta.role)+'.';
  else if(t==='member_role_updated')msg=actor+' changed a team member role to '+shortRole(meta.role)+'.';
  else if(t==='invitation_revoked')msg=actor+' revoked a pending invitation.';
  else if(t==='access_request_approved')msg=actor+' approved organization access'+ref+'.';
  else if(t==='invite_signup')msg=actor+' completed workspace onboarding.';
  else msg=actor+' recorded '+t.replace(/_/g,' ')+ref+'.';
  return {when:formatWhen(ev.created_at).full,text:msg};
}

var P={
overview:function(){
  var orgName=STATE.org&&STATE.org.name?STATE.org.name:'your desk';
  var activeAs=STATE.assignments.filter(function(a){return a.status!=='cancelled'&&a.status!=='completed'});
  var todayAs=activeAs.filter(function(a){return isToday(a.start_at)});
  var briefingCount=activeAs.filter(function(a){return !String(a.briefing||'').trim()||a.status==='preparation_required'||a.status==='offered'}).length;
  var readyCount=STATE.roster.filter(function(r){return r.availability_status==='available'}).length;
  var shownToday=(todayAs.length?todayAs:activeAs).slice(0,3);
  var r=STATE.rules;
  var attHtml=STATE.attention.length
    ? STATE.attention.map(function(it){
        var act=it.kind==='missing_briefing'
          ? (STATE.permissions.canCreateAssignments?'<button class="bt sm" data-edit-as="'+esc(it.assignmentId)+'">Write briefing</button>':'<a class="bt ol sm" href="#assignments">View assignment</a>')
          : it.kind==='availability_gap'
            ? '<a class="bt ol sm" href="#availability">Open availability</a>'
            : '<a class="bt ol sm" href="#team">Review</a>';
        return '<div class="ni"><div><b>'+esc(it.title)+'</b><small>'+esc(it.detail)+'</small></div>'+act+'</div>';
      }).join('')
    : '<p class="empty">Everything looks clear right now.</p>';
  var covHtml=STATE.coverage.length
    ? STATE.coverage.map(cvr).join('')+'<div class="lgd"><span><i></i>Covered</span><span><i class="sp"></i>Spare</span><span><i class="miss"></i>Short</span></div>'
    : '<p class="empty">Add interpreters and upcoming assignments to see weekly language coverage.</p>';
  var todayHtml=shownToday.length
    ? shownToday.map(ar).join('')
    : '<p class="empty">No upcoming assignments yet.'+(STATE.permissions.canCreateAssignments?' Create your first assignment to send a briefing.':'')+'</p>';
  return '<header class="ph"><h1 class="pt">Good morning, <em>'+esc(orgName)+'.</em></h1><p class="lead">Today you have '+ic('as','sky','<b data-n="'+todayAs.length+'">'+todayAs.length+'</b> session'+(todayAs.length===1?'':'s'))+', '+ic('ru','peach','<b data-n="'+briefingCount+'">'+briefingCount+'</b> briefing'+(briefingCount===1?'':'s'))+' to confirm and '+ic('in','butter','<b data-n="'+readyCount+'">'+readyCount+'</b> interpreter'+(readyCount===1?'':'s'))+' ready to work.</p></header>'+
   '<div class="gd">'+
   '<section class="cd c7"><div class="ch2"><div><h2>'+(todayAs.length?'Today':'Upcoming')+'</h2><p class="sb">Sessions your interpreters are preparing for.</p></div><a class="bt ol sm" href="#assignments">All assignments</a></div>'+todayHtml+'</section>'+
   '<section class="cd c5"><div class="ch2"><div><h2>Language coverage</h2><p class="sb">Interpreters free against sessions needed this week.</p></div></div>'+covHtml+'</section>'+
   '<section class="cd c7 t-bu"><div class="ch2"><div><h2>Needs attention</h2><p class="sb">'+(STATE.attention.length?STATE.attention.length+' item'+(STATE.attention.length===1?'':'s')+' to look at.':'No urgent blockers.')+'</p></div></div>'+attHtml+'</section>'+
   '<section class="cd c5 t-lav"><div class="ch2"><div><h2>Rules in force</h2><p class="sb">What interpreters see before every session.</p></div><a class="bt ol sm" href="#rules">'+(STATE.permissions.canEditRules?'Edit':'View')+'</a></div>'+
   '<div class="ni"><span>AI note taker</span><span class="ch pl">'+(r.ai_note_taker?'On':'Off')+'</span></div>'+
   '<div class="ni"><span>Recording</span><span class="ch pl">'+(r.recording_allowed?'On':'Off')+'</span></div>'+
   '<div class="ni"><span>Briefing acknowledgement</span><span class="ch pl">'+(r.require_briefing_ack?'Required':'Optional')+'</span></div>'+
   '</section></div>';
},
assignments:function(){
  var body=STATE.assignments.length
    ? STATE.assignments.map(function(a){return '<div data-s="'+esc(statusMeta(a).key)+'">'+ar(a)+'</div>'}).join('')
    : '<p class="empty">No assignments scheduled for this organization yet.</p>';
  return '<header class="ph"><h1 class="pt">Your <em>assignments.</em></h1><p class="ps" style="margin:0">A briefing travels with every session, so your interpreter walks in prepared. No identifiers, ever.</p></header>'+
   '<div class="fl" id="fl">'+[['all','All'],['bd','Needs briefing'],['wr','Awaiting'],['ok','Confirmed'],['dfd','Cancelled']].map(function(f,i){return '<button aria-pressed="'+(i===0)+'" data-f="'+f[0]+'">'+f[1]+'</button>'}).join('')+'</div>'+
   '<div class="cd" id="al">'+body+'</div>';
},
interpreters:function(){
  var tones=['sky','lav','peach','butter'];
  var body=STATE.roster.length
    ? '<div class="gr3">'+STATE.roster.map(function(x,i){
        var avail=x.availability_status==='available'?['ok','Available today']:x.availability_status==='on_assignment'?['wr','On assignment']:['pl','Off today'];
        var credLabel=x.credentials_status==='verified'?'Verified credentials':x.credentials_status==='unverified'?'Unverified credentials':'Verification pending';
        var pairs=(x.language_pairs||[]).map(function(l){return '<span>'+esc(l)+'</span>'}).join('');
        var verifyBtn=STATE.permissions.canManageTeam&&x.credentials_status!=='verified'
          ? '<button class="bt ol sm" type="button" data-verify="'+esc(x.id)+'">Verify</button>'
          : '';
        var sendBtn=STATE.permissions.canCreateAssignments
          ? '<button class="bt ol sm" type="button" data-d="as" data-w="'+esc(x.id)+'">Send briefing</button>'
          : '';
        return '<div class="cd ic2 hv"><div style="display:flex;justify-content:space-between;align-items:center"><span class="av" style="background:var(--'+tones[i%tones.length]+')">'+esc(x.initials||initialsOf(x.display_name,x.email))+'</span><span class="ch '+avail[0]+'">'+avail[1]+'</span></div><h3>'+esc(x.display_name)+'</h3><div class="pr">'+(pairs||'<span>No languages set</span>')+'</div><span class="mn" style="margin:0">'+esc(credLabel)+(x.status==='invited'?' \u00b7 Invited':'')+'</span><div class="acts">'+sendBtn+verifyBtn+'</div></div>';
      }).join('')+'</div>'
    : '<div class="cd"><p class="empty">No interpreters on your roster yet.'+(STATE.permissions.canCreateAssignments?' Use Invite interpreter to add your first interpreter.':'')+'</p></div>';
  return '<header class="ph"><h1 class="pt">Your <em>interpreters.</em></h1><p class="ps" style="margin:0">The people you work with, their language pairs and their availability today.</p></header>'+body;
},
availability:function(){
  if(!STATE.roster.length){
    return '<header class="ph"><h1 class="pt">Your <em>availability.</em></h1><p class="ps" style="margin:0">When each interpreter is free this week. Gaps are marked, so you see problems before a session does.</p></header><div class="cd"><p class="empty">Add interpreters to your roster to manage weekly availability slots.</p></div>';
  }
  var slotMap={};
  STATE.availability.forEach(function(s){slotMap[s.roster_id+':'+s.day_of_week]=s});
  var gaps=[];
  var rows=STATE.roster.map(function(r){
    var cells=DAYS.map(function(d){
      var s=slotMap[r.id+':'+d[0]];
      var st=s?s.status:'off';
      var label=st==='gap'?'Gap':st==='available'?(s.window_label||'Available'):'Off';
      if(st==='gap')gaps.push(r.display_name+' ('+DAY_FULL[d[0]]+')');
      var cls='sl'+(st==='off'?' off':st==='gap'?' gp':'');
      if(STATE.permissions.canCreateAssignments){
        return '<button type="button" class="'+cls+'" data-slot-r="'+esc(r.id)+'" data-slot-d="'+d[0]+'" aria-label="Edit '+esc(r.display_name)+' '+d[1]+' availability">'+esc(label)+'</button>';
      }
      return '<span class="'+cls+'">'+esc(label)+'</span>';
    }).join('');
    return '<b><span class="av">'+esc(r.initials||initialsOf(r.display_name))+'</span>'+esc(r.display_name)+'</b>'+cells;
  }).join('');
  var gapNote=gaps.length
    ? '<p class="wn bad" style="margin-top:20px">Coverage gap'+(gaps.length===1?'':'s')+' marked: <b>'+esc(gaps.join(', '))+'</b>.</p>'
    : '<p class="wn" style="margin-top:20px">'+(STATE.permissions.canCreateAssignments?'Select any cell to update hours or mark a coverage gap.':'No coverage gaps marked this week.')+'</p>';
  return '<header class="ph"><h1 class="pt">Your <em>availability.</em></h1><p class="ps" style="margin:0">When each interpreter is free this week. Gaps are marked, so you see problems before a session does.</p></header><div class="cd"><div class="avg"><span></span>'+DAYS.map(function(d){return '<span class="h">'+d[1]+'</span>'}).join('')+rows+'</div>'+gapNote+'</div>';
},
rules:function(){
  var R=[
    ['ai_note_taker','AI note taker with patient information','Interpreters can use the optional note taker only when this is on.'],
    ['recording_allowed','Recording of sessions','Allow audio or video recording. VoxRelay never records on its own.'],
    ['require_briefing_ack','Require briefing acknowledgement','The interpreter confirms they have read the briefing before the session.'],
    ['identifier_check','Identifier check on briefings','Warn when a briefing looks like it contains names, dates of birth or ID numbers.'],
    ['verified_only','Verified interpreters only','Block assignment offers to interpreters whose credentials are not verified.']
  ];
  var orgName=STATE.org&&STATE.org.name?STATE.org.name:'Your organization';
  var ro=STATE.permissions.canEditRules?'':' disabled';
  var roNote=STATE.permissions.canEditRules?'':'<p class="wn" style="margin-top:16px">Only organization owners and admins can change governance rules.</p>';
  return '<header class="ph"><h1 class="pt">Your <em>rules.</em></h1><p class="ps" style="margin:0">Set them once. Interpreters see them before every session, and every change is logged.</p></header><div class="gd"><div class="cd c7">'+R.map(function(r){var on=Boolean(STATE.rules[r[0]]);return '<div class="rr"><div><b>'+esc(r[1])+'</b><small>'+esc(r[2])+'</small></div><label class="tg"><input type="checkbox" role="switch" data-k="'+r[0]+'" aria-label="'+esc(r[1])+'"'+(on?' checked':'')+ro+'><span></span></label></div>'}).join('')+roNote+'</div><div class="pv c5"><p class="mn">What interpreters see</p><p style="font-family:var(--serif);font-size:24px;margin:0 0 14px;color:#fff">'+esc(orgName)+'</p><div id="pvt"></div></div></div>';
},
team:function(){
  var canManage=STATE.permissions.canManageTeam;
  var membersHtml=STATE.team.length
    ? STATE.team.map(function(t){
        var ctrl=(canManage&&t.role!=='owner')
          ? '<select class="sel" data-role-id="'+esc(t.id)+'" data-prev-role="'+esc(t.role)+'" aria-label="Role for '+esc(t.display_name)+'">'+['admin','coordinator','interpreter'].map(function(r){return '<option value="'+r+'"'+(r===t.role?' selected':'')+'>'+shortRole(r)+'</option>'}).join('')+'</select>'
          : '<span class="ch pl">'+esc(shortRole(t.role))+'</span>';
        return '<div class="rw"><div class="who"><span class="av">'+esc(t.initials||initialsOf(t.display_name,t.email))+'</span><div><b>'+esc(t.display_name)+'</b><small>'+esc(t.email||shortRole(t.role))+'</small></div></div>'+ctrl+'</div>';
      }).join('')
    : '<p class="empty">No active members found.</p>';
  var invHtml='';
  if(canManage&&STATE.invitations.length){
    invHtml='<p class="subhead">Pending invitations</p><div class="cd tb">'+STATE.invitations.map(function(inv){
      return '<div class="rw"><div class="who"><span class="av">'+esc(initialsOf('',inv.email))+'</span><div><b>'+esc(inv.email)+'</b><small>'+esc(shortRole(inv.role))+' \u00b7 Expires '+esc(formatWhen(inv.expires_at).full)+'</small></div></div><button class="bt ol sm" type="button" data-revoke="'+esc(inv.id)+'">Revoke</button></div>';
    }).join('')+'</div>';
  }
  return '<header class="ph"><h1 class="pt">Your <em>team.</em></h1><p class="ps" style="margin:0">Who can write briefings, approve assignments and see activity.</p></header><div class="cd tb">'+membersHtml+'</div>'+invHtml;
},
activity:function(){
  if(!STATE.permissions.canViewAudit){
    return '<header class="ph"><h1 class="pt">Recent <em>activity.</em></h1><p class="ps" style="margin:0">A plain record of who changed what, for your own audits.</p></header><div class="cd"><p class="empty">Audit history is visible to organization owners and admins.</p></div>';
  }
  var body=STATE.audit.length
    ? STATE.audit.map(function(ev){var f=formatAuditEntry(ev);return '<div class="lg2"><span class="mn">'+esc(f.when)+'</span><span>'+esc(f.text)+'</span></div>'}).join('')
    : '<p class="empty">No organization activity has been recorded yet.</p>';
  return '<header class="ph"><h1 class="pt">Recent <em>activity.</em></h1><p class="ps" style="margin:0">A plain record of who changed what, for your own audits.</p></header><div class="cd">'+body+'</div>';
}};

var T={
  overview:['Overview','New assignment','as','canCreateAssignments'],
  assignments:['Assignments','New assignment','as','canCreateAssignments'],
  interpreters:['Interpreters','Invite interpreter','iv','canCreateAssignments'],
  availability:['Availability'],
  rules:['Rules'],
  team:['Team','Invite member','tv','canManageTeam'],
  activity:['Activity']
};
var lastLoaderRoute=null;
function route(opts){vxddClose();if(!vxBooted)return;
  var preserveView=Boolean(opts&&opts.preserveView);
  var h=location.hash.slice(1);
  if(!own(P,h))h='overview';
  if(lastLoaderRoute!==null&&h!==lastLoaderRoute&&window.parent!==window){
    try{window.parent.postMessage({type:'voxrelay-loading-navigation',section:h==='overview'?'organization':h},location.origin)}catch(e){}
  }
  lastLoaderRoute=h;
  renderSide();
  var pg=$('pg');
  pg.className='up';
  var blocked=statusView();
  pg.innerHTML=blocked||P[h]();vxEnhanceSelects(pg);
  if(!blocked&&h==='assignments'&&activeFilter!=='all'){
    document.querySelectorAll('#fl button').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.f===activeFilter)});
    document.querySelectorAll('#al>div').forEach(function(r){r.hidden=r.dataset.s!==activeFilter});
  }
  pg.querySelectorAll('.up>*:not(.gd),.up .gd>*').forEach(function(c,i){c.style.setProperty('--i',i)});
  document.querySelectorAll('.nv').forEach(function(a){a.dataset.r===h?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  var orgLabel=STATE.org&&STATE.org.name?STATE.org.name:'Organization';
  $('bc').replaceChildren(document.createTextNode(orgLabel+' / '), Object.assign(document.createElement('b'), { textContent: T[h][0] }));
  var ta=$('ta');ta.replaceChildren();
  var kb=document.createElement('button');kb.className='kb';kb.id='kb';
  kb.append(document.createTextNode('Search '), Object.assign(document.createElement('span'), { textContent: 'or jump' }), Object.assign(document.createElement('kbd'), { textContent: 'Ctrl K' }));
  ta.appendChild(kb);
  var th=document.createElement('button');th.type='button';th.className='th';th.id='vx-theme-btn';th.setAttribute('aria-pressed',document.documentElement.getAttribute('data-vx-theme')==='light'?'true':'false');th.innerHTML='<svg class="ic-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l1.41 1.41M19.07 4.93l1.41 1.41"/></svg><svg class="ic-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg><span class="th-for-dark">Light</span><span class="th-for-light">Dark</span>';th.setAttribute('aria-label',document.documentElement.getAttribute('data-vx-theme')==='light'?'Switch to dark theme':'Switch to light theme');ta.appendChild(th);
  if(!blocked&&T[h][1]&&(!T[h][3]||STATE.permissions[T[h][3]])){
    var cta=document.createElement('button');cta.className='bt';cta.dataset.d=T[h][2];cta.textContent=T[h][1];ta.appendChild(cta);
  }
  document.title='VoxRelay \u00b7 '+T[h][0];
  if(!preserveView)window.scrollTo(0,0);
  if(!blocked&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    pg.querySelectorAll('[data-n]').forEach(function(e){var n=+e.dataset.n,s=null;function f(t){s=s||t;var p=Math.min(1,(t-s)/900);e.textContent=Math.round(n*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f)}e.textContent='0';requestAnimationFrame(f)});
  }
  if(!blocked&&h==='rules')bindRules();
}
function bindRules(){
  var switches=document.querySelectorAll('[data-k]');
  renderRulesPreview(STATE.rules);
  switches.forEach(function(sw){
    sw.onchange=function(){
      var key=sw.dataset.k;
      var nextVal=Boolean(sw.checked);
      var prevVal=Boolean(STATE.rules[key]);
      STATE.rules=Object.assign({},STATE.rules);
      STATE.rules[key]=nextVal;
      renderRulesPreview(STATE.rules);
      sw.disabled=true;
      var body={};
      body[key]=nextVal;
      rulesWriteChain=rulesWriteChain.then(function(){
        return api('/api/org?resource=rules',{method:'PATCH',body:body}).then(function(res){
          STATE.rules=res.data||STATE.rules;
          renderRulesPreview(STATE.rules);
          toast('Governance rules saved (v'+STATE.rules.version+').');
          loadWorkspace({silent:true});
        }).catch(function(err){
          if(handleAuthLoss(err))return;
          STATE.rules=Object.assign({},STATE.rules);
          STATE.rules[key]=prevVal;
          var curSw=document.querySelector('[data-k="'+key+'"]');
          if(curSw)curSw.checked=prevVal;
          renderRulesPreview(STATE.rules);
          toast(err.message||'Could not save governance rule.',true);
        }).finally(function(){
          var curSw=document.querySelector('[data-k="'+key+'"]');
          if(curSw)curSw.disabled=!STATE.permissions.canEditRules;
        });
      });
    };
  });
}
var DR=$('dr'),OV=$('ov');
if(DR){DR.setAttribute('role','dialog');DR.setAttribute('aria-modal','true');}
function fld(i,l,t,p,v){return '<div class="f"><label for="'+esc(i)+'">'+esc(l)+'</label><input id="'+esc(i)+'" type="'+esc(t||'text')+'" placeholder="'+esc(p||'')+'" value="'+esc(v||'')+'"></div>'}
function close(){vxddClose();drawerSeq++;DR.classList.remove('on');DR.innerHTML='';OV.classList.remove('on');pal(false);if(lastTrigger&&typeof lastTrigger.focus==='function'){try{lastTrigger.focus();}catch(e){}lastTrigger=null;}}
function setDrawerError(msg){var el=$('dr-err');if(el){el.textContent=msg||'';el.hidden=!msg}}
var PHI_PATTERNS=[
  /\b\d{3}-\d{2}-\d{4}\b/,
  /\b(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/,
  /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/,
  /\b[A-Z]{0,3}\d{5,}\b/i,
  /[\u0660-\u0669\u09E6-\u09EF]{5,}/,
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /\b(?:Mr|Mrs|Ms|Mx|Dr|Prof)\.?\s+[A-Z\u00C0-\u024F][A-Za-z\u00C0-\u024F]+/
];
function bindBriefingWarning(inputEl,warnEl){
  warnEl.setAttribute('aria-live','polite');
  var base=STATE.rules.ai_note_taker?'AI note taker is enabled for your organization.':'AI note taker is off for this assignment.';
  function check(){
    if(!STATE.rules.identifier_check){warnEl.className='wn';warnEl.textContent=base;return;}
    var val=String(inputEl.value||'').slice(0,2000);
    var bad=PHI_PATTERNS.some(function(re){return re.test(val)});
    warnEl.className='wn'+(bad?' bad':'');
    warnEl.textContent=bad?'This looks like it may contain an identifier. Please remove names, dates of birth or ID numbers.':base;
  }
  inputEl.oninput=check;check();
}
function drawer(k,w){
  var html='';
  if(k==='as'){
    var opts='<option value="">Unassigned (add later)</option>'+STATE.roster.map(function(r){
      var label=r.display_name+(r.credentials_status!=='verified'?' ('+r.credentials_status+')':'');
      return '<option value="'+esc(r.id)+'"'+(r.id===w?' selected':'')+'>'+esc(label)+'</option>';
    }).join('');
    var dflt=new Date(Date.now()+3600000);
    var pad=function(n){return String(n).padStart(2,'0')};
    var dfltVal=dflt.getFullYear()+'-'+pad(dflt.getMonth()+1)+'-'+pad(dflt.getDate())+'T'+pad(dflt.getHours())+':00';
    html='<h2>New assignment</h2><p class="sb" style="color:var(--mut);margin:0 0 22px">Write a short briefing. Please leave out patient or client identifiers.</p><p class="dr-err" id="dr-err" role="alert" hidden></p>'+
      '<div class="f"><label for="dl">Language pair</label><input id="dl" list="lg" placeholder="e.g. Arabic \u2194 English"></div>'+
      '<div class="f"><label for="dc">Session label</label><input id="dc" placeholder="e.g. Cardiology follow-up"></div>'+
      '<div class="f"><label for="di">Interpreter</label><select id="di">'+opts+'</select></div>'+
      '<div class="f"><label for="dd">Date and time</label><input id="dd" type="datetime-local" value="'+dfltVal+'"></div>'+
      '<div class="f"><label for="df">Format</label><select id="df"><option value="video_remote">Video</option><option value="over_the_phone">Phone</option><option value="onsite">On site</option></select></div>'+
      '<div class="f"><label for="db">Briefing</label><textarea id="db" placeholder="Context, topic and any terms to review"></textarea><p class="wn" id="dw"></p></div>'+
      '<button class="bt" id="dr-sub" type="button">Send briefing</button>';
  }else if(k==='iv'){
    var emailField=STATE.permissions.canManageTeam
      ? fld('e1','Work email (optional \u2014 sends invite)','email','name@example.com')
      : '';
    var credField=STATE.permissions.canManageTeam
      ? '<div class="f"><label for="e-cred">Credentials</label><select id="e-cred"><option value="pending">Pending verification</option><option value="verified">Verified</option><option value="unverified">Unverified</option></select></div>'
      : '';
    html='<h2>Invite interpreter</h2><p class="sb" style="color:var(--mut);margin:0 0 22px">They will see your rules before accepting.</p><p class="dr-err" id="dr-err" role="alert" hidden></p>'+
      fld('e0','Full name','text','e.g. Amira K.')+
      emailField+
      fld('e2','Language pairs','text','e.g. Arabic, English')+
      credField+
      '<div id="inv-out"></div>'+
      '<button class="bt" id="dr-sub" type="button">Save interpreter</button>';
  }else if(k==='tv'){
    html='<h2>Invite member</h2><p class="sb" style="color:var(--mut);margin:0 0 22px">Choose what they can do.</p><p class="dr-err" id="dr-err" role="alert" hidden></p>'+
      fld('e3','Work email','email','name@organization.org')+
      '<div class="f"><label for="e4">Role</label><select id="e4"><option value="admin">Admin</option><option value="coordinator" selected>Coordinator</option><option value="interpreter">Interpreter</option></select></div>'+
      '<div id="inv-out"></div>'+
      '<button class="bt" id="dr-sub" type="button">Send invite</button>';
  }
  var myDrawer=++drawerSeq;
  lastTrigger=document.activeElement;
  DR.innerHTML='<button class="x" data-x aria-label="Close">\u2715</button>'+html;
  DR.classList.add('on');OV.classList.add('on');vxEnhanceSelects(DR);
  var f=DR.querySelector('input,.vxdd-btn,textarea,select:not([data-vxdd])');
  if(f)setTimeout(function(){if(myDrawer===drawerSeq)f.focus()},350);
  if(k==='as'){
    bindBriefingWarning($('db'),$('dw'));
    $('dr-sub').onclick=function(){
      var pair=$('dl').value.trim();
      var rawDt=$('dd').value;
      if(!pair){setDrawerError('Enter a language pair.');return;}
      var dt=rawDt?new Date(rawDt):new Date(Date.now()+3600000);
      if(Number.isNaN(dt.getTime())){setDrawerError('Enter a valid date and time.');return;}
      var btn=$('dr-sub');btn.disabled=true;setDrawerError('');
      api('/api/org?resource=assignment',{method:'POST',body:{
        language_pair:pair,
        category:$('dc').value.trim(),
        roster_id:$('di').value||null,
        start_at:dt.toISOString(),
        duration_minutes:60,
        time_zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',
        modality:$('df').value,
        briefing:$('db').value.trim()
      }}).then(function(){
        if(myDrawer!==drawerSeq)return;
        close();toast('Assignment saved.');return loadWorkspace({silent:true});
      }).catch(function(err){
        if(handleAuthLoss(err)||myDrawer!==drawerSeq)return;
        setDrawerError(err.message||'Could not save assignment.');btn.disabled=false;
      });
    };
  }else if(k==='iv'){
    $('dr-sub').onclick=function(){
      var name=$('e0').value.trim();
      var email=$('e1')?$('e1').value.trim():'';
      var pairs=$('e2').value.trim();
      var creds=$('e-cred')?$('e-cred').value:undefined;
      if(!name){setDrawerError('Enter the interpreter name.');return;}
      var btn=$('dr-sub');btn.disabled=true;setDrawerError('');
      var payload={display_name:name,language_pairs:pairs};
      if(email)payload.email=email;
      if(creds)payload.credentials_status=creds;
      api('/api/org?resource=roster',{method:'POST',body:payload}).then(function(res){
        if(myDrawer!==drawerSeq)return;
        toast(email?'Interpreter invited.':'Interpreter added to roster.');
        loadWorkspace({silent:true});
        var url=safeUrl(res.inviteUrl);
        if(url&&!res.emailDispatched){
          var out=$('inv-out');
          out.innerHTML='<p class="wn" style="margin-bottom:8px">Share this invite link manually:</p><div class="invbox">'+esc(url)+'</div>';
          btn.disabled=false;btn.textContent='Done';btn.onclick=close;
        }else{
          close();
        }
      }).catch(function(err){
        if(handleAuthLoss(err)||myDrawer!==drawerSeq)return;
        setDrawerError(err.message||'Could not save interpreter.');btn.disabled=false;
      });
    };
  }else if(k==='tv'){
    $('dr-sub').onclick=function(){
      var email=$('e3').value.trim();
      if(!email){setDrawerError('Enter a work email address.');return;}
      var btn=$('dr-sub');btn.disabled=true;setDrawerError('');
      api('/api/org?resource=team_invite',{method:'POST',body:{email:email,role:$('e4').value}}).then(function(res){
        if(myDrawer!==drawerSeq)return;
        toast('Team invitation created.');
        loadWorkspace({silent:true});
        var url=safeUrl(res.inviteUrl);
        if(url&&!res.emailDispatched){
          var out=$('inv-out');
          out.innerHTML='<p class="wn" style="margin-bottom:8px">Share this invite link manually:</p><div class="invbox">'+esc(url)+'</div>';
          btn.disabled=false;btn.textContent='Done';btn.onclick=close;
        }else{
          close();
        }
      }).catch(function(err){
        if(handleAuthLoss(err)||myDrawer!==drawerSeq)return;
        setDrawerError(err.message||'Could not send invitation.');btn.disabled=false;
      });
    };
  }
}
function openAssignmentDrawer(id){
  var a=null;
  for(var i=0;i<STATE.assignments.length;i++){if(STATE.assignments[i].id===id){a=STATE.assignments[i];break;}}
  if(!a)return;
  var r=a.roster_id?rosterById(a.roster_id):null;
  var w=formatWhen(a.start_at);
  var st=statusMeta(a);
  var canEdit=STATE.permissions.canCreateAssignments;
  DR.innerHTML='<button class="x" data-x aria-label="Close">\u2715</button>'+
    '<h2>'+esc(a.category||a.ref||'Assignment')+'</h2>'+
    '<p class="sb" style="color:var(--mut);margin:0 0 18px">'+esc(w.full)+' \u00b7 '+esc(a.language_pair||'\u2014')+' \u00b7 '+esc(r?r.display_name:'Unassigned')+'</p>'+
    '<p style="margin:0 0 18px"><span class="ch '+esc(st.key)+'">'+esc(st.label)+'</span></p>'+
    '<p class="dr-err" id="dr-err" role="alert" hidden></p>'+
    '<div class="f"><label for="db">Briefing</label><textarea id="db"'+(canEdit?'':' disabled')+' placeholder="Context, topic and any terms to review">'+esc(a.briefing||'')+'</textarea><p class="wn" id="dw"></p></div>'+
    (canEdit?'<button class="bt" id="dr-sub" type="button">Save briefing</button>':'');
  DR.classList.add('on');OV.classList.add('on');
  bindBriefingWarning($('db'),$('dw'));
  if(canEdit){
    $('dr-sub').onclick=function(){
      var btn=$('dr-sub');btn.disabled=true;setDrawerError('');
      api('/api/org?resource=assignment',{method:'PATCH',body:{
        id:a.id,
        expected_updated_at:a.updated_at,
        briefing:$('db').value.trim()
      }}).then(function(){
        close();toast('Briefing updated.');return loadWorkspace({silent:true});
      }).catch(function(err){
        setDrawerError(err.message||'Could not update briefing.');btn.disabled=false;
      });
    };
  }
}
function openSlotDrawer(rosterId,dayNum){
  var r=rosterById(rosterId);
  if(!r)return;
  var cur=null;
  for(var i=0;i<STATE.availability.length;i++){if(STATE.availability[i].roster_id===rosterId&&Number(STATE.availability[i].day_of_week)===Number(dayNum)){cur=STATE.availability[i];break;}}
  var curSt=cur?cur.status:'off';
  var curLabel=cur&&cur.window_label?cur.window_label:'09\u201313';
  DR.innerHTML='<button class="x" data-x aria-label="Close">\u2715</button>'+
    '<h2>'+esc(r.display_name)+'</h2>'+
    '<p class="sb" style="color:var(--mut);margin:0 0 22px">'+esc(DAY_FULL[dayNum]||'Day')+' availability</p>'+
    '<p class="dr-err" id="dr-err" role="alert" hidden></p>'+
    '<div class="f"><label for="sl-st">Status</label><select id="sl-st">'+
      '<option value="available"'+(curSt==='available'?' selected':'')+'>Available</option>'+
      '<option value="off"'+(curSt==='off'?' selected':'')+'>Off</option>'+
      '<option value="gap"'+(curSt==='gap'?' selected':'')+'>Coverage gap</option>'+
    '</select></div>'+
    fld('sl-lb','Hours window (when available)','text','09\u201313',curLabel)+
    '<button class="bt" id="dr-sub" type="button">Save slot</button>';
  DR.classList.add('on');OV.classList.add('on');vxEnhanceSelects(DR);
  $('dr-sub').onclick=function(){
    var btn=$('dr-sub');btn.disabled=true;setDrawerError('');
    api('/api/org?resource=availability',{method:'POST',body:{
      roster_id:rosterId,
      day_of_week:Number(dayNum),
      status:$('sl-st').value,
      window_label:$('sl-lb').value.trim()
    }}).then(function(){
      close();toast('Availability updated.');return loadWorkspace({silent:true});
    }).catch(function(err){
      setDrawerError(err.message||'Could not update availability.');btn.disabled=false;
    });
  };
}

document.addEventListener('click',function(e){
  if(e.target.closest&&e.target.closest('.side-toggle')){vxToggleSide();return;}
  var tb=e.target.closest&&e.target.closest('#vx-theme-btn');
  if(tb){var cur=document.documentElement.getAttribute('data-vx-theme')==='light';var nx=cur?'dark':'light';document.documentElement.setAttribute('data-vx-theme',nx);try{localStorage.setItem('vx-theme',nx);}catch(err){}tb.setAttribute('aria-pressed',nx==='light'?'true':'false');tb.setAttribute('aria-label',nx==='light'?'Switch to dark theme':'Switch to light theme');return;}
  if(e.target.closest('[data-retry]')){loadWorkspace();return;}
  var ed=e.target.closest('[data-edit-as]');
  if(ed){openAssignmentDrawer(ed.dataset.editAs);return;}
  var slBtn=e.target.closest('[data-slot-r]');
  if(slBtn){openSlotDrawer(slBtn.dataset.slotR,slBtn.dataset.slotD);return;}
  var verBtn=e.target.closest('[data-verify]');
  if(verBtn){
    verBtn.disabled=true;
    api('/api/org?resource=roster',{method:'PATCH',body:{id:verBtn.dataset.verify,credentials_status:'verified',status:'active'}}).then(function(){
      toast('Interpreter verified.');return loadWorkspace({silent:true});
    }).catch(function(err){verBtn.disabled=false;toast(err.message||'Could not verify interpreter.',true)});
    return;
  }
  var revBtn=e.target.closest('[data-revoke]');
  if(revBtn){
    revBtn.disabled=true;
    api('/api/org?resource=invitation&id='+encodeURIComponent(revBtn.dataset.revoke),{method:'DELETE'}).then(function(){
      toast('Invitation revoked.');return loadWorkspace({silent:true});
    }).catch(function(err){revBtn.disabled=false;toast(err.message||'Could not revoke invitation.',true)});
    return;
  }
  var d=e.target.closest('[data-d]');
  if(d){drawer(d.dataset.d,d.dataset.w);return;}
  if(e.target.closest('[data-x]')||e.target===OV)close();
  var f=e.target.closest('#fl button');
  if(f){
    activeFilter=f.dataset.f||'all';
    document.querySelectorAll('#fl button').forEach(function(b){b.setAttribute('aria-pressed',b===f)});
    f.classList.remove('pop');void f.offsetWidth;f.classList.add('pop');
    document.querySelectorAll('#al>div').forEach(function(r){r.hidden=!(activeFilter==='all'||r.dataset.s===activeFilter)});
    return;
  }
  if(e.target.closest('#kb'))pal(true);
});
document.addEventListener('change',function(e){
  var sel=e.target.closest&&e.target.closest('[data-role-id]');
  if(!sel)return;
  var prev=sel.dataset.prevRole;
  var next=sel.value;
  sel.disabled=true;
  api('/api/org?resource=team_role',{method:'PATCH',body:{membership_id:sel.dataset.roleId,role:next}}).then(function(){
    sel.dataset.prevRole=next;
    toast('Team role updated.');
    return loadWorkspace({silent:true});
  }).catch(function(err){
    sel.value=prev;
    toast(err.message||'Could not update team role.',true);
  }).finally(function(){sel.disabled=false});
});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape')close();
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();pal(true);}
  if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-edit-as]')){e.preventDefault();openAssignmentDrawer(e.target.dataset.editAs);}
});
var PL=[['Overview','#overview','Page'],['Assignments','#assignments','Page'],['Interpreters','#interpreters','Page'],['Availability','#availability','Page'],['Rules','#rules','Page'],['Team','#team','Page'],['Activity','#activity','Page'],['New assignment','as','Action','canCreateAssignments'],['Invite interpreter','iv','Action','canCreateAssignments'],['Invite member','tv','Action','canManageTeam']];
function pal(o){$('pal').classList.toggle('on',o);if(o){OV.classList.add('on');$('pi').value='';pf('');setTimeout(function(){$('pi').focus()},50)}else if(!DR.classList.contains('on'))OV.classList.remove('on')}
function pf(q){
  var pl=$('pl');pl.replaceChildren();
  PL.filter(function(x){
    if(x[3]&&!STATE.permissions[x[3]])return false;
    return x[0].toLowerCase().indexOf(q.toLowerCase())>-1;
  }).forEach(function(x,i){
    var a=document.createElement('a');
    if(!i)a.className='on';
    a.dataset.p=x[1];
    a.append(document.createTextNode(x[0]),Object.assign(document.createElement('span'),{textContent:x[2]}));
    pl.appendChild(a);
  });
}
function go(t){var v=t.dataset.p;pal(false);if(v[0]==='#')location.hash=v;else{OV.classList.remove('on');drawer(v)}}
$('pi').oninput=function(){pf(this.value)};
$('pi').onkeydown=function(e){if(e.key==='Enter'){var a=$('pl').querySelector('a');if(a)go(a)}};
$('pl').onclick=function(e){var a=e.target.closest('a');if(a)go(a)};

var loadSeq=0;
function loadWorkspace(opts){
  var silent=Boolean(opts&&opts.silent);
  var mySeq=++loadSeq;
  if(!silent){STATE.loading=true;STATE.error=null;STATE.errorStatus=0;route();}
  if(typeof fetch!=='function'){
    STATE.loading=false;STATE.error='Network unavailable in this environment.';route();return Promise.resolve();
  }
  return api('/api/org?resource=workspace').then(function(data){
    if(mySeq!==loadSeq)return;
    STATE.loading=false;
    STATE.error=null;
    STATE.errorStatus=0;
    STATE.org=data.org||null;
    STATE.viewer=data.viewer||STATE.viewer;
    STATE.permissions=Object.assign({canCreateAssignments:false,canEditRules:false,canManageTeam:false,canViewAudit:false},data.permissions||{});
    STATE.assignments=Array.isArray(data.assignments)?data.assignments:[];
    STATE.roster=Array.isArray(data.roster)?data.roster:[];
    STATE.availability=Array.isArray(data.availability)?data.availability:[];
    var incomingRules=Object.assign({},DEFAULT_RULES,data.rules||{});
    var orgChanged=!STATE.org||!data.org||STATE.org.id!==data.org.id;
    if(!silent||orgChanged||Number(incomingRules.version||0)>=Number(STATE.rules.version||0)){
      STATE.rules=incomingRules;
    }
    STATE.team=Array.isArray(data.team)?data.team:[];
    STATE.invitations=Array.isArray(data.invitations)?data.invitations:[];
    STATE.audit=Array.isArray(data.audit)?data.audit:[];
    STATE.coverage=Array.isArray(data.coverage)?data.coverage:[];
    STATE.attention=Array.isArray(data.attention)?data.attention:[];
    route({preserveView:silent});
  }).catch(function(err){
    if(mySeq!==loadSeq)return;
    if(handleAuthLoss(err))return;
    STATE.loading=false;
    if(!silent){
      clearWorkspaceState(err&&err.message?err.message:'Unable to load organization workspace.',Number(err&&err.status||0));
      route();
    }
  });
}

var vxBooted=false;
function vxBoot(pass){
  if(vxBooted)return;vxBooted=true;
  if(pass){route();if(window.parent!==window)try{window.parent.postMessage({type:'voxrelay-ready'},window.location.origin)}catch(e){}loadWorkspace();return}
  var pg0=$('pg');if(pg0)pg0.innerHTML='<div class="gd"><section class="cd c12"><h2>Sign-in required</h2><p class="sb">Please sign in to open your organization workspace.</p><p><a class="bt" href="/login?returnTo=%2Fapp">Sign in</a></p></section></div>';
}
window.addEventListener('hashchange',route);
window.addEventListener('message',function(ev){
  if(ev.source!==window.parent||ev.origin!==window.location.origin||!ev.data)return;
  if(ev.data.type==='voxrelay-user'&&typeof ev.data.email==='string'&&ev.data.email){hostEmail=ev.data.email;var e=$('who-email');if(e&&!STATE.viewer.email)e.textContent=ev.data.email;vxBoot(true)}
  if(ev.data.type==='voxrelay-signout-failed'){toast('Sign-out failed. Please retry.',true);var sb=$('signout-btn');if(sb)sb.disabled=false;loadWorkspace();}
});
if(typeof fetch==='function'){fetch('/api/auth',{credentials:'include'}).then(function(r){if(!r.ok){vxBoot(true);return null}return r.json()}).then(function(d){if(d&&(d.authenticated||d.user||d.viewer||d.org))vxBoot(true);else if(d&&d.authenticated===false)vxBoot(false);else if(d)vxBoot(true)}).catch(function(){vxBoot(true)})}
setTimeout(function(){vxBoot(true)},1500);
})();
