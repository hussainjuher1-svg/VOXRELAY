if(window.self===window.top){window.location.replace('/login');throw new Error('Auth shell required');}
try{localStorage.removeItem('vx-notes');}catch(e){}
(function(){
var $=function(i){return document.getElementById(i)},V=["overview","assignments","availability","terminology","device","notes"],L={overview:"Overview",assignments:"Assignments",availability:"Availability",terminology:"Terminology",device:"Device check",notes:"AI note taker"};
function go(){var h=location.hash.slice(1);if(V.indexOf(h)<0)h="overview";
V.forEach(function(v){$("v-"+v).classList.toggle("on",v===h)});$("crumb").textContent=L[h];
document.querySelectorAll("#nav a").forEach(function(a){if(a.getAttribute("href")==="#"+h)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
document.body.classList.remove("open");window.scrollTo(0,0)}
window.addEventListener("hashchange",go);go();
$("sup").onclick=function(e){e.preventDefault();$("pop").classList.add("on")};
document.querySelectorAll("[data-go]").forEach(function(b){b.onclick=function(){location.hash=b.getAttribute("data-go")}});
$("bot").onclick=function(){$("pop").classList.toggle("on")};
/* assignments */
var A=[{t:"Cardiology follow-up",p:"English and Urdu",d:"Tue 16 Dec · 10:00",m:45,s:"Confirmed",f:"Riverside Clinic, outpatient cardiology",n:"Medication changes since the last visit. The patient prefers short sentences. The nurse will share a medication list."},
{t:"Pharmacy consultation",p:"English and Bengali",d:"Wed 17 Dec · 14:30",m:30,s:"Confirmed",f:"Northgate Pharmacy",n:"New prescription counseling. Expect dosage and side-effect terms."},
{t:"Pediatric intake",p:"English and Hindi",d:"Fri 19 Dec · 16:15",m:60,s:"Awaiting reply",f:"Lakeview Children's Health",n:"First visit with a parent. Intake forms and vaccination history."},
{t:"Telehealth orientation",p:"English and Arabic",d:"Sat 20 Dec · 09:00",m:30,s:"Awaiting reply",f:"Community Health Network",n:"Walkthrough of the video visit process for new patients."}],sel=0,flt="";
function wk(){$("wk").innerHTML=A.map(function(a){var x=a.d.split(" · ");return '<div class="li"><div class="d">'+x[0].split(" ").slice(1).join(" ")+'<small>'+x[1]+'</small></div><div><b>'+a.t+'</b><p>'+a.p+' · '+a.m+' min</p></div><span class="tag'+(a.s=="Confirmed"?" ok":"")+'">'+a.s+'</span></div>'}).join("")}
function ar(){var l=A.map(function(a,i){return[a,i]}).filter(function(x){return !flt||x[0].s===flt});if(!l.length){$("alist").innerHTML='<div class="card">Nothing here yet.</div>';return}
if(!l.some(function(x){return x[1]===sel}))sel=l[0][1];
$("alist").innerHTML=l.map(function(x){return '<button class="pick" data-i="'+x[1]+'" aria-pressed="'+(x[1]===sel)+'"><b>'+x[0].t+'</b><span>'+x[0].d+' · '+x[0].p+' · '+x[0].s+'</span></button>'}).join("");
var a=A[sel];$("adet").innerHTML='<h3>'+a.t+'</h3><span class="tag'+(a.s=="Confirmed"?" ok":"")+'">'+a.s+'</span><dl><dt>When</dt><dd>'+a.d+'</dd><dt>Language pair</dt><dd>'+a.p+'</dd><dt>Length</dt><dd>'+a.m+' minutes</dd><dt>Facility</dt><dd>'+a.f+'</dd><dt>Briefing</dt><dd>'+a.n+'</dd></dl><div class="row2">'+(a.s=="Confirmed"?'<a class="btn dk" href="#terminology">Prepare terms</a><a class="btn" href="#notes">Open notes</a>':'<button class="btn clay" id="acc">Accept</button><button class="btn" id="dec">Decline</button>')+'</div>';
document.querySelectorAll(".pick").forEach(function(b){b.onclick=function(){sel=+b.dataset.i;ar()}});
var ac=$("acc");if(ac){ac.onclick=function(){a.s="Confirmed";ar();wk()};$("dec").onclick=function(){A.splice(sel,1);sel=0;ar();wk()}}}
document.querySelectorAll("#flt button").forEach(function(b){b.onclick=function(){flt=b.dataset.f;document.querySelectorAll("#flt button").forEach(function(x){x.setAttribute("aria-pressed",x===b)});ar()}});
wk();ar();
/* availability */
var D=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],on=[1,1,1,0,1,0,0];
$("avl").innerHTML=D.map(function(d,i){return '<div class="av"><b style="color:var(--ink)">'+d+'</b><input class="sw" type="checkbox" aria-label="'+d+' available"'+(on[i]?" checked":"")+'><div class="t'+(on[i]?"":" off")+'"><input class="inp" type="time" value="09:00" aria-label="Start"> to <input class="inp" type="time" value="17:00" aria-label="End"></div></div>'}).join("");
document.querySelectorAll(".sw").forEach(function(s){s.onchange=function(){s.parentNode.querySelector(".t").classList.toggle("off",!s.checked)}});
$("sv").onclick=function(){$("svm").textContent="Hours saved."};
/* terms */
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
Twi|Twi|X`.split("\n").map(function(x){return x.split("|")}),sl="Urdu",tier="",T={Urdu:[["Arrhythmia","بے قاعدہ دھڑکن"],["Blood thinner","خون پتلا کرنے والی دوا"],["Follow-up","دوبارہ معائنہ"]],Bengali:[["Arrhythmia","অনিয়মিত হৃদস্পন্দন"],["Blood thinner","রক্ত পাতলা করার ওষুধ"],["Follow-up","ফলো-আপ"]],Hindi:[["Arrhythmia","अनियमित धड़कन"],["Blood thinner","खून पतला करने की दवा"],["Follow-up","दोबारा जाँच"]]};
$("lq").placeholder="Search "+LG.length+" languages";
var og={C:1,R:0,X:0},GN={C:"Common",R:"Regional",X:"Rare and low-resource"};
function lr(){var q=$("lq").value.toLowerCase(),box=$("ll"),tot=0;box.innerHTML="";$("sel").textContent=sl;
["C","R","X"].forEach(function(k){var it=LG.filter(function(l){return l[2]===k&&(!q||(l[0]+" "+l[1]).toLowerCase().indexOf(q)>=0)});if(!it.length)return;tot+=it.length;
var d=document.createElement("details");d.className="g2";d.open=!!q||!!og[k];d.ontoggle=function(){if(!q)og[k]=d.open?1:0};
var m=document.createElement("summary");m.textContent=GN[k]+" · "+it.length;d.appendChild(m);
it.forEach(function(l){var b=document.createElement("button");b.setAttribute("aria-pressed",l[0]===sl);var x=document.createElement("span");x.textContent=l[0];var y=document.createElement("span");y.textContent=l[1];b.appendChild(x);b.appendChild(y);b.onclick=function(){sl=l[0];lr();tr()};d.appendChild(b)});box.appendChild(d)});
$("cnt").textContent=LG.length+" languages";if(!tot)box.textContent="No language found."}
$("lt").onclick=function(){var o=this.getAttribute("aria-expanded")==="true";this.setAttribute("aria-expanded",String(!o));$("lb").hidden=o};
function tr(){var q=$("tq").value.toLowerCase(),all=T[sl]||[],f=all.filter(function(t){return !q||(t[0]+t[1]).toLowerCase().indexOf(q)>=0});$("lh").textContent="English and "+sl;$("tl").innerHTML="";
f.forEach(function(t){var r=document.createElement("div");r.className="trm";var b=document.createElement("b");b.textContent=t[0];var s=document.createElement("span");s.textContent=t[1];s.dir="auto";r.appendChild(b);r.appendChild(s);$("tl").appendChild(r)});
if(!f.length){var p=document.createElement("p");p.className="note";p.textContent=all.length?"No terms match your search.":"No terms yet for "+sl+". Add your first below.";$("tl").appendChild(p)}
$("tc").innerHTML="";all.forEach(function(t){var b=document.createElement("button");b.textContent=t[0];b.onclick=function(){ins(t[0]+" ")};$("tc").appendChild(b)});if(!all.length){var m=document.createElement("span");m.className="note";m.textContent="Add terms in Terminology to see them here.";$("tc").appendChild(m)}}
$("lq").oninput=lr;$("tq").oninput=tr;
$("af").onsubmit=function(e){e.preventDefault();var a=$("te").value.trim(),b=$("tt").value.trim();if(!a||!b)return;(T[sl]=T[sl]||[]).push([a,b]);$("te").value="";$("tt").value="";tr()};
lr();
try{$("dt").textContent=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}catch(e){}
/* notes */
var AI_ENDPOINT=""; /* your AI service goes here later */
var pad=$("pad");try{localStorage.removeItem("vx-notes")}catch(e){}
var RN=["Provider","Patient","Family or other","Interpreter"],cur=0,sec=0,tt=null;
var turns=[{r:0,l:"English",t:"How have you been feeling since we changed your blood thinner?",s:12,a:1},{r:1,l:"Urdu",t:"مجھے سینے میں ہلکا درد رہتا ہے۔",s:21,a:1},{r:3,l:"English",t:"Patient reports mild chest pain.",s:26,a:1},{r:2,l:"Bengali",t:"ও রাতে ঘুমাতে পারে না।",s:38,a:1},{r:3,l:"English",t:"Family member says the patient cannot sleep at night.",s:42,a:1}];
function mmss(n){return("0"+Math.floor(n/60)).slice(-2)+":"+("0"+n%60).slice(-2)}
function ctx(){return turns.map(function(t){return"["+mmss(t.s)+"] "+RN[t.r]+" ("+t.l+"): "+t.t}).join("\n")+(pad.value.trim()?"\n\nMy notes:\n"+pad.value.trim():"")}
function ins(s){var a=pad.selectionStart||pad.value.length;pad.value=pad.value.slice(0,a)+s+pad.value.slice(pad.selectionEnd||a);pad.focus();pad.selectionStart=pad.selectionEnd=a+s.length;sv()}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e}
function spot(){var t=(turns.map(function(x){return x.t}).join(" ")+" "+pad.value).toLowerCase(),seen={},box=$("sp");box.innerHTML="";Object.keys(T).forEach(function(k){T[k].forEach(function(x){var key=x[0].toLowerCase();if(seen[key]||t.indexOf(key)<0)return;seen[key]=1;box.appendChild(el("span","spt",x[0]+" · "+x[1]))})});if(!box.children.length)box.appendChild(el("span","note","None yet. Terms appear here as you work."))}
function sv(){spot()}
function rend(){var c=$("convo");c.innerHTML="";
if(!turns.length)c.appendChild(el("p","note","No conversation yet. Press Start dictating, or type what was said."));
turns.forEach(function(t,i){var d=el("div","turn");d.dataset.r=t.r;var h=el("div","th");
var rl=el("button","rl",RN[t.r]);rl.type="button";rl.title="Change speaker";rl.onclick=function(){t.r=(t.r+1)%4;rend()};
var x=el("button","x","×");x.type="button";x.setAttribute("aria-label","Remove this line");x.onclick=function(){turns.splice(i,1);rend()};
h.appendChild(rl);h.appendChild(el("span","lg",t.l+(t.a?" · detected":"")));h.appendChild(el("span","ts",mmss(t.s)));h.appendChild(x);
var p=el("p","",t.t);p.dir="auto";d.appendChild(h);d.appendChild(p);c.appendChild(d)});
c.scrollTop=c.scrollHeight;$("smp").hidden=!turns.some(function(t){return t.a});
var pr=$("parts"),by={},lc={};pr.innerHTML="";turns.forEach(function(t){(by[t.r]=by[t.r]||{})[t.l]=1;lc[t.l]=(lc[t.l]||0)+1});
Object.keys(by).sort().forEach(function(k){var r=el("div","prt");r.appendChild(el("b","",RN[k]));r.appendChild(el("span","",Object.keys(by[k]).join(", ")));pr.appendChild(r)});
if(!turns.length)pr.appendChild(el("p","note","Nobody yet."));
var lh=$("lh2");lh.innerHTML="";Object.keys(lc).forEach(function(k){lh.appendChild(el("span","spt",k+" · "+lc[k]))});spot()}
function add(text,live){text=text.trim();if(!text)return;var n=$("dl").options[$("dl").selectedIndex].text,L=turns[turns.length-1];
if(live&&L&&L.d&&L.r===cur&&L.l===n)L.t+=" "+text;else turns.push({r:cur,l:n,t:text,s:sec,a:0,d:live?1:0});rend()}
RN.forEach(function(n,i){var b=el("button","",n);b.type="button";b.setAttribute("aria-pressed",i===cur);b.onclick=function(){cur=i;document.querySelectorAll("#who button").forEach(function(x,j){x.setAttribute("aria-pressed",j===i)})};$("who").appendChild(b)});
$("tf").onsubmit=function(e){e.preventDefault();add($("ti").value,false);$("ti").value=""};
$("smc").onclick=function(){turns=turns.filter(function(t){return !t.a});rend()};
pad.oninput=sv;tr();rend();
["→","↑","↓","=","≠","✓","?","!","~","@"].forEach(function(s){var b=el("button","",s);b.setAttribute("aria-label","Insert "+s);b.onclick=function(){ins(s+" ")};$("sym").appendChild(b)});
$("cl").onclick=function(){pad.value="";sv()};
function cpy(btn,txt,lbl){try{navigator.clipboard.writeText(txt).then(function(){btn.textContent="Copied"},function(){btn.textContent="Copy blocked"})}catch(e){btn.textContent="Copy blocked"}setTimeout(function(){btn.textContent=lbl},1800)}
$("cp").onclick=function(){cpy(this,ctx(),"Copy everything")};$("oc").onclick=function(){cpy(this,$("ob").textContent,"Copy result")};
$("oa").onclick=function(){pad.value+=(pad.value?"\n\n":"")+$("ob").textContent;sv()};
var AL={label:"Speakers and languages",tidy:"Tidied notes",summary:"Summary",actions:"Action items",debrief:"Debrief prompts"};
function show(h,t){$("oh").textContent=h;$("ob").textContent=t;$("out").hidden=false}
function localAI(k){
  var convo=turns.map(function(t){return RN[t.r]+" ["+t.l+"]: "+t.t});
  var notes=(pad.value||"").trim();
  if(k==="label"){
    if(!convo.length) return notes||"No conversation to label yet.";
    return convo.join("\n");
  }
  if(k==="tidy"){
    var src = notes || convo.join("\n");
    if(!src) return "Nothing to tidy yet.";
    return src.split(/\n+/).map(function(l){return l.trim()}).filter(Boolean).map(function(l){
      l=l.replace(/\s+/g,' ');
      if(l && !/[.!?…]$/.test(l) && l.length>40) l=l+'.';
      return l.charAt(0).toUpperCase()+l.slice(1);
    }).join("\n");
  }
  if(k==="summary"){
    if(!convo.length && !notes) return "Nothing to summarize yet.";
    var speakers=[];turns.forEach(function(t){if(speakers.indexOf(RN[t.r])<0)speakers.push(RN[t.r])});
    var langs=[];turns.forEach(function(t){if(langs.indexOf(t.l)<0)langs.push(t.l)});
    var out=[];
    if(speakers.length) out.push("Participants: "+speakers.join(", ")+".");
    if(langs.length) out.push("Languages: "+langs.join(", ")+".");
    if(convo.length) out.push("Conversation turns: "+turns.length+".");
    if(convo.length) out.push("\nKey points:\n- "+convo.slice(0,6).join("\n- "));
    if(notes) out.push("\nMy notes:\n"+notes);
    return out.join("\n");
  }
  if(k==="actions"){
    var src=(convo.join("\n")+"\n"+notes).split(/\n+/).map(function(s){return s.trim()}).filter(Boolean);
    var picks=src.filter(function(l){return /(follow|call|send|schedule|review|confirm|bring|check|book|ask|next|need|must|should|tomorrow|appointment)/i.test(l)});
    if(!picks.length) picks=src.slice(-3);
    if(!picks.length) return "No action items yet. Add a conversation or notes first.";
    return picks.map(function(l,i){return (i+1)+". "+l.replace(/^[-•\d.\)\s]+/,'')}).join("\n");
  }
  if(k==="debrief"){
    var out=["Debrief prompts:","- What went well in this session?","- Were there any terms or moments that need follow-up?","- Did any speaker need clarification or repetition?","- Are there terminology updates to add for this language pair?","- Any safety, consent, or access concerns to report through the proper channel?"];
    if(turns.length){var langs=[];turns.forEach(function(t){if(langs.indexOf(t.l)<0)langs.push(t.l)}); if(langs.length) out.push("- Languages used: "+langs.join(", ")+". Any note on switching or clarity?");}
    return out.join("\n");
  }
  return "No result.";
}
document.querySelectorAll("[data-ai]").forEach(function(b){b.onclick=function(){var k=b.dataset.ai;if(!turns.length&&!pad.value.trim()){show(AL[k],"Add a conversation or some notes first.");return}
if(AI_ENDPOINT){
  show(AL[k],"Working on it");
  fetch(AI_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task:k,text:ctx(),turns:turns,notes:pad.value,terms:T[sl]||[]})}).then(function(r){return r.json()}).then(function(d){show(AL[k],d.text||"No result returned.")}).catch(function(){show(AL[k],localAI(k))});
  return;
}
show(AL[k],localAI(k));
}});
function stopD(){clearInterval(tt);tt=null;var m=$("mic");if(m)m.setAttribute("aria-pressed","false");var mt=$("mictx");if(mt)mt.textContent="Dictation disabled";}
var _micBtn=$("mic");if(_micBtn){_micBtn.onclick=function(){$("live").textContent="Live browser cloud dictation is disabled to honor VOXRELAY's zero-audio-recording charter. Type manual shorthand notes instead.";};}
var _dlSel=$("dl");if(_dlSel){_dlSel.onchange=function(){stopD();};}

/* device */
var DS={mic:0,hp:0,cam:0,net:0,wifi:0,dev:0},DN={mic:"Microphone",hp:"Headphones",cam:"Camera",net:"Connection",wifi:"Wi-Fi",dev:"Device"};
function st(k,v,t){DS[k]=v;var e=$("s-"+k);e.textContent=t;e.className="st "+(v==1?"ok":v==2?"warn":v==3?"done":"");sum()}
function sum(){var n=0,w=[],m=[];Object.keys(DS).forEach(function(k){if(DS[k])n++;else m.push(DN[k]);if(DS[k]==2)w.push(DN[k])});
$("sh").textContent=!n?"Not checked yet":w.length?"Needs attention":n==6?"You're ready to join":n+" of 6 checked";
$("ss").textContent=w.length?w.join(", ")+(w.length>1?" need":" needs")+" a look.":n==6?"Everything looks good. Join a few minutes early.":n?"Still to check: "+m.join(", ")+".":"Six quick checks for a clear, steady session."}
var w=$("wave");for(var i=0;i<28;i++)w.appendChild(document.createElement("i"));var bars=w.children,mt=null;
function idle(){for(var i=0;i<bars.length;i++)bars[i].style.height=(6+Math.abs(Math.sin(i*.6))*8)+"px"}idle();
var gum=function(c){return navigator.mediaDevices&&navigator.mediaDevices.getUserMedia?navigator.mediaDevices.getUserMedia(c):Promise.reject()};
function micTest(){return new Promise(function(res){var b=$("b-mic");b.disabled=true;$("r-mic").textContent="Speak normally for a few seconds.";
function fin(msg,good){b.disabled=false;b.textContent="Test again";$("r-mic").textContent=msg;st("mic",good?1:2,good?"Ready":"Needs a look");res()}
gum({audio:true}).then(function(s){var C=window.AudioContext||window.webkitAudioContext,c=new C(),an=c.createAnalyser();an.fftSize=64;c.createMediaStreamSource(s).connect(an);var d=new Uint8Array(an.frequencyBinCount),pk=0;
mt=setInterval(function(){an.getByteFrequencyData(d);for(var i=0;i<bars.length;i++){var v=d[i%d.length];if(v>pk)pk=v;bars[i].style.height=(6+v/255*50)+"px"}},60);
setTimeout(function(){clearInterval(mt);s.getTracks().forEach(function(t){t.stop()});c.close();idle();fin(pk>25?"Your voice is coming through clearly.":"We heard very little. Move closer or check the mute switch.",pk>25)},4000)}).catch(function(){fin("Microphone access is blocked here. Allow it in your browser, or open this page in its own tab.",false)})})}
$("b-mic").onclick=micTest;
$("b-hp").onclick=function(){var C=window.AudioContext||window.webkitAudioContext;if(!C){$("r-hp").textContent="This browser can't play the test sound.";return}
var c=new C(),o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner?c.createStereoPanner():null;o.frequency.value=440;g.gain.value=.12;o.connect(g);
if(p){g.connect(p);p.connect(c.destination);p.pan.value=-1;setTimeout(function(){p.pan.value=1},700)}else g.connect(c.destination);
o.start();$("r-hp").textContent="Playing: left, then right.";
setTimeout(function(){o.stop();c.close();$("hpq").hidden=false;$("r-hp").textContent="Did you hear a tone on the left, then on the right?"},1400)};
$("hy").onclick=function(){st("hp",1,"Ready");$("hpq").hidden=true;$("r-hp").textContent="Both sides are working."};
$("hn").onclick=function(){st("hp",2,"Needs a look");$("hpq").hidden=true;$("r-hp").textContent="Check that your headphones are plugged in and the volume is up, then play the sound again."};
var cs=null;
function camStop(){if(cs){cs.getTracks().forEach(function(t){t.stop()});cs=null}$("cam").hidden=true;$("b-cam").textContent="Start camera"}
function light(v){try{var c=document.createElement("canvas");c.width=32;c.height=18;var x=c.getContext("2d");x.drawImage(v,0,0,32,18);var d=x.getImageData(0,0,32,18).data,t=0;for(var i=0;i<d.length;i+=4)t+=d[i]*.3+d[i+1]*.59+d[i+2]*.11;return t/(d.length/4)}catch(e){return 60}}
function camStart(){return new Promise(function(res){if(cs){res();return}
gum({video:{width:640,height:360}}).then(function(s){cs=s;var v=$("cam");v.srcObject=s;v.hidden=false;v.play();$("b-cam").textContent="Stop camera";
setTimeout(function(){var l=light(v);$("r-cam").textContent=l<35?"Too dark. Add a lamp in front of you.":l<70?"A little dim. Face a window or lamp.":"Light looks good. Keep your face centered.";st("cam",l<35?2:1,l<35?"Needs a look":"Ready");res()},1200)}).catch(function(){$("r-cam").textContent="Camera access is blocked here. Allow it in your browser, or open this page in its own tab.";st("cam",2,"Needs a look");res()})})}
$("b-cam").onclick=function(){if(cs)camStop();else camStart()};
function netGo(){return new Promise(function(res){var b=$("b-net");b.disabled=true;$("n-s").textContent="Testing";$("n-d").textContent="–";var c=navigator.connection||{},ts=[],on=navigator.onLine;
function fin(){var m=ts.length?Math.round(ts.sort(function(a,b){return a-b})[Math.floor(ts.length/2)]):null,slow=/^(slow-2g|2g|3g)$/.test(c.effectiveType||"");
$("n-s").textContent=on?"Online":"Offline";$("n-d").textContent=m!==null?m+" ms":"Not measured";$("n-r").textContent=c.downlink?c.downlink+" Mbps":"Not reported";
var bad=!on||slow||(m!==null&&m>400);st("net",bad?2:1,bad?"Needs a look":"Stable");
var t=c.type;$("w-t").textContent=t==="wifi"?"Wi-Fi":t==="ethernet"?"Wired":t==="cellular"?"Mobile data":"Not reported";
if(t==="cellular"){st("wifi",2,"Needs a look");$("w-tip").textContent="Mobile data can drop out. Switch to Wi-Fi or wired."}else if(t==="ethernet"||t==="wifi"){st("wifi",1,t==="wifi"?"Wi-Fi":"Wired");$("w-tip").textContent=t==="wifi"?"Sit close to your router for the steadiest call.":"A wired connection is the steadiest."}else{st("wifi",3,"Can't tell");$("w-tip").textContent="This browser doesn't say. A wired connection is steadiest. On Wi-Fi, sit close to your router."}
b.disabled=false;b.textContent="Test again";res()}
function one(i){if(i>=3)return fin();var t=performance.now();fetch(location.href.split("#")[0],{method:"HEAD",cache:"no-store"}).then(function(){ts.push(performance.now()-t);one(i+1)}).catch(fin)}
if(!on)fin();else one(0)})}
$("b-net").onclick=netGo;
function devGo(){return new Promise(function(res){var ua=navigator.userAgent,br=/Edg\//.test(ua)?"Edge":/Firefox\//.test(ua)?"Firefox":/Chrome\//.test(ua)?"Chrome":/Safari\//.test(ua)?"Safari":"Other",ok=!!(navigator.mediaDevices&&window.RTCPeerConnection);
$("d-b").textContent=br;$("d-v").textContent=ok?"Supported":"Not supported";$("d-s").textContent=screen.width+" × "+screen.height;
function fin(low){var bad=!ok||low;st("dev",bad?2:1,bad?"Needs a look":"Ready");$("b-dev").textContent="Check again";res()}
if(navigator.getBattery){navigator.getBattery().then(function(b){var l=Math.round(b.level*100);$("d-p").textContent=(b.charging?"Charging ":"On battery ")+l+"%";fin(!b.charging&&l<40)}).catch(function(){$("d-p").textContent="Not reported";fin(false)})}else{$("d-p").textContent="Not reported";fin(false)}})}
$("b-dev").onclick=devGo;
$("all").onclick=function(){var b=this;b.disabled=true;b.textContent="Checking";devGo().then(netGo).then(micTest).then(camStart).then(function(){b.disabled=false;b.textContent="Run again"})};
/* search workspace */
var sw=document.querySelector('.find input');
function doSearch(q){
  q=(q||'').toLowerCase().trim(); if(!q) return;
  var map={overview:['overview','home','welcome'],assignments:['assign','booking','job','case'],availability:['avail','hour','schedule','time'],terminology:['term','glossary','language','word'],device:['device','mic','camera','audio','headphone','connection','wifi','check'],notes:['note','dictat','ai','transcri','summary']};
  for(var k in map){if(map[k].some(function(w){return q.indexOf(w)>=0 || w.indexOf(q)>=0})){location.hash=k; if(k==='terminology'){$("tq").value=q;$("tq").dispatchEvent(new Event('input'));} if(k==='assignments'){ /* filter by text */ var cards=document.querySelectorAll('.pick b'); for(var i=0;i<cards.length;i++){if(cards[i].textContent.toLowerCase().indexOf(q)>=0){cards[i].parentNode.click();break;}} } return;}}
  /* fallback: try terminology filter */
  location.hash='terminology'; $("tq").value=q; $("tq").dispatchEvent(new Event('input'));
}
if(sw){sw.addEventListener('keydown',function(e){if(e.key==='Enter'){doSearch(sw.value)}}); }
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault(); if(sw) sw.focus();}});
/* sign out */
var _sc=$("menu-scrim");if(_sc){_sc.addEventListener("click",function(){document.body.classList.remove("open")});}
var _bg=$("menu-burger");if(_bg){_bg.addEventListener("click",function(){document.body.classList.add("open")});}
var sob=$("signout-btn");if(sob){sob.onclick=function(){try{localStorage.removeItem('vx-notes');if(pad)pad.value='';turns=[];}catch(e){}try{parent.postMessage({type:'voxrelay-signout'},window.location.origin)}catch(e){}}}
/* accept injected user */
window.addEventListener('message',function(ev){if(ev.origin!==window.location.origin||ev.source!==window.parent)return;var d=ev&&ev.data;if(!d||d.type!=='voxrelay-user')return;var em=$("who-email"),rl=$("who-role");if(em&&d.email)em.textContent=String(d.email);if(rl&&d.roleLabel)rl.textContent=String(d.roleLabel)});
try{parent.postMessage({type:'voxrelay-ready'},window.location.origin)}catch(e){}
})();
