/* موقع المحاسب الكافي: يقرأ content.json (الذي تحفظه لوحة التحكم) ويرسم الصفحات.
   ?preview=1 يعرض مسودة اللوحة المحفوظة في هذا المتصفح قبل نشرها. */
(function(){
'use strict';
var PAGE=document.body.dataset.page||'home';
var $=function(s,r){return (r||document).querySelector(s);},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function safeUrl(u){u=String(u||'').trim();if(/^(https?:|mailto:|tel:|#|[\w./-]+(\.html|\.apk|\.webp|\.png|\.jpg)?([?#].*)?$)/i.test(u)&&!/^javascript:/i.test(u))return u;return '#';}
/* كتابة مبسّطة: **عريض**، [نص](رابط)، روابط وبريد تلقائياً، وسطر جديد */
function md(s){
  var t=esc(s),links=[];
  t=t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,function(m,a,u){links.push('<a href="'+esc(safeUrl(u.replace(/&amp;/g,'&')))+'"'+(/^https?:/.test(u)?' target="_blank" rel="noopener"':'')+'>'+a+'</a>');return '\u0001'+(links.length-1)+'\u0002';});
  t=t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g,function(m,p,u){links.push('<a href="'+u+'" target="_blank" rel="noopener">'+u.replace(/^https?:\/\//,'')+'</a>');return p+'\u0001'+(links.length-1)+'\u0002';});
  t=t.replace(/([\w.+-]+@[\w-]+\.[\w.]+)/g,'<a href="mailto:$1">$1</a>');
  t=t.replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>');
  t=t.replace(/\u0001(\d+)\u0002/g,function(m,i){return links[+i];});
  return t.replace(/\n/g,'<br>');
}
var IC={
 'wifi-off':'<path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01"/><path d="M3 3l18 18"/>',
 phone:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
 laptop:'<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
 printer:'<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
 wallet:'<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 13h2M2 10h20"/>',
 shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
 chart:'<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
 chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
 scale:'<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3.5 3.5 0 0 0 6 0zM19 7l-3 7a3.5 3.5 0 0 0 6 0z"/>',
 cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l3 12h11l2-8H6.5"/>',
 box:'<path d="M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8"/>',
 users:'<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 3.5a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
 key:'<circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 8.7-8.7M17 6l2 2M15 8l2 2"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
 download:'<path d="M12 3v12m0 0-4-4m4 4 4-4M4 21h16"/>',
 mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 6 10 7 10-7"/>',
 whatsapp:'<path d="M3 21l1.7-5A9 9 0 1 1 8 19.3z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2.2-1-1 .9a5 5 0 0 1-2.6-2.6l.9-1-1-2.2z"/>',
 check:'<path d="M20 6 9 17l-5-5"/>',
 arrow:'<path d="M19 12H5M11 18l-6-6 6-6"/>',
 next:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 x:'<path d="M18 6 6 18M6 6l12 12"/>',
 star:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
 gift:'<rect x="3" y="8" width="18" height="4"/><path d="M12 8v13M19 12v9H5v-9M7.5 8a2.5 2.5 0 1 1 4.5-1.5V8M16.5 8A2.5 2.5 0 1 0 12 6.5V8"/>',
 up:'<path d="M12 19V5M5 12l7-7 7 7"/>',
 book:'<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 heart:'<path d="M12 21s-8-5-8-11a5 5 0 0 1 8-4 5 5 0 0 1 8 4c0 6-8 11-8 11z"/>',
 tag:'<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
 barcode:'<path d="M4 5v14M7 5v14M11 5v14M14 5v14M17 5v14M20 5v14"/>'
};
function ic(n,cls){return '<svg class="ico'+(cls?' '+cls:'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(IC[n]||IC.star)+'</svg>';}
window.KAFI_ICONS=IC;
function today(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function live(x){if(!x||x.show===false)return false;var t=today();if(x.start&&t<x.start)return false;if(x.end&&t>x.end)return false;return true;}
var AR_M=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function fdate(s){var m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||'');return m?(+m[3])+' '+AR_M[+m[2]-1]+' '+m[1]:esc(s||'');}
function sh(o,cls){return '<div class="sh rv'+(cls?' '+cls:'')+'">'+(o.kicker?'<span class="k">'+esc(o.kicker)+'</span>':'')+'<h2>'+esc(o.title||'')+'</h2>'+(o.text?'<p>'+md(o.text)+'</p>':'')+'</div>';}
function waLink(c){return c&&c.whatsapp?'https://wa.me/'+String(c.whatsapp).replace(/\D/g,'')+(c.whatsappText?'?text='+encodeURIComponent(c.whatsappText):''):'';}

window.KAFI={ic:ic,md:md,esc:esc,IC:IC};
if(PAGE==='admin')return;
var C=null,PREVIEW=/[?&]preview=1/.test(location.search);
function load(){
  if(PREVIEW){try{var d=localStorage.getItem('kafiSiteDraft');if(d)return Promise.resolve(JSON.parse(d));}catch(e){}}
  return fetch('content.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();});
}

/* ---------- الإطار المشترك ---------- */
function theme(){
  var c=(C.site&&C.site.colors)||{},r=document.documentElement.style;
  ['wood','wood2','gold','gold2','cream'].forEach(function(k){if(c[k])r.setProperty('--'+k,c[k]);});
  if(C.site&&C.site.motion===false)document.documentElement.classList.add('nomo');
}
function navLinks(){
  var L=[];(C.sections||[]).forEach(function(s){if(s.show!==false&&s.nav){L.push({t:s.nav,h:s.id==='help'?'help.html':(PAGE==='home'?'#'+s.id:'index.html#'+s.id),id:s.id});}});
  return L;
}
function header(){
  var a=(C.announcements||[]).filter(live)[0],key=a?'kafiAnn:'+a.text:'',hid=false;try{hid=a&&sessionStorage.getItem(key);}catch(e){}
  var L=navLinks(),home=PAGE==='home'?'#':'index.html',logo=esc((C.site&&C.site.logo)||'img/logo.png'),nm=esc((C.site&&C.site.short)||'الكافي');
  var dlh=PAGE==='home'?'#download':'index.html#download';
  var h=(a&&!hid?'<div class="ann" id="ann">'+md(a.text)+(a.button?'<a class="b" href="'+esc(safeUrl(a.link||dlh))+'">'+esc(a.button)+'</a>':'')+'<button class="x" aria-label="إغلاق">'+ic('x')+'</button></div>':'')+
   '<nav class="nav" id="nav"><div class="w"><a class="brand" href="'+home+'"><img src="'+logo+'" alt="">'+nm+'</a>'+
   '<div class="links">'+L.map(function(l){return '<a href="'+l.h+'"'+(PAGE==='help'&&l.id==='help'?' class="on"':'')+'>'+esc(l.t)+'</a>';}).join('')+'</div>'+
   '<a class="dl nv" href="'+dlh+'">'+ic('download')+'تنزيل</a><button class="burger" id="burger" aria-label="القائمة">'+ic('menu')+'</button></div></nav>'+
   '<div class="drawer" id="drawer"><div class="p"><button class="x" id="dx" aria-label="إغلاق">'+ic('x')+'</button><a href="'+home+'">الرئيسية</a>'+L.map(function(l){return '<a href="'+l.h+'">'+esc(l.t)+'</a>';}).join('')+'<a class="dl" href="'+dlh+'">'+ic('download')+'تنزيل</a></div></div>';
  $('#hdr').innerHTML=h;
  var an=$('#ann');if(an)$('.x',an).onclick=function(){an.remove();try{sessionStorage.setItem(key,'1');}catch(e){}};
  var dr=$('#drawer');$('#burger').onclick=function(){dr.classList.add('on');};
  dr.onclick=function(e){if(e.target===dr||e.target.closest('#dx')||e.target.closest('a'))dr.classList.remove('on');};
  window.addEventListener('scroll',function(){$('#nav').classList.toggle('sc',scrollY>10);var t=$('#topb');if(t)t.classList.toggle('on',scrollY>700);},{passive:true});
}
function footer(){
  var s=C.site||{},f=C.footer||{},c=C.contact||{},hlp=(C.help&&C.help.cats)||[],h=PAGE==='home'?'':'index.html';
  var sec=function(id){return (C.sections||[]).some(function(x){return x.id===id&&x.show!==false;});};
  $('#ftr').innerHTML='<footer><div class="w g"><div><a class="brand" href="'+(h||'#')+'"><img src="'+esc(s.logo||'img/logo.png')+'" alt="">'+esc(s.name||'المحاسب الكافي')+'</a><p>'+md(f.text||'')+'</p><a class="lock" href="admin.html">'+ic('lock')+'دخول الإدارة</a></div>'+
   '<div><h4>الموقع</h4>'+(sec('why')?'<a href="'+h+'#why">المزايا</a>':'')+(sec('screens')?'<a href="'+h+'#screens">الشاشات</a>':'')+(sec('plans')?'<a href="'+h+'#plans">الباقات والأسعار</a>':'')+(sec('download')?'<a href="'+h+'#download">التنزيل</a>':'')+(sec('news')?'<a href="'+h+'#news">الأخبار</a>':'')+'</div>'+
   '<div><h4>الدعم</h4><a href="help.html">مركز المساعدة</a>'+hlp.map(function(x){return '<a href="help.html#c='+esc(x.id)+'">'+esc(x.name)+'</a>';}).join('')+(sec('faq')?'<a href="'+h+'#faq">الأسئلة الشائعة</a>':'')+'</div>'+
   '<div><h4>تواصل</h4>'+(c.email?'<a href="mailto:'+esc(c.email)+'">'+esc(c.email)+'</a>':'')+(c.whatsapp?'<a href="'+esc(waLink(c))+'" target="_blank" rel="noopener">واتساب</a>':'')+'<a href="privacy.html">سياسة الخصوصية</a></div>'+
   '</div><div class="copy">'+esc(s.copyright||'')+'</div></footer><button class="top-btn" id="topb" aria-label="إلى الأعلى">'+ic('up')+'</button>';
  $('#topb').onclick=function(){scrollTo({top:0,behavior:'smooth'});};
}
function reveal(){
  var els=$$('.rv:not(.in)');if(!('IntersectionObserver' in window)||document.documentElement.classList.contains('nomo')){els.forEach(function(e){e.classList.add('in');});return;}
  var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target);}});},{rootMargin:'0px 0px -8% 0px'});
  els.forEach(function(e){io.observe(e);});
}
function slideshow(box,secs){
  var im=$$('img',box);if(im.length<2||document.documentElement.classList.contains('nomo'))return;var i=0;
  setInterval(function(){if(document.hidden)return;im[i].classList.remove('on');i=(i+1)%im.length;im[i].classList.add('on');},Math.max(2,+secs||4)*1000);
}
function slides(list,alt){return '<div class="slides">'+(list||[]).map(function(s,i){return '<img src="'+esc(s)+'" alt="'+esc(alt||'')+'"'+(i?' loading="lazy"':'')+(i===0?' class="on"':'')+'>';}).join('')+'</div>';}

/* ---------- أقسام الرئيسية ---------- */
var R={};
R.hero=function(){var h=C.hero||{},d=C.download||{};
  return '<section class="hero" id="hero"><div class="w"><div>'+(h.badge?'<span class="tag rv"><i></i>'+esc(h.badge)+'</span>':'')+
   '<h1 class="rv" style="--d:1">'+esc(h.title)+'</h1><div class="sub rv" style="--d:2">'+esc(h.subtitle)+'</div><p class="lead rv" style="--d:3">'+md(h.lead)+'</p>'+
   '<div class="btns rv" style="--d:4"><a class="btn" href="'+esc(safeUrl((d.mobile||{}).link||'#download'))+'">'+ic('phone')+'<span>'+esc(h.btn1)+'<small>'+esc(h.btn1sub)+'</small></span></a>'+
   '<a class="btn g" href="'+esc(safeUrl((d.desktop||{}).link||'#download'))+'">'+ic('laptop')+'<span>'+esc(h.btn2)+'<small>'+esc(h.btn2sub)+'</small></span></a></div>'+
   '<div class="checks rv" style="--d:5">'+(h.checks||[]).map(function(x){return '<span>'+ic('check')+esc(x)+'</span>';}).join('')+'</div></div>'+
   '<div class="dev rv l" style="--d:2"><div class="glow"></div><div class="laptop"><div class="scr" id="lap">'+slides(h.desktopSlides,'شاشة من تطبيق الحاسوب')+'</div><div class="base"></div></div><div class="phone" id="pho">'+slides(h.phoneSlides,'شاشة من نسخة الموبايل')+'</div></div>'+
   '</div><div class="wave"></div></section>';};
R.strip=function(){return '<div class="strip"><div class="w">'+(C.strip||[]).map(function(x,i){return '<div class="st rv" style="--d:'+i+'"><span class="ic">'+ic(x.icon)+'</span><div><b>'+esc(x.title)+'</b><span>'+esc(x.text)+'</span></div></div>';}).join('')+'</div></div>';};
R.why=function(){var o=C.why||{};return '<section class="s" id="why"><div class="w">'+sh(o)+'<div class="why">'+(o.cards||[]).map(function(x,i){return '<div class="card rv" style="--d:'+(i%3)+'"><span class="ic">'+ic(x.icon)+'</span><h3>'+esc(x.title)+'</h3><p>'+md(x.text)+'</p></div>';}).join('')+'</div></div></section>';};
R.screens=function(){var o=C.screens||{},m=o.mobile||[],d=o.desktop||[];
  return '<section class="s alt" id="screens"><div class="w">'+sh(o)+
   '<div class="tabs rv">'+(m.length?'<button data-t="m" class="on">'+ic('phone')+'نسخة الموبايل</button>':'')+(d.length?'<button data-t="d"'+(m.length?'':' class="on"')+'>'+ic('laptop')+'تطبيق الحاسوب</button>':'')+'</div>'+
   '<div data-p="m"'+(m.length?'':' hidden')+'><div class="gal" id="gal">'+m.map(function(x){return '<figure class="rv"><div class="pfr"><img src="'+esc(x.img)+'" alt="'+esc(x.title)+'" loading="lazy"></div><figcaption>'+esc(x.title)+'<span>'+esc(x.text)+'</span></figcaption></figure>';}).join('')+'</div>'+
   '<div class="garr"><button data-g="1" aria-label="التالي">'+ic('next')+'</button><button data-g="-1" aria-label="السابق">'+ic('arrow')+'</button></div></div>'+
   '<div data-p="d"'+(m.length?' hidden':'')+'><div class="dsk"><div><div class="big"><div class="slides" id="dsl">'+d.map(function(x,i){return '<img src="'+esc(x.img)+'" alt="'+esc(x.title)+'" loading="lazy"'+(i?'':' class="on"')+'>';}).join('')+'</div></div><div class="cap" id="dcap"></div></div>'+
   '<div class="thumbs">'+d.map(function(x,i){return '<button data-i="'+i+'"'+(i?'':' class="on"')+'><img src="'+esc(x.img)+'" alt="" loading="lazy"><div><b>'+esc(x.title)+'</b><span>'+esc(x.text)+'</span></div></button>';}).join('')+'</div></div></div>'+
   '</div></section>';};
R.features=function(){var o=C.features||{};return '<section class="s dark" id="features"><div class="w">'+sh(o)+'<div class="feat">'+(o.groups||[]).map(function(g,i){return '<div class="fg rv" style="--d:'+(i%3)+'"><h3><span class="ic">'+ic(g.icon)+'</span>'+esc(g.title)+'</h3><ul>'+(g.items||[]).map(function(x){return '<li>'+ic('check')+'<span>'+md(x)+'</span></li>';}).join('')+'</ul></div>';}).join('')+'</div></div></section>';};
R.download=function(){var o=C.download||{};
  function vc(v,icn,d){if(!v)return '';return '<div class="vc rv"><div><h3>'+ic(icn)+esc(v.title)+'</h3><p>'+md(v.text)+'</p><ul>'+(v.items||[]).map(function(x){return '<li>'+ic('check')+'<span>'+esc(x)+'</span></li>';}).join('')+'</ul><a class="b2" href="'+esc(safeUrl(v.link))+'">'+ic('download')+esc(v.button)+'</a>'+(v.guide?'<a class="b3" href="help.html#a='+esc(v.guide)+'">طريقة التثبيت '+ic('arrow')+'</a>':'')+'</div>'+(v.img?'<div class="pic'+(d?' d':'')+'"><img src="'+esc(v.img)+'" alt="" loading="lazy"></div>':'')+'</div>';}
  return '<section class="s" id="download"><div class="w">'+sh(o)+'<div class="ver">'+vc(o.mobile,'phone')+vc(o.desktop,'laptop',1)+'</div></div></section>';};
R.plans=function(){var o=C.plans||{},L=o.list||[],ms=[1,3,6,12].filter(function(m){return L.some(function(p){return p.prices&&p.prices[m];});}),def=ms.indexOf(+o.defaultMonths)>=0?+o.defaultMonths:ms[ms.length-1];
  var MN={1:'شهر',3:'3 أشهر',6:'6 أشهر',12:'سنة'};
  return '<section class="s alt" id="plans"><div class="w">'+(o.promoBadge?'<div style="text-align:center" class="rv"><span class="promo">'+esc(o.promoBadge)+'</span></div>':'')+sh(o)+
   '<div class="durw rv"><div class="dur" id="dur">'+ms.map(function(m){return '<button data-m="'+m+'"'+(m===def?' class="on"':'')+'>'+MN[m]+'</button>';}).join('')+'</div></div>'+
   '<div class="plans">'+L.map(function(p,i){return '<div class="plan rv'+(p.featured?' ft':'')+'" style="--d:'+i+'">'+(p.tag?'<span class="pt">'+esc(p.tag)+'</span>':'')+'<h3>'+esc(p.name)+'</h3><p class="pd">'+md(p.text)+'</p><div class="price"><b data-pr="'+i+'">0</b><span>'+esc(o.currency||'₪')+'</span></div><div class="per" data-per="'+i+'"></div><ul>'+(p.items||[]).map(function(x){return '<li>'+ic('check')+'<span>'+esc(x)+'</span></li>';}).join('')+'</ul><a class="b2" href="#download">'+ic('download')+'ابدأ التجربة المجانية</a></div>';}).join('')+'</div>'+
   (o.trial?'<div class="trial rv">'+ic('gift')+' '+md(o.trial)+'</div>':'')+(o.promoText?'<p class="pnote rv">'+md(o.promoText)+'</p>':'')+'</div></section>';};
R.start=function(){var o=C.start||{},k=C.karaji||{},kj=o.karaji!==false&&k.img;
  return '<section class="s startw'+(kj?' kj':'')+'" id="start">'+(kj?'<img class="kimg" src="'+esc(k.img)+'" alt="" loading="lazy">':'')+'<div class="w">'+sh(o)+'<div class="steps">'+(o.steps||[]).map(function(x,i){return '<div class="step rv" style="--d:'+i+'"><h3>'+esc(x.title)+'</h3><p>'+md(x.text)+'</p></div>';}).join('')+'</div></div></section>';};
R.help=function(){var o=C.help||{},A=(o.articles||[]).filter(function(a){return a.show!==false;});
  var pop=[];(o.cats||[]).forEach(function(c){A.filter(function(a){return a.cat===c.id;}).slice(0,c.id==='license'?2:3).forEach(function(a){pop.push(a);});});
  return '<section class="s" id="help"><div class="w">'+sh(o)+'<form class="srch rv" action="help.html" method="get">'+ic('search')+'<input name="q" placeholder="ابحث: الطباعة، التفعيل، النسخة الاحتياطية…" aria-label="بحث في المساعدة"><button>بحث</button></form>'+
   '<div class="hcats">'+(o.cats||[]).map(function(c,i){var n=A.filter(function(a){return a.cat===c.id;}).length;return '<a class="hcat rv" style="--d:'+i+'" href="help.html#c='+esc(c.id)+'"><span class="ic">'+ic(c.icon)+'</span><div><b>'+esc(c.name)+'</b><span>'+n+' شرحاً</span></div></a>';}).join('')+'</div>'+
   '<div class="hpop">'+pop.slice(0,8).map(function(a,i){return '<a class="rv" style="--d:'+(i%4)+'" href="help.html#a='+esc(a.id)+'"><em>'+esc(a.icon||'📘')+'</em>'+esc(a.title)+'</a>';}).join('')+'</div>'+
   '<div class="more"><a class="b2" href="help.html">'+ic('book')+'كل الشروح</a></div></div></section>';};
R.news=function(){var o=C.news||{},P=(o.posts||[]).filter(live).sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});if(!P.length)return '';
  return '<section class="s alt" id="news"><div class="w">'+sh(o)+'<div class="news" id="nws">'+P.map(function(p,i){return '<article class="nc rv"'+(i>2?' hidden':'')+' style="--d:'+(i%3)+'">'+(p.img?'<img src="'+esc(p.img)+'" alt="" loading="lazy">':'<div class="top"></div>')+'<div class="in"><span class="d">'+fdate(p.date)+'</span>'+(p.tag?'<span class="pill">'+esc(p.tag)+'</span>':'')+'<b>'+esc(p.title)+'</b><p>'+md(p.text)+'</p>'+(p.link?'<a class="rd" href="'+esc(safeUrl(p.link))+'">اقرأ المزيد ←</a>':'')+'</div></article>';}).join('')+'</div>'+
   (P.length>3?'<div class="more"><button class="b2" id="nmore">عرض كل الأخبار</button></div>':'')+'</div></section>';};
R.faq=function(){var o=C.faq||{};return '<section class="s" id="faq"><div class="w">'+sh(o)+'<div class="faq">'+(o.items||[]).map(function(x,i){return '<details class="rv" style="--d:'+(i%4)+'"><summary>'+esc(x.q)+'<i>+</i></summary><div class="a">'+md(x.a)+'</div></details>';}).join('')+'</div></div></section>';};
R.contact=function(){var o=C.contact||{},wa=waLink(o);
  return '<section class="s dark" id="contact"><div class="w">'+sh(o)+'<div class="ct">'+
   (o.email?'<div class="cc rv"><span class="ic">'+ic('mail')+'</span><b>البريد الإلكتروني</b><span dir="ltr" style="text-align:right">'+esc(o.email)+'</span><a class="b2" href="mailto:'+esc(o.email)+'">'+ic('mail')+'راسلنا</a></div>':'')+
   (wa?'<div class="cc rv" style="--d:1"><span class="ic">'+ic('whatsapp')+'</span><b>واتساب</b><span>اضغط الزر من هاتفك، أو امسح الرمز بكاميرا الهاتف.</span><a class="b2" href="'+esc(wa)+'" target="_blank" rel="noopener">'+ic('whatsapp')+'محادثة واتساب</a></div>':'')+
   (wa&&o.showQr!==false?'<div class="qr rv" style="--d:2" id="qr" data-u="'+esc('https://wa.me/'+String(o.whatsapp).replace(/\D/g,''))+'"></div>':'')+'</div></div></section>';};

function homeWire(){
  slideshow($('#lap'),(C.hero||{}).slideSeconds);slideshow($('#pho'),(C.hero||{}).slideSeconds);
  $$('#screens .tabs button').forEach(function(b){b.onclick=function(){$$('#screens .tabs button').forEach(function(x){x.classList.toggle('on',x===b);});$$('#screens [data-p]').forEach(function(p){p.hidden=p.dataset.p!==b.dataset.t;});reveal();};});
  var g=$('#gal');$$('[data-g]').forEach(function(b){b.onclick=function(){g.scrollBy({left:-(+b.dataset.g)*250,behavior:'smooth'});};});
  var D=(C.screens||{}).desktop||[],di=0,dsl=$('#dsl'),dcap=$('#dcap'),tm;
  function dset(i){if(!dsl)return;di=(i+D.length)%D.length;$$('img',dsl).forEach(function(im,k){im.classList.toggle('on',k===di);});$$('.thumbs button').forEach(function(t,k){t.classList.toggle('on',k===di);});if(dcap&&D[di])dcap.innerHTML='<b>'+esc(D[di].title)+'</b><span>'+esc(D[di].text)+'</span>';}
  if(D.length){dset(0);$$('.thumbs button').forEach(function(t){t.onclick=function(){clearInterval(tm);dset(+t.dataset.i);};});if(!document.documentElement.classList.contains('nomo'))tm=setInterval(function(){if(!document.hidden&&!$('#screens [data-p="d"]').hidden)dset(di+1);},5000);}
  var o=C.plans||{},L=o.list||[];
  function pset(m){$$('#dur button').forEach(function(b){b.classList.toggle('on',+b.dataset.m===m);});L.forEach(function(p,i){var v=p.prices&&p.prices[m],e=$('[data-pr="'+i+'"]'),pe=$('[data-per="'+i+'"]');if(!e)return;e.style.opacity=0;setTimeout(function(){e.textContent=v!=null?v:'—';e.style.opacity=1;},150);
    var one=p.prices&&p.prices[1],sv=one&&v&&m>1?Math.round((1-v/(one*m))*100):0;pe.innerHTML=v&&m>1?'ما يعادل '+(Math.round(v/m*10)/10)+' '+esc(o.currency||'₪')+' شهرياً'+(sv>0?'<span class="save">وفّر '+sv+'%</span>':''):(v?'تُدفع شهرياً':'');});}
  var cur=$('#dur .on');if(cur)pset(+cur.dataset.m);$$('#dur button').forEach(function(b){b.onclick=function(){pset(+b.dataset.m);};});
  var nm=$('#nmore');if(nm)nm.onclick=function(){$$('#nws [hidden]').forEach(function(x){x.hidden=false;x.classList.add('in');});nm.remove();};
  var q=$('#qr');if(q&&window.qrcode){try{var qr=qrcode(0,'M');qr.addData(q.dataset.u);qr.make();q.innerHTML=qr.createImgTag(6,8,'رمز واتساب');}catch(e){q.remove();}}
}
function home(){
  var h='';(C.sections||[]).forEach(function(s){if(s.show!==false&&R[s.id])h+=R[s.id]();});
  $('#main').innerHTML=h;homeWire();
  if(location.hash){var t=document.getElementById(location.hash.slice(1));if(t)setTimeout(function(){t.scrollIntoView();},50);}
}

/* ---------- مركز المساعدة ---------- */
function help(){
  var o=C.help||{},cats=o.cats||[],A=(o.articles||[]).filter(function(a){return a.show!==false;});
  var CN={};cats.forEach(function(c){CN[c.id]=c;});
  $('#main').innerHTML='<div class="phero"><div class="w"><h1>'+esc(o.title||'مركز المساعدة')+'</h1><p>'+md(o.text||'')+'</p><form class="srch" id="hs">'+ic('search')+'<input id="hq" placeholder="اكتب كلمة: الطابعة، الوزن، التفعيل…" aria-label="بحث"><button>بحث</button></form></div></div>'+
   '<div class="w"><div class="hwrap"><aside class="hside" id="side"></aside><div id="hv"></div></div></div>'+
   ((C.faq&&(C.faq.items||[]).length)?'<section class="s alt" id="faq" style="padding-top:60px"><div class="w">'+sh(C.faq)+'<div class="faq">'+C.faq.items.map(function(x){return '<details><summary>'+esc(x.q)+'<i>+</i></summary><div class="a">'+md(x.a)+'</div></details>';}).join('')+'</div></div></section>':'');
  function side(cur){$('#side').innerHTML='<a href="#"'+(!cur?' class="on"':'')+'>'+ic('book')+'كل الأقسام</a>'+cats.map(function(c){var L=A.filter(function(a){return a.cat===c.id;});return '<h4>'+esc(c.name)+'</h4><a href="#c='+esc(c.id)+'"'+(cur==='c='+c.id?' class="on"':'')+'>'+ic(c.icon)+'كل شروح '+esc(c.name)+' ('+L.length+')</a>'+L.map(function(a){return '<a href="#a='+esc(a.id)+'"'+(cur==='a='+a.id?' class="on"':'')+'><span>'+esc(a.icon||'📘')+'</span>'+esc(a.title)+'</a>';}).join('');}).join('');}
  function card(a,q){var cn=CN[a.cat]?CN[a.cat].name:'';var sn=(a.sections||[]).map(function(s){return s.h;}).filter(Boolean).slice(0,3).join('، ');return '<a class="ha" href="#a='+esc(a.id)+'"><em>'+esc(a.icon||'📘')+'</em><div><b>'+mark(a.title,q)+'</b><span>'+esc(cn)+(sn?' · '+esc(sn):'')+'</span></div></a>';}
  function mark(t,q){var s=esc(t);if(!q)return s;q.split(/\s+/).filter(Boolean).forEach(function(w){var e=esc(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');s=s.replace(new RegExp('('+e+')','g'),'<mark>$1</mark>');});return s;}
  function txt(a){return [a.title].concat((a.sections||[]).map(function(s){return s.h+' '+(s.lines||[]).join(' ');})).concat((a.tips||[]).map(function(t){return t.text;})).join(' ');}
  function norm(s){return String(s).replace(/[ًٌٍَُِّْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase();}
  function show(){
    var h=decodeURIComponent(location.hash.slice(1)),qs=/[?&]q=([^&]*)/.exec(location.search),v=$('#hv'),m;
    if(!h&&qs){h='q='+decodeURIComponent(qs[1].replace(/\+/g,' '));}
    side(h);
    if((m=/^a=(.+)$/.exec(h))){var a=A.filter(function(x){return x.id===m[1];})[0];if(!a){v.innerHTML='<div class="empty">الشرح غير موجود.</div>';return;}
      var L=A.filter(function(x){return x.cat===a.cat;}),i=L.indexOf(a),pv=L[i-1],nx=L[i+1],c=CN[a.cat]||{};
      v.innerHTML='<article class="art"><div class="crumb"><a href="#">المساعدة</a> › <a href="#c='+esc(a.cat)+'">'+esc(c.name||'')+'</a></div><h2><span>'+esc(a.icon||'📘')+'</span>'+esc(a.title)+'</h2>'+
        (a.sections||[]).map(function(s){return (s.h?'<h3>'+esc(s.h)+'</h3>':'')+'<ul>'+(s.lines||[]).map(function(l){return '<li>'+md(l)+'</li>';}).join('')+'</ul>';}).join('')+
        (a.tips||[]).map(function(t){return '<div class="tip tip-'+esc(t.kind||'tip')+'">'+({tip:'💡',warn:'⚠️',info:'ℹ️',rule:'⛔'}[t.kind]||'💡')+'<div>'+md(t.text)+'</div></div>';}).join('')+
        '<div class="anav">'+(pv?'<a href="#a='+esc(pv.id)+'"><span>السابق</span>'+esc(pv.title)+'</a>':'<span></span>')+(nx?'<a class="n" href="#a='+esc(nx.id)+'"><span>التالي</span>'+esc(nx.title)+'</a>':'')+'</div></article>';
      document.title=a.title+' | '+((C.site&&C.site.name)||'الكافي');scrollTo({top:$('.hwrap').offsetTop-80,behavior:'smooth'});return;}
    if((m=/^c=(.+)$/.exec(h))){var c2=CN[m[1]]||{name:''},L2=A.filter(function(x){return x.cat===m[1];});v.innerHTML='<h2 class="kf" style="font-size:30px;color:var(--wood2);margin-bottom:16px">'+esc(c2.name)+'</h2><div class="hgrid">'+L2.map(function(a){return card(a);}).join('')+'</div>';return;}
    if((m=/^q=(.*)$/.exec(h))){var q=m[1].trim();$('#hq').value=q;var W=norm(q).split(/\s+/).filter(Boolean);
      var R2=A.map(function(a){var t=norm(txt(a)),ti=norm(a.title),sc=0;W.forEach(function(w){if(ti.indexOf(w)>=0)sc+=5;if(t.indexOf(w)>=0)sc+=1;});return {a:a,s:W.every(function(w){return t.indexOf(w)>=0;})?sc:0};}).filter(function(x){return x.s>0;}).sort(function(x,y){return y.s-x.s;});
      v.innerHTML='<h2 class="kf" style="font-size:26px;color:var(--wood2);margin-bottom:16px">نتائج «'+esc(q)+'»: '+R2.length+'</h2>'+(R2.length?'<div class="hgrid">'+R2.map(function(x){return card(x.a,q);}).join('')+'</div>':'<div class="empty">لم نجد شرحاً بهذه الكلمات. جرّب كلمة أخرى، أو <a href="index.html#contact" style="color:var(--wood);font-weight:700">راسلنا</a>.</div>');return;}
    v.innerHTML=cats.map(function(c){var L=A.filter(function(a){return a.cat===c.id;});return '<h2 class="kf" style="font-size:28px;color:var(--wood2);margin:6px 0 14px;display:flex;align-items:center;gap:10px"><span class="ic" style="width:42px;height:42px;font-size:20px">'+ic(c.icon)+'</span>'+esc(c.name)+'</h2><div class="hgrid" style="margin-bottom:30px">'+L.map(function(a){return card(a);}).join('')+'</div>';}).join('');
  }
  $('#hs').onsubmit=function(e){e.preventDefault();var q=$('#hq').value.trim();location.hash=q?'q='+encodeURIComponent(q):'';};
  window.addEventListener('hashchange',show);show();
}

/* ---------- الخصوصية ---------- */
function privacy(){
  var p=C.privacy;if(!p||!(p.sections||[]).length)return;
  $('#pv').innerHTML='<h2 class="kf" style="font-size:34px;margin:0 0 6px">'+esc(p.title)+'</h2><p style="color:var(--mut)">آخر تحديث: '+fdate(p.updated)+'</p>'+
    p.sections.map(function(s){return '<h2>'+esc(s.h)+'</h2>'+String(s.text||'').split('\n').map(function(t){return '<p>'+md(t)+'</p>';}).join('');}).join('')+
    (p.en?'<div class="en"><h2 style="margin-top:0">Privacy Policy (English summary)</h2><p>'+md(p.en)+'</p></div>':'');
}

function seo(){var s=C.site||{};if(PAGE==='home'&&s.title)document.title=s.title;if(PAGE==='help')document.title=((C.help||{}).title||'مركز المساعدة')+' | '+(s.name||'');var d=$('meta[name="description"]');if(d&&s.description&&PAGE==='home')d.setAttribute('content',s.description);}
load().then(function(c){if(PREVIEW){var J=JSON.stringify(c).replace(/"img\/u\//g,'"https://raw.githubusercontent.com/kafi2wafi/Alkafi-app/main/docs/img/u/');c=JSON.parse(J);}C=c;theme();header();footer();seo();
  if(PAGE==='home')home();else if(PAGE==='help')help();else if(PAGE==='privacy')privacy();
  if(PREVIEW){var b=document.createElement('div');b.className='pv';b.textContent='معاينة من لوحة التحكم: هذه التغييرات لم تُنشر بعد';document.body.appendChild(b);}
  reveal();var l=$('#loading');if(l){l.style.opacity=0;setTimeout(function(){l.remove();},400);}
}).catch(function(e){var l=$('#loading');if(l)l.remove();if(PAGE!=='privacy'){$('#main').innerHTML='<div class="empty" style="padding:120px 20px">تعذّر تحميل محتوى الموقع. حدّث الصفحة بعد قليل.</div>';}console.error(e);});
})();
