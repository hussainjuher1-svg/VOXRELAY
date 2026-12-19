function safeReturnTo(raw){
  return typeof raw==='string' && /^\/(?!\/)/.test(raw) && raw.indexOf('\\')===-1 ? raw : '/app';
}
var R={
 interpreter:{h:'A little preparation.<em>More room for the human conversation.</em>',tag:'Your craft. Your judgment. Your workspace.',eb:'Your interpreting workspace',
  tabs:[['in','Sign in'],['up','Create account'],['fx','Forgot password']],
  foot:'Need an invite? <a href="#interpreter">Request access</a><br>Here for your team? <a href="#organization">Switch to organization</a>'},
 organization:{h:'The right interpreter.<em>Ready before the appointment.</em>',tag:'Your team. Your policies. Your interpreters.',eb:'Your organization’s workspace',
  tabs:[['up','Request access'],['in','Sign in']],
  foot:'Are you an interpreter? <a href="#interpreter">Switch to interpreter</a><br>Every request is reviewed. Approved teams receive a single-use invite link.'}
};
function fld(id,lab,ph,type,extra){return '<div class="f"><label for="'+id+'">'+lab+'</label><input id="'+id+'" type="'+(type||'text')+'" placeholder="'+(ph||'')+'"'+(extra||'')+'>'+'</div>'}
function sel(id,lab,o){return '<div class="f"><label for="'+id+'">'+lab+'</label><select id="'+id+'">'+o.map(function(x){return '<option>'+x+'</option>'}).join('')+'</select></div>'}
var role='interpreter',tab='in';
var busy=false;
function showMsg(kind,text){
  var m=document.getElementById('msg'); if(!m) return;
  m.className='msg show '+(kind==='error'?'err':'info');
  m.textContent=text;
}
function clearMsg(){var m=document.getElementById('msg'); if(m){m.className='msg';m.textContent='';}}
function setBusy(v){
  busy=v; var b=document.getElementById('go'); if(!b) return;
  b.disabled=v; b.textContent = v ? 'Please wait…' : currentLabel();
}
function currentLabel(){ return body().b; }
function val(id){var el=document.getElementById(id); return el?el.value.trim():'';}
function checked(id){var el=document.getElementById(id); return !!(el&&el.checked);}
function requestHostedSignIn(email,password,remember){
  if(!window.parent||window.parent===window) return Promise.resolve(null);
  return new Promise(function(resolve){
    var requestId=String(Date.now())+'-'+Math.random().toString(36).slice(2);
    var settled=false;
    var timer=window.setTimeout(function(){
      finish({handled:true,error:'Sign-in is taking too long. Please try again.'});
    },30000);
    function finish(result){
      if(settled) return;
      settled=true;
      window.clearTimeout(timer);
      window.removeEventListener('message',onMessage);
      resolve(result);
    }
    function onMessage(ev){
      if(ev.origin!==window.location.origin||ev.source!==window.parent) return;
      var d=ev.data;
      if(!d||d.type!=='voxrelay-auth-signin-result'||d.requestId!==requestId) return;
      finish({handled:d.handled===true,error:typeof d.error==='string'?d.error:''});
    }
    window.addEventListener('message',onMessage);
    try{
      window.parent.postMessage({
        type:'voxrelay-auth-signin-request',
        requestId:requestId,
        email:email,
        password:password,
        rememberMe:remember
      },window.location.origin);
    }catch(e){
      finish({handled:true,error:'Sign-in service is unavailable. Please try again.'});
    }
  });
}

function body(){
 var em=fld('em','Work email','you@domain.com','email',' autocomplete="email" required');
 if(tab==='in')return {t:role==='organization'?'Welcome back':'Welcome back',s:role==='organization'?'Sign in to manage requests and your team.':'Sign in to continue to your workspace.',
  f:em+fld('pw','Password','','password',' autocomplete="current-password" required')+'<label class="rem"><input type="checkbox" id="remember"> Remember me on this device</label>'+(role==='organization'?'<button type="button" class="sso" id="sso-btn">Sign in with your organization (SSO)</button>':''),b:'Sign in'};
 if(tab==='fx')return {t:'Reset your password',s:'We’ll email you a link to choose a new one.',f:em,b:'Send reset link'};
 if(role==='interpreter')return {t:'Create your account',s:'Set up your personal interpreting workspace.',
  f:fld('nm','Full name','Your name','text',' autocomplete="name" required')+em+fld('pw','Password','','password',' autocomplete="new-password" required')+'<p class="hint" style="margin:-8px 0 18px">Minimum 12 characters, breached passwords blocked.</p>',b:'Create account'};
 return {t:'Request access',s:'Tell us about your team. We review every request.',
  f:'<div class="g">'+fld('on','Organization name','e.g. Riverside Community Clinic','text',' autocomplete="organization" required')+em+'</div><div class="g">'+sel('ty','Type of organization',['Clinic or hospital','Language team','Agency','Court or public service'])+sel('vo','Interpreters you book each month',['1–10','11–50','51–200','200+'])+'</div>'+'<div class="g">'+fld('lg','Main languages you need','e.g. Arabic, French')+fld('co','Country / region','','text',' autocomplete="country-name"')+'</div><p class="hint" style="margin:-8px 0 18px">Just the main languages. You’ll choose exact language pairs for each request after sign-in.</p><div class="f"><label for="hw">How do you book interpreters today?</label><textarea id="hw" rows="3" placeholder="e.g. We call an agency, use a spreadsheet, or have staff interpreters"></textarea><p class="hint">Please leave out patient or client identifiers.</p></div><label class="rem"><input type="checkbox" id="org-consent" required> I consent to VoxRelay reviewing this organization access request under the Privacy Notice.</label>',b:'Submit access request'};
}

async function onSubmit(){
  if(busy) return;
  clearMsg();
  var email=val('em');
  var password=val('pw');
  var remember=checked('remember');
  try{
    if(tab==='fx'){
      if(!email){showMsg('error','Enter your work email first.'); return;}
      setBusy(true);
      var r=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({action:'forgot_password',email:email})});
      var d=await r.json().catch(function(){return{};});
      if(!r.ok){showMsg('error',d.error||'Unable to send reset link.');}
      else {showMsg('info',d.message||'If an account exists, a password reset link has been sent.');}
      return;
    }
    if(tab==='in'){
      if(!email||!password){showMsg('error','Enter your email and password.'); return;}
      setBusy(true);
      var hosted=await requestHostedSignIn(email,password,remember);
      if(hosted&&hosted.handled){
        if(hosted.error) showMsg('error',hosted.error);
        return;
      }
      var r=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({action:'signin',email:email,password:password,rememberMe:remember})});
      var d=await r.json().catch(function(){return{};});
      if(r.ok && d.requiresConfirmation){
        showMsg('info','Please confirm your email before signing in. Check your inbox and spam folder.');
        return;
      }
      if(!r.ok){
        showMsg('error',d.error||'Invalid email or password.');
        return;
      }
      try{ if(window.parent && window.parent!==window) window.parent.postMessage({type:'voxrelay-auth-success',user:d.user,role:role}, window.location.origin); }catch(e){}
      var params=new URLSearchParams(window.location.search);
      var returnTo=safeReturnTo(params.get('returnTo'));
      if(!(window.parent && window.parent!==window)) window.location.href = returnTo;
      return;
    }
    if(role==='interpreter' && tab==='up'){
      var fullName=val('nm');
      if(!fullName||!email||!password){showMsg('error','Please fill in your name, email, and password.'); return;}
      if(password.length<12){showMsg('error','Use at least 12 characters for your password.'); return;}
      setBusy(true);
      var r=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({action:'signup',email:email,password:password,fullName:fullName,rememberMe:remember})});
      var d=await r.json().catch(function(){return{};});
      if(!r.ok){showMsg('error',d.error||'Unable to create account.'); return;}
      if(d.requiresConfirmation){
        showMsg('info','Account created. Check your inbox to confirm your email before signing in.');
        return;
      }
      try{ if(window.parent && window.parent!==window) window.parent.postMessage({type:'voxrelay-auth-success',user:d.user,role:role}, window.location.origin); }catch(e){}
      var params=new URLSearchParams(window.location.search);
      var returnTo=safeReturnTo(params.get('returnTo'));
      if(!(window.parent && window.parent!==window)) window.location.href = returnTo;
      return;
    }
    if(role==='organization' && tab==='up'){
      var org=val('on');
      if(!org||!email){showMsg('error','Please enter your organization name and work email.'); return;}
      if(!checked('org-consent')){showMsg('error','Please confirm consent to submit your access request.'); return;}
      var type=val('ty'); var volume=val('vo'); var languages=val('lg'); var country=val('co'); var how=val('hw');
      setBusy(true);
      var r=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:org,email:email,audience:'organization',organization:org,country:country,languages:languages,message:('Type: '+type+'\nMonthly volume: '+volume+'\nHow they book today: '+(how||'Not specified')),consent:checked('org-consent'),locale:'en'})});
      var d=await r.json().catch(function(){return{};});
      if(!r.ok){showMsg('error',d.error||'Unable to submit request right now.'); return;}
      showMsg('info','Request received. We’ll review it and follow up by email.');
      var form=document.querySelector('form'); if(form) form.reset();
      return;
    }
  }catch(err){
    showMsg('error','Something went wrong. Please try again.');
  }finally{
    setBusy(false);
  }
}

function render(){
 var c=R[role],x=body(),card=document.getElementById('card');
 document.getElementById('h1').innerHTML=c.h;document.getElementById('tag').textContent=c.tag;document.getElementById('foot').innerHTML=c.foot;
 card.innerHTML='<p class="eyebrow">'+c.eb+'</p><h2>'+x.t+'</h2><p class="sub">'+x.s+'</p><div class="tabs" role="tablist">'+c.tabs.map(function(t){return '<button role="tab" data-t="'+t[0]+'" aria-selected="'+(t[0]===tab)+'">'+t[1]+'</button>'}).join('')+'</div><form novalidate>'+x.f+'<button class="go" type="submit" id="go">'+x.b+'</button><div class="msg" id="msg" role="status" aria-live="polite"></div></form>';
 card.classList.remove('swap');void card.offsetWidth;card.classList.add('swap');document.querySelector('.wrap').classList.toggle('wide',role==='organization'&&tab==='up');
 card.querySelectorAll('.tabs button').forEach(function(b){b.onclick=function(){tab=b.dataset.t;render()}});
 card.querySelector('form').onsubmit=function(e){e.preventDefault(); onSubmit();};
 var sso=document.getElementById('sso-btn'); if(sso){sso.onclick=function(){showMsg('info','SSO is not enabled for this workspace yet. Please sign in with your email and password.');};}
 document.getElementById('r1').setAttribute('aria-pressed',role==='interpreter');document.getElementById('r2').setAttribute('aria-pressed',role==='organization');
}
function fromHash(){
  var h=location.hash.slice(1);
  if(h==='organization'){role='organization'; if(tab==='fx') tab='up'; if(tab!=='in'&&tab!=='up') tab='up';}
  else {role='interpreter'; if(tab!=='in'&&tab!=='up'&&tab!=='fx') tab='in';}
  render();
}
document.getElementById('r1').onclick=function(){location.hash='interpreter'};document.getElementById('r2').onclick=function(){location.hash='organization'};
window.addEventListener('hashchange',fromHash);
window.addEventListener('message',function(ev){
  if(ev.origin!==window.location.origin||ev.source!==window.parent) return;
  var d=ev&&ev.data; if(!d||typeof d!=='object') return;
  if(d.type==='voxrelay-auth-error'){ showMsg('error', d.message||'Sign-in failed.'); setBusy(false); }
  if(d.type==='voxrelay-auth-info'){ showMsg('info', d.message||''); setBusy(false); }
});
try{ if(window.parent && window.parent!==window) window.parent.postMessage({type:'voxrelay-auth-ready'}, window.location.origin); }catch(e){}
fromHash();
