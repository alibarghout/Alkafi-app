/* لوحة تحكم موقع الكافي
   - كل محتوى الموقع في docs/content.json داخل مستودع kafi2wafi/Alkafi-app.
   - اللوحة تحفظ بمفتاح وصول GitHub (Fine-grained) يُلصق مرة واحدة على كل جهاز، ويُشفَّر بكلمة سر المدير (PBKDF2 + AES-GCM) ويبقى على هذا الجهاز وحده.
   - اللوحة لا تكتب إلا داخل مجلد docs/ (المحتوى وصور img/u/)، ولا تلمس ملفات التحديث latest.json ولا الإصدارات. */
(function(){
'use strict';
var OWNER='kafi2wafi',REPO='Alkafi-app',BRANCH='main',CPATH='docs/content.json',API='https://api.github.com';
var VK='kafiAdminVault',DK='kafiSiteDraft',DBK='kafiSiteDraftBase',SK='kafiAdminSession',IDLE=30*60*1000;
var K=window.KAFI||{},ic=K.ic||function(){return '';},esc=K.esc||function(s){return String(s);};
var $=function(s,r){return (r||document).querySelector(s);},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
var app=$('#app');
var TOK=null,C=null,SHA=null,LOADED='',page='overview',dirty=false,lastAct=Date.now(),blobs={};

/* ---------- أدوات ---------- */
function toast(t,k){var e=$('#toast');e.textContent=t;e.className='on'+(k?' '+k:'');clearTimeout(e._t);e._t=setTimeout(function(){e.className='';},3200);}
function modal(title,text,btns){return new Promise(function(res){var m=document.createElement('div');m.className='mdl';m.innerHTML='<div class="bx"><h3>'+esc(title)+'</h3><p>'+text+'</p><div class="bt">'+btns.map(function(b,i){return '<button class="'+(b.p?'pb':'sb'+(b.d?' d':''))+'" data-i="'+i+'">'+esc(b.t)+'</button>';}).join('')+'</div></div>';
  m.onclick=function(e){var b=e.target.closest('[data-i]');if(b){m.remove();res(btns[+b.dataset.i].v);}else if(e.target===m){m.remove();res(null);}};document.body.appendChild(m);var f=$('.pb',m);if(f)f.focus();});}
function b64e(str){var b=new TextEncoder().encode(str),s='';for(var i=0;i<b.length;i+=0x8000)s+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(s);}
function b64d(b){var s=atob(b.replace(/\s/g,'')),a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return new TextDecoder().decode(a);}
function abToB64(ab){var b=new Uint8Array(ab),s='';for(var i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s);}
function b64ToAb(s){var t=atob(s),a=new Uint8Array(t.length);for(var i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a;}
function get(o,p){return p.split('.').reduce(function(x,k){return x==null?undefined:x[k];},o);}
function set(o,p,v){var a=p.split('.'),x=o;for(var i=0;i<a.length-1;i++){if(x[a[i]]==null||typeof x[a[i]]!=='object')x[a[i]]={};x=x[a[i]];}x[a[a.length-1]]=v;}
function clone(x){return JSON.parse(JSON.stringify(x));}
/* القسم 264: التاريخ يُكتب «24 ديسمبر 2026» لا 2026-12-24، لأن الأخير ينقلب في الصفحة العربية فيظهر 24-12-2026 */
var AR_M=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function fdate(s){var m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||'');return m?(+m[3])+' '+AR_M[+m[2]-1]+' '+m[1]:esc(s||'');}
function fmt(iso){try{var d=new Date(iso);return d.toLocaleString('ar-EG-u-nu-latn',{dateStyle:'medium',timeStyle:'short'});}catch(e){return iso;}}

/* ---------- التشفير ---------- */
function deriveKey(pw,salt){return crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']).then(function(k){return crypto.subtle.deriveKey({name:'PBKDF2',salt:salt,iterations:310000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);});}
function seal(pw,tok,login){var salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  return deriveKey(pw,salt).then(function(k){return crypto.subtle.encrypt({name:'AES-GCM',iv:iv},k,new TextEncoder().encode(tok));}).then(function(ct){localStorage.setItem(VK,JSON.stringify({v:1,salt:abToB64(salt),iv:abToB64(iv),ct:abToB64(ct),login:login||'',at:Date.now()}));});}
function unseal(pw){var v=JSON.parse(localStorage.getItem(VK)||'null');if(!v)return Promise.reject(new Error('novault'));
  return deriveKey(pw,b64ToAb(v.salt)).then(function(k){return crypto.subtle.decrypt({name:'AES-GCM',iv:b64ToAb(v.iv)},k,b64ToAb(v.ct));}).then(function(p){return new TextDecoder().decode(p);});}

/* ---------- GitHub ---------- */
function gh(method,path,body,tok){return fetch(API+path,{method:method,headers:{'Authorization':'Bearer '+(tok||TOK),'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:body?JSON.stringify(body):undefined,cache:'no-store'}).then(function(r){return r.text().then(function(t){var j=null;try{j=t?JSON.parse(t):null;}catch(e){}if(!r.ok){var e=new Error((j&&j.message)||('HTTP '+r.status));e.status=r.status;throw e;}return j;});});}
function guard(p){if(!/^docs\/[\w\-./]+$/.test(p)||p.indexOf('..')>=0)throw new Error('مسار غير مسموح: '+p);}
function getFile(p){guard(p);return gh('GET','/repos/'+OWNER+'/'+REPO+'/contents/'+encodeURI(p)+'?ref='+BRANCH+'&t='+Date.now());}
function putFile(p,b64,msg,sha){guard(p);var body={message:msg,content:b64,branch:BRANCH};if(sha)body.sha=sha;return gh('PUT','/repos/'+OWNER+'/'+REPO+'/contents/'+encodeURI(p),body);}
function errText(e){if(!e)return 'خطأ غير معروف';if(e.status===401)return 'مفتاح الوصول غير صالح أو انتهت مدته. أنشئ مفتاحاً جديداً من GitHub ثم «إزالة المفتاح من هذا الجهاز» وأدخله من جديد.';if(e.status===403||e.status===404)return 'المفتاح لا يملك صلاحية الكتابة على مستودع الموقع. تأكد أنه أُنشئ من حساب kafi2wafi للمستودع Alkafi-app بصلاحية Contents: Read and write.';if(e.status===409)return 'تغيّر المحتوى على GitHub منذ فتحت اللوحة. أعد تحميل اللوحة ثم احفظ.';if(/Failed to fetch|NetworkError/i.test(e.message))return 'لا يوجد اتصال بالإنترنت، أو انقطع الاتصال. حاول مرة أخرى.';return e.message;}

/* ---------- الجلسة ---------- */
function touch(){lastAct=Date.now();}
['click','keydown','input','touchstart'].forEach(function(ev){document.addEventListener(ev,touch,{passive:true});});
setInterval(function(){if(TOK&&Date.now()-lastAct>IDLE){lock('أُقفلت اللوحة بعد 30 دقيقة دون استعمال.');}},30000);
function lock(msg){TOK=null;try{sessionStorage.removeItem(SK);}catch(e){}loginScreen(msg);}

function karajiImg(){var k=(C&&C.karaji)||{};if(C&&k.adminLogin===false)return '';return '<img class="kj" src="'+esc(k.img||'img/karaji.webp')+'" alt="">';}
function shell(inner){app.innerHTML='<div class="login">'+karajiImg()+'<div class="lbox"><div class="lg"><img src="img/logo-192.png" alt=""><h1>لوحة تحكم موقع الكافي</h1></div>'+inner+'</div></div>';}

function setupScreen(msg){
  shell('<p class="s">إعداد هذا الجهاز مرة واحدة: اختر كلمة سر للوحة، والصق مفتاح الوصول من GitHub. المفتاح يُشفَّر بكلمة سرك ويبقى على هذا الجهاز وحده.</p>'+(msg?'<div class="err">'+esc(msg)+'</div>':'')+
   '<label class="fld"><span>كلمة السر الجديدة</span><input type="password" id="p1" autocomplete="new-password"><small>8 أحرف أو أرقام على الأقل.</small></label>'+
   '<label class="fld"><span>أعد كتابة كلمة السر</span><input type="password" id="p2" autocomplete="new-password"></label>'+
   '<label class="fld"><span>مفتاح الوصول من GitHub</span><input class="ltr" id="tk" placeholder="github_pat_..." autocomplete="off" spellcheck="false"><small>يبدأ بـ github_pat_ . خطوات إنشائه أرسلتها لك في المحادثة.</small></label>'+
   '<button class="pb w" id="go">تحقق واحفظ</button>');
  $('#go').onclick=function(){var p1=$('#p1').value,p2=$('#p2').value,tk=$('#tk').value.trim(),b=this;
    if(p1.length<8)return setupScreen('كلمة السر قصيرة: 8 أحرف أو أرقام على الأقل.');
    if(p1!==p2)return setupScreen('كلمتا السر غير متطابقتين.');
    if(!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(tk))return setupScreen('المفتاح غير صحيح الشكل. يجب أن يبدأ بـ github_pat_ .');
    b.disabled=true;b.innerHTML='<span class="spin"></span> جارٍ التحقق…';
    var login='';
    gh('GET','/user',null,tk).then(function(u){login=u.login;return gh('GET','/repos/'+OWNER+'/'+REPO,null,tk);}).then(function(r){
      return seal(p1,tk,login);}).then(function(){TOK=tk;try{sessionStorage.setItem(SK,tk);}catch(e){}toast('تم إعداد هذا الجهاز','good');start();})
    .catch(function(e){setupScreen(errText(e));});};
}
var tries=+(sessionStorage.getItem('kafiAdminTries')||0),waitUntil=+(sessionStorage.getItem('kafiAdminWait')||0);
function loginScreen(msg,ok){
  shell('<p class="s">اكتب كلمة سر اللوحة.</p>'+(msg?'<div class="'+(ok?'ok':'err')+'">'+esc(msg)+'</div>':'')+
   '<label class="fld"><span>كلمة السر</span><input type="password" id="pw" autocomplete="current-password"></label><button class="pb w" id="go">دخول</button>'+
   '<div class="lk">نسيت كلمة السر؟ <button id="fg">أعد إعداد هذا الجهاز</button></div>');
  var pw=$('#pw');pw.focus();pw.onkeydown=function(e){if(e.key==='Enter')$('#go').click();};
  $('#go').onclick=function(){var b=this;if(Date.now()<waitUntil)return loginScreen('محاولات كثيرة. انتظر '+Math.ceil((waitUntil-Date.now())/1000)+' ثانية.');
    b.disabled=true;b.innerHTML='<span class="spin"></span>';
    unseal(pw.value).then(function(t){TOK=t;tries=0;sessionStorage.setItem('kafiAdminTries',0);try{sessionStorage.setItem(SK,t);}catch(e){}start();})
    .catch(function(){tries++;sessionStorage.setItem('kafiAdminTries',tries);if(tries>=5){waitUntil=Date.now()+60000;sessionStorage.setItem('kafiAdminWait',waitUntil);tries=0;sessionStorage.setItem('kafiAdminTries',0);}loginScreen('كلمة السر غير صحيحة.');});};
  $('#fg').onclick=function(){modal('إعادة إعداد هذا الجهاز','سيُحذف المفتاح المشفّر من هذا الجهاز، وتحتاج مفتاح وصول من GitHub لتختار كلمة سر جديدة. محتوى الموقع لا يتأثر.',[{t:'أعد الإعداد',v:1,p:1},{t:'إلغاء',v:0}]).then(function(v){if(v){localStorage.removeItem(VK);setupScreen();}});};
}

/* ---------- التحميل والحفظ ---------- */
function loadContent(){
  return getFile(CPATH).then(function(f){SHA=f.sha;var txt=b64d(f.content);C=JSON.parse(txt);LOADED=JSON.stringify(C);
    var d=localStorage.getItem(DK),base=localStorage.getItem(DBK);
    if(d&&d!==LOADED){
      if(base===SHA){C=JSON.parse(d);dirty=true;toast('استرجعت تغييراتك غير المنشورة من آخر مرة');}
      else return modal('تغييرات قديمة غير منشورة','في هذا الجهاز تغييرات لم تُنشر، لكن محتوى الموقع تغيّر بعدها. ماذا تريد؟',[{t:'افتح المحتوى المنشور',v:'pub',p:1},{t:'استرجع تغييراتي القديمة',v:'old'}]).then(function(v){if(v==='old'){C=JSON.parse(d);dirty=true;}else{localStorage.removeItem(DK);}});
    }
  });
}
var saveT;
function changed(){dirty=JSON.stringify(C)!==LOADED;clearTimeout(saveT);saveT=setTimeout(function(){if(dirty){localStorage.setItem(DK,JSON.stringify(C));localStorage.setItem(DBK,SHA||'');}else{localStorage.removeItem(DK);}},400);status();}
function status(){var s=$('#st');if(s){s.textContent=dirty?'تغييرات غير منشورة':'كل شيء منشور';s.classList.toggle('dirty',dirty);}var b=$('#bar');if(b)b.classList.toggle('on',dirty);}
function validate(){var p=[];if(!get(C,'site.name'))p.push('اسم الموقع فارغ (المظهر).');if(!get(C,'download.mobile.link'))p.push('رابط تنزيل الموبايل فارغ (التنزيل).');if(!get(C,'download.desktop.link'))p.push('رابط تنزيل الحاسوب فارغ (التنزيل).');return p;}
function publish(){
  if(!dirty){toast('لا توجد تغييرات للنشر');return;}
  var pr=validate();
  modal('نشر التغييرات على الموقع؟',(pr.length?'<b>انتبه:</b><br>'+pr.map(esc).join('<br>')+'<br><br>':'')+'سيظهر المحتوى الجديد للزوار خلال دقيقة أو دقيقتين. يُحفظ كل نشر في «السجل» وتستطيع الرجوع إليه.',[{t:'انشر الآن',v:1,p:1},{t:'إلغاء',v:0}]).then(function(v){if(!v)return;
    var b=$('#pub');if(b){b.disabled=true;b.innerHTML='<span class="spin"></span> جارٍ النشر…';}
    var txt=JSON.stringify(C,null,1);
    getFile(CPATH).then(function(f){if(f.sha!==SHA){var e=new Error('conflict');e.status=409;throw e;}return putFile(CPATH,b64e(txt),'لوحة الموقع: تحديث المحتوى',SHA);})
    .then(function(r){SHA=r.content.sha;LOADED=JSON.stringify(C);dirty=false;localStorage.removeItem(DK);status();toast('نُشر. يظهر على الموقع خلال دقيقة أو دقيقتين','good');})
    .catch(function(e){modal('لم يُنشر',esc(errText(e)),[{t:'حسناً',v:1,p:1}]);})
    .then(function(){var b=$('#pub');if(b){b.disabled=false;b.innerHTML=ic('up')+' انشر';}});});
}
function preview(){localStorage.setItem(DK,JSON.stringify(C));localStorage.setItem(DBK,SHA||'');window.open('index.html?preview=1','_blank');}

/* ---------- رفع الصور ---------- */
function pickImage(maxW){return new Promise(function(res,rej){var i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=function(){var f=i.files[0];if(!f)return rej();var im=new Image(),u=URL.createObjectURL(f);im.onload=function(){var w=Math.min(maxW||1400,im.naturalWidth),h=Math.round(im.naturalHeight*w/im.naturalWidth),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);
  c.toBlob(function(bl){if(bl&&bl.type==='image/webp')return res(bl);c.toBlob(function(b2){res(b2);},f.type==='image/png'?'image/png':'image/jpeg',.88);},'image/webp',.86);};im.onerror=function(){rej(new Error('ملف الصورة غير صالح'));};im.src=u;};i.click();});}
function uploadImage(maxW){return pickImage(maxW).then(function(bl){if(bl.size>6*1024*1024)throw new Error('الصورة كبيرة جداً بعد التصغير.');toast('جارٍ رفع الصورة…');
  return bl.arrayBuffer().then(function(ab){var ext=bl.type==='image/webp'?'webp':bl.type==='image/png'?'png':'jpg',name='img/u/'+Date.now().toString(36)+'.'+ext;
    return putFile('docs/'+name,abToB64(ab),'لوحة الموقع: رفع صورة').then(function(){blobs[name]=URL.createObjectURL(bl);toast('رُفعت الصورة','good');return name;});});});}
function imgSrc(p){return blobs[p]||p||'';}

/* ---------- محرر الحقول ---------- */
var ICONS=Object.keys(window.KAFI_ICONS||{}).filter(function(k){return ['arrow','next','x','menu','up'].indexOf(k)<0;});
var MN={1:'شهر',3:'3 أشهر',6:'6 أشهر',12:'سنة'};
function field(f,obj,base){
  var k=f.k,p=base?base+'.'+k:k,v=k?get(obj,k):undefined,id='f'+Math.random().toString(36).slice(2,8),h='';
  var lab=function(){return '<span>'+esc(f.l)+'</span>';},hint=f.h?'<small>'+f.h+'</small>':'';
  switch(f.t){
  case 'h':return '<h3 style="margin:8px 0 12px;color:var(--wood);font-size:16px">'+esc(f.l)+'</h3>';
  case 'note':return '<div class="note">'+f.l+'</div>';
  case 'text':case 'url':case 'num':case 'date':
    return '<label class="fld">'+lab()+'<input data-p="'+p+'" data-t="'+f.t+'" '+(f.t==='num'?'type="number" inputmode="decimal"':f.t==='date'?'type="date"':'')+(f.t==='url'||f.ltr?' class="ltr"':'')+' value="'+esc(v==null?'':v)+'"'+(f.ph?' placeholder="'+esc(f.ph)+'"':'')+'>'+hint+'</label>';
  case 'area':return '<label class="fld">'+lab()+'<textarea data-p="'+p+'" rows="'+(f.r||3)+'">'+esc(v||'')+'</textarea>'+(hint||'<small>للخط العريض اكتب **النص**، وللرابط [النص](الرابط).</small>')+'</label>';
  case 'lines':return '<label class="fld">'+lab()+'<textarea data-p="'+p+'" data-t="lines" rows="'+(f.r||Math.max(3,(v||[]).length+1))+'">'+esc((v||[]).join('\n'))+'</textarea>'+(hint||'<small>كل سطر بند مستقل.</small>')+'</label>';
  case 'toggle':return '<label class="tg"><input type="checkbox" data-p="'+p+'" data-t="bool"'+(v!==false&&(v||f.def)?' checked':'')+'><i></i><b>'+esc(f.l)+'</b></label>';
  case 'select':return '<label class="fld">'+lab()+'<select data-p="'+p+'"'+(f.n?' data-t="num"':'')+'>'+f.o.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(v)===String(o[0])?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select>'+hint+'</label>';
  case 'color':return '<label class="fld">'+lab()+'<div class="colr"><input type="color" data-p="'+p+'" value="'+esc(v||'#000000')+'"><code>'+esc(v||'')+'</code></div></label>';
  case 'icon':return '<div class="fld">'+lab()+'<div class="icsel" data-icp="'+p+'">'+ICONS.map(function(n){return '<button type="button" data-ic="'+n+'" title="'+n+'"'+(n===v?' class="on"':'')+'>'+ic(n)+'</button>';}).join('')+'</div></div>';
  case 'img':return '<div class="fld">'+lab()+'<div class="imgf"><div class="pv'+(f.wide?' wide':'')+'" style="background-image:url(\''+esc(imgSrc(v))+'\')"></div><div class="bx"><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="sb sm" data-up="'+p+'" data-mw="'+(f.mw||1400)+'">'+ic('up')+' اختر صورة</button>'+(f.clear&&v?'<button type="button" class="sb sm d" data-clr="'+p+'">'+ic('x')+' إزالة</button>':'')+'</div><code>'+esc(v||'لا صورة')+'</code>'+hint+'</div></div></div>';
  case 'imgs':return '<div class="fld">'+lab()+'<div class="imgs">'+(v||[]).map(function(s,i){return '<div class="c"><div style="background-image:url(\''+esc(imgSrc(s))+'\')"></div><div class="x"><button type="button" title="تقديم" data-im="'+p+'|'+i+'|-1">'+ic('next')+'</button><button type="button" title="تأخير" data-im="'+p+'|'+i+'|1">'+ic('arrow')+'</button><button type="button" title="حذف" data-im="'+p+'|'+i+'|x">'+ic('x')+'</button></div></div>';}).join('')+'</div><button type="button" class="sb sm add" data-upa="'+p+'" data-mw="'+(f.mw||1400)+'">'+ic('up')+' أضف صورة</button>'+hint+'</div>';
  case 'prices':return '<div class="fld">'+lab()+'<div class="grid4">'+[1,3,6,12].map(function(m){return '<label class="fld"><span style="font-weight:400">'+MN[m]+'</span><input type="number" inputmode="decimal" data-p="'+p+'.'+m+'" data-t="num" value="'+esc(v&&v[m]!=null?v[m]:'')+'"></label>';}).join('')+'</div>'+hint+'</div>';
  case 'grid':return '<div class="grid2">'+f.f.map(function(x){return field(x,obj,base);}).join('')+'</div>';
  case 'group':{var sub=get(obj,k);if(sub==null||typeof sub!=='object'){sub={};set(obj,k,sub);}return '<div class="box">'+(f.l?'<h3>'+esc(f.l)+'</h3>':'')+f.f.map(function(x){return field(x,sub,p);}).join('')+'</div>';}
  case 'list':return list(f,v||[],p);
  }
  return '';
}
var OPEN={},FILT={};
function list(f,arr,p){
  var fl=FILT[p]||{},cat=fl.cat||'',q=(fl.q||'').trim();
  var idx=arr.map(function(_,i){return i;}).filter(function(i){var x=arr[i];if(f.catKey&&cat&&x[f.catKey]!==cat)return false;if(q&&JSON.stringify(x).indexOf(q)<0)return false;return true;});
  var h='<div class="fld">'+(f.l?'<span style="display:block;font-weight:800;color:var(--wood2);margin-bottom:8px">'+esc(f.l)+' <small style="color:var(--mut);font-weight:400">('+arr.length+')</small></span>':'')+(f.h?'<small style="display:block;color:var(--mut);margin:-4px 0 8px">'+f.h+'</small>':'');
  if(f.filter)h+='<div class="lf">'+(f.catKey?'<select data-lfc="'+p+'"><option value="">كل الأقسام</option>'+f.cats().map(function(c){return '<option value="'+esc(c[0])+'"'+(c[0]===cat?' selected':'')+'>'+esc(c[1])+'</option>';}).join('')+'</select>':'')+'<input data-lfq="'+p+'" placeholder="ابحث في القائمة…" value="'+esc(fl.q||'')+'"></div>';
  h+='<div class="lst">'+idx.map(function(i){var x=arr[i],ip=p+'.'+i,op=OPEN[ip];var tt=f.title?f.title(x,i):('عنصر '+(i+1));
    return '<div class="it'+(op?' open':'')+(x&&x.show===false?' off':'')+'" data-it="'+ip+'"><div class="ih" data-tog="'+ip+'"><span class="n">'+(i+1)+'</span><span class="t">'+tt+'</span><span class="tb">'+
      (f.noMove?'':'<button type="button" title="تقديم" data-mv="'+p+'|'+i+'|-1">'+ic('up')+'</button><button type="button" title="تأخير" data-mv="'+p+'|'+i+'|1" style="transform:rotate(180deg)">'+ic('up')+'</button>')+
      (f.noAdd?'':'<button type="button" title="نسخة" data-dup="'+p+'|'+i+'">'+ic('book')+'</button>')+(f.noDel?'':'<button type="button" class="d" title="حذف" data-del="'+p+'|'+i+'">'+ic('x')+'</button>')+
      '<button type="button" class="ch" title="فتح">'+ic('next').replace('<svg','<svg style="transform:rotate(90deg)"')+'</button></span></div>'+
      '<div class="ib">'+(op?f.f.map(function(sf){return field(sf,x,ip);}).join(''):'')+'</div></div>';}).join('')+'</div>';
  if(!f.noAdd)h+='<button type="button" class="sb add" data-add="'+p+'">'+ic('star')+' '+esc(f.addL||'أضف')+'</button>';
  return h+'</div>';
}
function listDef(p){/* يجد تعريف القائمة من مسارها في صفحة اليوم */var found=null;(function walk(fs,base){fs.forEach(function(f){var fp=f.k?(base?base+'.'+f.k:f.k):base;if(f.t==='list'&&fp===p.replace(/\.\d+(?=\.|$)/g,function(m){return m;}))found=f;
  if(f.f&&f.t!=='list')walk(f.f,f.t==='group'?fp:base);});})(PAGES[page].f||[],'');
  if(found)return found;/* قائمة داخل قائمة: نبحث بالمفتاح الأخير */var last=p.split('.').filter(function(s){return !/^\d+$/.test(s);}).pop();(function walk2(fs){fs.forEach(function(f){if(f.t==='list'&&f.k===last)found=found||f;if(f.f)walk2(f.f);});})(PAGES[page].f||[]);return found;}

/* ---------- الصفحات ---------- */
var CATS=function(){return ((C.help||{}).cats||[]).map(function(c){return [c.id,c.name];});};
var ANN=[{t:'toggle',k:'show',l:'يظهر على الموقع'},{t:'area',k:'text',l:'نص الإعلان',r:2},{t:'grid',f:[{t:'text',k:'button',l:'نص الزر (اختياري)'},{t:'url',k:'link',l:'رابط الزر',h:'مثال: #download أو #plans أو help.html'}]},{t:'grid',f:[{t:'date',k:'start',l:'يبدأ في (اختياري)'},{t:'date',k:'end',l:'ينتهي في (اختياري)'}]}];
var PAGES={
 overview:{n:'نظرة عامة',i:'chart',g:'اللوحة'},
 sections:{n:'الأقسام وترتيبها',i:'menu',g:'اللوحة',d:'رتّب أقسام الرئيسية، وأخفِ ما لا تريده، واكتب اسمه في القائمة العلوية (اتركه فارغاً ليبقى خارج القائمة).',
   f:[{t:'list',k:'sections',l:'أقسام الصفحة الرئيسية',noAdd:1,noDel:1,title:function(x){return esc(x.name)+(x.show===false?'<small>مخفي</small>':'')+(x.nav?'<small>في القائمة: '+esc(x.nav)+'</small>':'');},f:[{t:'toggle',k:'show',l:'يظهر على الموقع'},{t:'text',k:'nav',l:'اسمه في القائمة العلوية',h:'اتركه فارغاً فلا يظهر في القائمة.'}]}]},
 ann:{n:'الإعلانات',i:'bell',g:'المحتوى',d:'شريط ذهبي أعلى كل صفحات الموقع. يظهر أول إعلان فعّال في تاريخه، ويختفي وحده بعد تاريخ النهاية.',
   f:[{t:'list',k:'announcements',l:'الإعلانات',addL:'إعلان جديد',add:{show:true,text:'',button:'',link:'',start:'',end:''},title:function(x){return esc(x.text||'إعلان')+(x.show===false?'<small>مخفي</small>':'')+(x.end?'<small>حتى '+fdate(x.end)+'</small>':'');},f:ANN}]},
 hero:{n:'الواجهة',i:'star',g:'المحتوى',d:'أول ما يراه الزائر: العنوان والأزرار وصور الحاسوب والهاتف المتحركة.',
   f:[{t:'group',k:'hero',l:'النصوص',f:[{t:'text',k:'badge',l:'الشارة الصغيرة'},{t:'text',k:'title',l:'العنوان الكبير'},{t:'text',k:'subtitle',l:'العنوان الفرعي'},{t:'area',k:'lead',l:'الفقرة',r:2},{t:'grid',f:[{t:'text',k:'btn1',l:'زر الموبايل'},{t:'text',k:'btn1sub',l:'تحته'},{t:'text',k:'btn2',l:'زر الحاسوب'},{t:'text',k:'btn2sub',l:'تحته'}]},{t:'lines',k:'checks',l:'العلامات تحت الأزرار'}]},
     {t:'group',k:'hero',l:'الصور المتحركة',f:[{t:'imgs',k:'desktopSlides',l:'صور شاشة الحاسوب',mw:1440,h:'بعرض الحاسوب (1440×860 تقريباً).'},{t:'imgs',k:'phoneSlides',l:'صور شاشة الهاتف',mw:600,h:'بطول الهاتف (390×844 تقريباً).'},{t:'num',k:'slideSeconds',l:'ثوانٍ بين الصورة والتالية'}]},
     {t:'list',k:'strip',l:'الشريط المختصر تحت الواجهة',addL:'بطاقة',add:{icon:'star',title:'',text:''},title:function(x){return esc(x.title);},f:[{t:'icon',k:'icon',l:'الأيقونة'},{t:'grid',f:[{t:'text',k:'title',l:'العنوان'},{t:'text',k:'text',l:'السطر الصغير'}]}]}]},
 why:{n:'ما يميّزه',i:'heart',g:'المحتوى',f:[{t:'group',k:'why',l:'رأس القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]},{t:'area',k:'text',l:'الوصف',r:2}]},
   {t:'list',k:'why.cards',l:'البطاقات',addL:'بطاقة',add:{icon:'star',title:'',text:''},title:function(x){return esc(x.title);},f:[{t:'icon',k:'icon',l:'الأيقونة'},{t:'text',k:'title',l:'العنوان'},{t:'area',k:'text',l:'النص',r:3}]}]},
 screens:{n:'الشاشات',i:'phone',g:'المحتوى',d:'معرض صور البرنامج: تبويب للموبايل وتبويب للحاسوب.',f:[{t:'group',k:'screens',l:'رأس القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]},{t:'area',k:'text',l:'الوصف',r:2}]},
   {t:'list',k:'screens.mobile',l:'صور الموبايل',addL:'صورة موبايل',add:{img:'',title:'',text:''},title:function(x){return esc(x.title);},f:[{t:'img',k:'img',l:'الصورة',mw:600},{t:'grid',f:[{t:'text',k:'title',l:'العنوان'},{t:'text',k:'text',l:'الوصف'}]}]},
   {t:'list',k:'screens.desktop',l:'صور الحاسوب',addL:'صورة حاسوب',add:{img:'',title:'',text:''},title:function(x){return esc(x.title);},f:[{t:'img',k:'img',l:'الصورة',mw:1440,wide:1},{t:'grid',f:[{t:'text',k:'title',l:'العنوان'},{t:'text',k:'text',l:'الوصف'}]}]}]},
 features:{n:'المميزات',i:'check',g:'المحتوى',f:[{t:'group',k:'features',l:'رأس القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]},{t:'area',k:'text',l:'الوصف',r:2}]},
   {t:'list',k:'features.groups',l:'المجموعات',addL:'مجموعة',add:{icon:'star',title:'',items:[]},title:function(x){return esc(x.title);},f:[{t:'icon',k:'icon',l:'الأيقونة'},{t:'text',k:'title',l:'العنوان'},{t:'lines',k:'items',l:'البنود'}]}]},
 download:{n:'التنزيل',i:'download',g:'المحتوى',d:'رابطا التنزيل يظهران في الواجهة وفي قسم التنزيل.',f:[{t:'group',k:'download',l:'رأس القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]},{t:'area',k:'text',l:'الوصف',r:2}]},
   {t:'group',k:'download.mobile',l:'نسخة الموبايل',f:[{t:'text',k:'title',l:'العنوان'},{t:'area',k:'text',l:'الوصف',r:2},{t:'lines',k:'items',l:'البنود'},{t:'text',k:'button',l:'نص الزر'},{t:'url',k:'link',l:'رابط التنزيل'},{t:'text',k:'guide',l:'رقم شرح التثبيت في المساعدة',ltr:1,h:'مثل m1. يظهر في عنوان الشرح داخل لوحة «مركز المساعدة».'},{t:'img',k:'img',l:'الصورة',mw:600}]},
   {t:'group',k:'download.desktop',l:'تطبيق الحاسوب',f:[{t:'text',k:'title',l:'العنوان'},{t:'area',k:'text',l:'الوصف',r:2},{t:'lines',k:'items',l:'البنود'},{t:'text',k:'button',l:'نص الزر'},{t:'url',k:'link',l:'رابط التنزيل'},{t:'text',k:'guide',l:'رقم شرح التشغيل في المساعدة',ltr:1},{t:'img',k:'img',l:'الصورة',mw:1440,wide:1}]}]},
 plans:{n:'الباقات والأسعار',i:'tag',g:'المحتوى',d:'الأسعار هنا للعرض في الموقع فقط. أسعار التفعيل داخل البرنامج تبقى كما هي في البرنامج.',f:[{t:'group',k:'plans',l:'رأس القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]},{t:'area',k:'text',l:'الوصف',r:2},{t:'grid',f:[{t:'text',k:'promoBadge',l:'الشارة الخضراء'},{t:'text',k:'currency',l:'رمز العملة'}]},{t:'area',k:'promoText',l:'ملاحظة تحت الأسعار',r:2},{t:'select',k:'defaultMonths',l:'المدة المختارة عند الفتح',n:1,o:[[1,'شهر'],[3,'3 أشهر'],[6,'6 أشهر'],[12,'سنة']]},{t:'area',k:'trial',l:'سطر التجربة المجانية',r:2}]},
   {t:'list',k:'plans.list',l:'الباقات',addL:'باقة',add:{name:'',tag:'',featured:false,text:'',prices:{1:'',3:'',6:'',12:''},items:[]},title:function(x){return esc(x.name)+(x.featured?'<small>مميّزة</small>':'');},f:[{t:'grid',f:[{t:'text',k:'name',l:'اسم الباقة'},{t:'text',k:'tag',l:'الشارة فوقها (اختياري)'}]},{t:'toggle',k:'featured',l:'تظهر مميّزة بإطار ذهبي'},{t:'area',k:'text',l:'الوصف',r:2},{t:'prices',k:'prices',l:'السعر لكل مدة',h:'اترك المدة فارغة إن لم تكن متاحة.'},{t:'lines',k:'items',l:'ما تتضمنه'}]}]},
 start:{n:'خطوات البداية',i:'clock',g:'المحتوى',f:[{t:'group',k:'start',l:'رأس القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]},{t:'toggle',k:'karaji',l:'صورة أبي بكر الكرجي بجانب الخطوات'}]},
   {t:'list',k:'start.steps',l:'الخطوات',addL:'خطوة',add:{title:'',text:''},title:function(x){return esc(x.title);},f:[{t:'text',k:'title',l:'العنوان'},{t:'area',k:'text',l:'النص',r:3}]}]},
 karaji:{n:'صورة الكرجي',i:'book',g:'المحتوى',d:'تظهر دون أي نص، ملاصقة لحافة الشاشة. يُفضَّل PNG شفاف الخلفية.',f:[{t:'group',k:'karaji',l:'الصورة',f:[{t:'img',k:'img',l:'الصورة',mw:900},{t:'toggle',k:'adminLogin',l:'تظهر أيضاً في شاشة دخول اللوحة'}]},{t:'note',l:'لإخفائها من الرئيسية: «خطوات البداية» ← أطفئ «صورة أبي بكر الكرجي بجانب الخطوات».'}]},
 help:{n:'مركز المساعدة',i:'book',g:'المساعدة',d:'الشروح التي تظهر في صفحة المساعدة. كل شرح أقسام، وكل قسم عنوان وبنود.',f:[{t:'group',k:'help',l:'رأس القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]},{t:'area',k:'text',l:'الوصف',r:2}]},
   {t:'list',k:'help.cats',l:'أقسام المساعدة',noAdd:1,noDel:1,title:function(x){return esc(x.name);},f:[{t:'text',k:'name',l:'الاسم'},{t:'icon',k:'icon',l:'الأيقونة'}]},
   {t:'list',k:'help.articles',l:'الشروح',filter:1,catKey:'cat',cats:CATS,addL:'شرح جديد',add:function(){return {id:newId(),cat:(FILT['help.articles']||{}).cat||'mobile',icon:'📘',title:'شرح جديد',show:true,sections:[{h:'',lines:['']}],tips:[]};},
    title:function(x){var c=CATS().filter(function(c){return c[0]===x.cat;})[0];return esc(x.icon||'')+' '+esc(x.title)+'<small>'+esc(c?c[1]:'')+' · '+esc(x.id)+'</small>'+(x.show===false?'<small>مخفي</small>':'');},
    f:[{t:'toggle',k:'show',l:'يظهر على الموقع'},{t:'grid',f:[{t:'text',k:'title',l:'عنوان الشرح'},{t:'text',k:'icon',l:'رمز تعبيري',h:'مثل 🛒 أو 🖨️'}]},{t:'select',k:'cat',l:'القسم',o:[['mobile','نسخة الموبايل'],['desktop','نسخة الحاسوب'],['license','الترخيص والدفع']]},
      {t:'list',k:'sections',l:'أقسام الشرح',addL:'قسم',add:{h:'',lines:['']},title:function(x){return esc(x.h||'(بلا عنوان)')+'<small>'+(x.lines||[]).length+' بنود</small>';},f:[{t:'text',k:'h',l:'عنوان القسم'},{t:'lines',k:'lines',l:'البنود'}]},
      {t:'list',k:'tips',l:'الصناديق الملوّنة',addL:'صندوق',add:{kind:'tip',text:''},title:function(x){return ({tip:'💡 نصيحة',warn:'⚠️ تنبيه',info:'ℹ️ معلومة',rule:'⛔ قاعدة'}[x.kind]||'')+'<small>'+esc((x.text||'').slice(0,50))+'</small>';},f:[{t:'select',k:'kind',l:'النوع',o:[['tip','💡 نصيحة (أخضر)'],['warn','⚠️ تنبيه (برتقالي)'],['info','ℹ️ معلومة (أزرق)'],['rule','⛔ قاعدة (أحمر)']]},{t:'area',k:'text',l:'النص',r:2}]}]}]},
 faq:{n:'الأسئلة الشائعة',i:'chat',g:'المساعدة',f:[{t:'group',k:'faq',l:'رأس القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]}]},
   {t:'list',k:'faq.items',l:'الأسئلة',addL:'سؤال',add:{q:'',a:''},title:function(x){return esc(x.q);},f:[{t:'text',k:'q',l:'السؤال'},{t:'area',k:'a',l:'الجواب',r:3}]}]},
 news:{n:'الأخبار',i:'bell',g:'المحتوى',d:'تظهر أحدث ثلاثة في الرئيسية، والباقي بزر «عرض كل الأخبار». الخبر يختفي وحده بعد تاريخ النهاية.',f:[{t:'group',k:'news',l:'رأس القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]}]},
   {t:'list',k:'news.posts',l:'الأخبار',filter:1,addL:'خبر جديد',add:function(){return {show:true,date:new Date().toISOString().slice(0,10),tag:'',title:'',text:'',img:'',link:'',start:'',end:''};},title:function(x){return esc(x.title||'خبر')+'<small>'+fdate(x.date||'')+'</small>'+(x.show===false?'<small>مخفي</small>':'');},
    f:[{t:'toggle',k:'show',l:'يظهر على الموقع'},{t:'grid',f:[{t:'date',k:'date',l:'التاريخ'},{t:'text',k:'tag',l:'التصنيف',ph:'تحديث، عرض، إرشاد…'}]},{t:'text',k:'title',l:'العنوان'},{t:'area',k:'text',l:'النص',r:3},{t:'img',k:'img',l:'صورة (اختيارية)',mw:1200,wide:1,clear:1},{t:'url',k:'link',l:'رابط «اقرأ المزيد» (اختياري)'},{t:'grid',f:[{t:'date',k:'start',l:'يظهر من (اختياري)'},{t:'date',k:'end',l:'يختفي بعد (اختياري)'}]}]}]},
 contact:{n:'تواصل معنا',i:'mail',g:'المحتوى',d:'رقم واتساب لا يُكتب في الموقع: يظهر زراً ورمز QR فقط.',f:[{t:'group',k:'contact',l:'القسم',f:[{t:'grid',f:[{t:'text',k:'kicker',l:'الكلمة الصغيرة'},{t:'text',k:'title',l:'العنوان'}]},{t:'area',k:'text',l:'الوصف',r:2},{t:'text',k:'email',l:'البريد الإلكتروني',ltr:1},{t:'text',k:'whatsapp',l:'رقم واتساب بالصيغة الدولية',ltr:1,ph:'970XXXXXXXXX',h:'أرقام فقط، يبدأ بـ 970 أو 972.'},{t:'text',k:'whatsappText',l:'الرسالة الجاهزة عند فتح واتساب'},{t:'toggle',k:'showQr',l:'إظهار رمز QR'}]},
   {t:'group',k:'footer',l:'التذييل',f:[{t:'area',k:'text',l:'سطر التذييل',r:2}]}]},
 privacy:{n:'سياسة الخصوصية',i:'shield',g:'الصفحات',d:'صفحة privacy.html. رابطها مسجّل في Google Cloud، فلا تحذف أقسامها الأساسية.',f:[{t:'group',k:'privacy',l:'الصفحة',f:[{t:'text',k:'title',l:'العنوان'},{t:'date',k:'updated',l:'تاريخ آخر تحديث'}]},
   {t:'list',k:'privacy.sections',l:'الأقسام',addL:'قسم',add:{h:'',text:''},title:function(x){return esc(x.h);},f:[{t:'text',k:'h',l:'العنوان'},{t:'area',k:'text',l:'النص',r:5,h:'كل سطر فقرة. للخط العريض **النص**، وللرابط [النص](الرابط).'}]},
   {t:'group',k:'privacy',l:'الملخص الإنجليزي',f:[{t:'area',k:'en',l:'English summary',r:6}]}]},
 look:{n:'المظهر والهوية',i:'star',g:'الإعدادات',f:[{t:'group',k:'site',l:'الهوية',f:[{t:'grid',f:[{t:'text',k:'name',l:'اسم الموقع الكامل'},{t:'text',k:'short',l:'الاسم المختصر في الشريط العلوي'}]},{t:'img',k:'logo',l:'الشعار',mw:400},{t:'text',k:'copyright',l:'سطر الحقوق'},{t:'toggle',k:'motion',l:'الحركة في الموقع (ظهور الأقسام، تبدّل الصور، الطفو)'}]},
   {t:'group',k:'site.colors',l:'الألوان',f:[{t:'grid',f:[{t:'color',k:'wood',l:'البني الأساسي'},{t:'color',k:'wood2',l:'البني الغامق'},{t:'color',k:'gold',l:'الذهبي'},{t:'color',k:'gold2',l:'الذهبي الفاتح'},{t:'color',k:'cream',l:'لون الخلفية'}]}]}]},
 seo:{n:'البحث والمشاركة',i:'search',g:'الإعدادات',d:'ما يظهر في نتائج Google وعند مشاركة رابط الموقع في واتساب.',f:[{t:'group',k:'site',l:'',f:[{t:'text',k:'title',l:'عنوان الصفحة في نتائج البحث'},{t:'area',k:'description',l:'الوصف في نتائج البحث',r:3,h:'نحو 150 حرفاً.'},{t:'url',k:'ogImage',l:'صورة المشاركة (رابط كامل)'}]}]},
 history:{n:'السجل والاسترجاع',i:'clock',g:'الإعدادات'},
 security:{n:'الأمان والنسخ',i:'lock',g:'الإعدادات'}
};
function newId(){var n=0;((C.help||{}).articles||[]).forEach(function(a){var m=/(\d+)$/.exec(a.id||'');if(m)n=Math.max(n,+m[1]);});return 'x'+(n+1)+Math.random().toString(36).slice(2,4);}

/* ---------- الإطار والتنقل ---------- */
function start(){
  app.innerHTML='<div class="boot"><img src="img/logo-192.png" alt=""></div>';
  loadContent().then(function(){frame();go(page);}).catch(function(e){if(e&&e.status===401){lock(errText(e));return;}app.innerHTML='<div class="login"><div class="lbox"><div class="err">'+esc(errText(e))+'</div><button class="pb w" onclick="location.reload()">أعد المحاولة</button></div></div>';});
}
function frame(){
  var G={};Object.keys(PAGES).forEach(function(k){var g=PAGES[k].g;(G[g]=G[g]||[]).push(k);});
  app.innerHTML='<div class="top"><button class="mb" id="mb">'+ic('menu')+'</button><span class="lg"><img src="img/logo-192.png" alt="">لوحة الموقع</span><span class="st" id="st"></span><span class="sp"></span>'+
   '<a class="sb hm" href="index.html" target="_blank">'+ic('next')+' فتح الموقع</a><button class="sb" id="pvw">'+ic('search')+' معاينة</button><button class="pb" id="pub">'+ic('up')+' انشر</button></div>'+
   '<div class="lay"><aside class="side" id="side">'+Object.keys(G).map(function(g){return '<h5>'+esc(g)+'</h5>'+G[g].map(function(k){return '<button data-go="'+k+'">'+ic(PAGES[k].i)+esc(PAGES[k].n)+'</button>';}).join('');}).join('')+
   '<h5>الجلسة</h5><button id="lockb">'+ic('lock')+'قفل اللوحة</button></aside><main class="main" id="main"></main></div>'+
   '<div class="bar" id="bar"><span>لديك تغييرات غير منشورة</span><button class="sb" id="pvw2" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.3)">معاينة</button><button class="sb" id="undo" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.3)">تجاهلها</button><button class="pb" id="pub2">انشر</button></div>';
  $('#side').onclick=function(e){var b=e.target.closest('[data-go]');if(b){go(b.dataset.go);$('#side').classList.remove('on');}};
  $('#mb').onclick=function(){$('#side').classList.toggle('on');};
  $('#pub').onclick=$('#pub2').onclick=publish;$('#pvw').onclick=$('#pvw2').onclick=preview;
  $('#lockb').onclick=function(){lock('أُقفلت اللوحة.');};
  $('#undo').onclick=function(){modal('تجاهل التغييرات؟','ستعود اللوحة إلى المحتوى المنشور الآن على الموقع.',[{t:'تجاهلها',v:1,d:1},{t:'إلغاء',v:0}]).then(function(v){if(v){C=JSON.parse(LOADED);localStorage.removeItem(DK);changed();go(page);}});};
  status();
  window.onbeforeunload=function(){if(dirty)return 'لديك تغييرات غير منشورة';};
}
function go(k){page=k;$$('#side [data-go]').forEach(function(b){b.classList.toggle('on',b.dataset.go===k);});var P=PAGES[k],m=$('#main');
  if(k==='overview')return overview();if(k==='history')return history();if(k==='security')return security();
  m.innerHTML='<div class="ph"><div><h2>'+esc(P.n)+'</h2>'+(P.d?'<p>'+esc(P.d)+'</p>':'')+'</div></div><div id="form">'+P.f.map(function(f){return f.t==='list'?'<div class="box">'+field(f,C,'')+'</div>':field(f,C,'');}).join('')+'</div>';
  wire($('#form'));scrollTo(0,0);}
function rerender(){var y=scrollY;go(page);scrollTo(0,y);}
function wire(root){
  root.oninput=function(e){var t=e.target,p=t.dataset.p;if(!p)return;var v=t.value;
    if(t.dataset.t==='lines')v=v.split('\n').map(function(s){return s.trim();}).filter(function(s,i,a){return s||i<a.length-1;});
    else if(t.dataset.t==='num')v=v===''?'':+v;else if(t.dataset.t==='bool')v=t.checked;
    if(t.type==='color'){var cd=t.parentNode.querySelector('code');if(cd)cd.textContent=v;}
    set(C,p,v);changed();
    var it=t.closest('.it');if(it&&(t.dataset.t==='bool'))it.classList.toggle('off',!t.checked&&/\.show$/.test(p));};
  root.onchange=function(e){var t=e.target;if(t.dataset.t==='lines'){set(C,t.dataset.p,t.value.split('\n').map(function(s){return s.trim();}).filter(Boolean));changed();}
    if(t.dataset.lfc!=null){FILT[t.dataset.lfc]=FILT[t.dataset.lfc]||{};FILT[t.dataset.lfc].cat=t.value;rerender();}
    if(t.tagName==='SELECT'&&t.dataset.p)rerenderSoon();};
  root.onkeyup=function(e){var t=e.target;if(t.dataset.lfq!=null){FILT[t.dataset.lfq]=FILT[t.dataset.lfq]||{};FILT[t.dataset.lfq].q=t.value;clearTimeout(t._t);t._t=setTimeout(function(){rerender();var n=$('[data-lfq="'+t.dataset.lfq+'"]');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}},350);}};
  root.onclick=function(e){var b;
    if((b=e.target.closest('[data-ic]'))){var pp=b.parentNode.dataset.icp;set(C,pp,b.dataset.ic);changed();$$('button',b.parentNode).forEach(function(x){x.classList.toggle('on',x===b);});return;}
    if((b=e.target.closest('[data-mv]'))){e.stopPropagation();var a=b.dataset.mv.split('|'),arr=get(C,a[0]),i=+a[1],j=i+(+a[2]);if(j<0||j>=arr.length)return;var x=arr.splice(i,1)[0];arr.splice(j,0,x);var oi=OPEN[a[0]+'.'+i],oj=OPEN[a[0]+'.'+j];OPEN[a[0]+'.'+j]=oi;OPEN[a[0]+'.'+i]=oj;changed();rerender();return;}
    if((b=e.target.closest('[data-del]'))){e.stopPropagation();var d=b.dataset.del.split('|');modal('حذف هذا العنصر؟','يُحذف من اللوحة الآن، ولا يختفي من الموقع إلا بعد «انشر». وتستطيع «تجاهل التغييرات» قبل النشر.',[{t:'احذف',v:1,d:1},{t:'إلغاء',v:0}]).then(function(v){if(!v)return;get(C,d[0]).splice(+d[1],1);OPEN={};changed();rerender();});return;}
    if((b=e.target.closest('[data-dup]'))){e.stopPropagation();var u=b.dataset.dup.split('|'),ar=get(C,u[0]),cp=clone(ar[+u[1]]);if(cp.id)cp.id=newId();ar.splice(+u[1]+1,0,cp);OPEN={};OPEN[u[0]+'.'+(+u[1]+1)]=1;changed();rerender();return;}
    if((b=e.target.closest('[data-add]'))){var lp=b.dataset.add,def=listDef(lp),arr2=get(C,lp);if(!arr2){arr2=[];set(C,lp,arr2);}var n=def&&def.add?(typeof def.add==='function'?def.add():clone(def.add)):{};arr2.push(n);OPEN={};OPEN[lp+'.'+(arr2.length-1)]=1;FILT[lp]=FILT[lp]?{cat:FILT[lp].cat}:{};changed();rerender();setTimeout(function(){var el=$('[data-it="'+lp+'.'+(arr2.length-1)+'"]');if(el)el.scrollIntoView({behavior:'smooth',block:'center'});},50);return;}
    if((b=e.target.closest('[data-tog]'))){var ip=b.dataset.tog;OPEN[ip]=!OPEN[ip];rerender();return;}
    if((b=e.target.closest('[data-up]'))){var up=b.dataset.up;uploadImage(+b.dataset.mw).then(function(nm){set(C,up,nm);changed();rerender();}).catch(function(er){if(er)toast(errText(er),'bad');});return;}
    if((b=e.target.closest('[data-clr]'))){set(C,b.dataset.clr,'');changed();rerender();return;}
    if((b=e.target.closest('[data-upa]'))){var ua=b.dataset.upa;uploadImage(+b.dataset.mw).then(function(nm){var l=get(C,ua)||[];l.push(nm);set(C,ua,l);changed();rerender();}).catch(function(er){if(er)toast(errText(er),'bad');});return;}
    if((b=e.target.closest('[data-im]'))){var q=b.dataset.im.split('|'),L=get(C,q[0]),k=+q[1];if(q[2]==='x')L.splice(k,1);else{var t2=k+(+q[2]);if(t2<0||t2>=L.length)return;var y=L.splice(k,1)[0];L.splice(t2,0,y);}changed();rerender();return;}
  };
}
var rrT;function rerenderSoon(){clearTimeout(rrT);rrT=setTimeout(rerender,50);}

/* ---------- صفحات خاصة ---------- */
function overview(){
  var A=((C.help||{}).articles||[]),live=function(x){var t=new Date().toISOString().slice(0,10);return x.show!==false&&(!x.start||t>=x.start)&&(!x.end||t<=x.end);};
  var an=(C.announcements||[]).filter(live).length,nw=((C.news||{}).posts||[]).filter(live).length,sc=(C.sections||[]).filter(function(s){return s.show!==false;}).length;
  $('#main').innerHTML='<div class="ph"><div><h2>أهلاً بك في لوحة الموقع</h2><p>عدّل أي قسم من القائمة، ثم اضغط «معاينة» لترى الموقع قبل النشر، ثم «انشر» ليراه الزوار.</p></div></div>'+
   '<div class="cards"><div class="kpi"><b>'+sc+'</b><span>قسماً ظاهراً في الرئيسية</span></div><div class="kpi"><b>'+A.filter(function(a){return a.show!==false;}).length+'</b><span>شرحاً في مركز المساعدة</span></div><div class="kpi"><b>'+nw+'</b><span>خبراً ظاهراً</span></div><div class="kpi"><b>'+an+'</b><span>إعلاناً فعّالاً</span></div></div>'+
   '<div class="box"><h3>'+ic('star')+'أعمال سريعة</h3><div class="qk"><button data-q="ann">'+ic('bell')+'غيّر شريط الإعلان</button><button data-q="news">'+ic('bell')+'أضف خبراً</button><button data-q="plans">'+ic('tag')+'عدّل الأسعار</button><button data-q="help">'+ic('book')+'عدّل شرحاً في المساعدة</button><button data-q="screens">'+ic('phone')+'بدّل صور الشاشات</button><button data-q="sections">'+ic('menu')+'رتّب الأقسام وأخفِها</button></div></div>'+
   '<div class="box"><h3>'+ic('shield')+'كيف تعمل اللوحة</h3><ol style="padding-right:20px;color:#4a3a2a;line-height:2">'+
   '<li>تعديلاتك تُحفظ في هذا الجهاز أولاً، فلا تضيع لو أغلقت الصفحة.</li><li>«معاينة» تفتح الموقع بتعديلاتك في تبويب جديد، والزوار لا يرونها بعد.</li><li>«انشر» يرفعها إلى الموقع، فتظهر للزوار خلال دقيقة أو دقيقتين.</li><li>كل نشر محفوظ في «السجل والاسترجاع»، فتستطيع الرجوع إلى أي نسخة سابقة.</li><li>الصورة التي تختارها تُصغَّر وتُرفع فوراً، وتظهر في الموقع بعد «انشر».</li></ol></div>';
  $('#main').onclick=function(e){var b=e.target.closest('[data-q]');if(b)go(b.dataset.q);};
}
function history(){
  var m=$('#main');m.innerHTML='<div class="ph"><div><h2>السجل والاسترجاع</h2><p>كل نشر من اللوحة. «معاينة» تفتح الموقع بتلك النسخة، و«استرجاع» يضعها في اللوحة لتنشرها من جديد.</p></div></div><div class="box" id="hb"><span class="spin"></span></div>';
  gh('GET','/repos/'+OWNER+'/'+REPO+'/commits?path='+encodeURIComponent(CPATH)+'&sha='+BRANCH+'&per_page=30').then(function(L){
    $('#hb').innerHTML=L.length?'<div class="hist">'+L.map(function(c,i){return '<div class="hr"><div class="m"><b>'+esc(c.commit.message.split('\n')[0])+(i===0?' <small style="color:var(--ok)">(المنشور الآن)</small>':'')+'</b><span>'+esc(fmt(c.commit.author.date))+'</span></div><button class="sb sm" data-hv="'+c.sha+'">معاينة</button>'+(i?'<button class="sb sm" data-hr="'+c.sha+'">استرجاع</button>':'')+'</div>';}).join('')+'</div>':'<p>لا يوجد سجل بعد.</p>';
    $('#hb').onclick=function(e){var b=e.target.closest('[data-hv],[data-hr]');if(!b)return;var sha=b.dataset.hv||b.dataset.hr;b.disabled=true;
      gh('GET','/repos/'+OWNER+'/'+REPO+'/contents/'+CPATH+'?ref='+sha).then(function(f){var c=JSON.parse(b64d(f.content));
        if(b.dataset.hv){localStorage.setItem(DK,JSON.stringify(c));window.open('index.html?preview=1','_blank');setTimeout(function(){if(dirty)localStorage.setItem(DK,JSON.stringify(C));else localStorage.removeItem(DK);},4000);}
        else{C=c;changed();toast('استُرجعت النسخة في اللوحة. اضغط «انشر» لتظهر على الموقع','good');}
      }).catch(function(e){toast(errText(e),'bad');}).then(function(){b.disabled=false;});};
  }).catch(function(e){$('#hb').innerHTML='<div class="err">'+esc(errText(e))+'</div>';});
}
function security(){
  var v=JSON.parse(localStorage.getItem(VK)||'{}');
  $('#main').innerHTML='<div class="ph"><div><h2>الأمان والنسخ</h2></div></div>'+
   '<div class="box"><h3>'+ic('key')+'هذا الجهاز</h3><p style="color:#4a3a2a;margin-bottom:12px">المفتاح محفوظ مشفّراً على هذا الجهاز'+(v.login?' (حساب '+esc(v.login)+')':'')+'. أي جهاز آخر يحتاج إعداده بالمفتاح مرة واحدة.</p>'+
   '<div class="grid2"><label class="fld"><span>كلمة السر الحالية</span><input type="password" id="o1"></label><span></span><label class="fld"><span>كلمة السر الجديدة</span><input type="password" id="n1"></label><label class="fld"><span>أعد كتابتها</span><input type="password" id="n2"></label></div>'+
   '<button class="pb" id="chp">غيّر كلمة السر</button> <button class="sb d" id="rmk">إزالة المفتاح من هذا الجهاز</button></div>'+
   '<div class="box"><h3>'+ic('download')+'نسخة من المحتوى</h3><p style="color:#4a3a2a;margin-bottom:12px">احتفظ بملف فيه كل محتوى الموقع، أو افتح ملفاً سابقاً في اللوحة.</p><button class="sb" id="exp">'+ic('download')+' تنزيل نسخة</button> <button class="sb" id="imp">'+ic('up')+' فتح نسخة من ملف</button></div>';
  $('#chp').onclick=function(){var o=$('#o1').value,n1=$('#n1').value,n2=$('#n2').value;if(n1.length<8)return toast('كلمة السر الجديدة قصيرة: 8 على الأقل','bad');if(n1!==n2)return toast('كلمتا السر غير متطابقتين','bad');
    unseal(o).then(function(t){return seal(n1,t,v.login);}).then(function(){toast('تغيّرت كلمة السر','good');$('#o1').value=$('#n1').value=$('#n2').value='';}).catch(function(){toast('كلمة السر الحالية غير صحيحة','bad');});};
  $('#rmk').onclick=function(){modal('إزالة المفتاح من هذا الجهاز؟','لن تستطيع النشر من هذا الجهاز حتى تعيد إعداده بمفتاح. محتوى الموقع لا يتأثر.'+(dirty?'<br><b>لديك تغييرات غير منشورة ستبقى محفوظة في هذا الجهاز.</b>':''),[{t:'أزل المفتاح',v:1,d:1},{t:'إلغاء',v:0}]).then(function(x){if(x){localStorage.removeItem(VK);TOK=null;sessionStorage.removeItem(SK);window.onbeforeunload=null;setupScreen();}});};
  $('#exp').onclick=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(C,null,1)],{type:'application/json'}));a.download='محتوى_موقع_الكافي_'+new Date().toISOString().slice(0,10)+'.json';a.click();};
  $('#imp').onclick=function(){var i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=function(){var r=new FileReader();r.onload=function(){try{var c=JSON.parse(r.result);if(!c.site||!c.sections)throw 0;C=c;changed();toast('فُتحت النسخة في اللوحة. راجعها ثم «انشر»','good');}catch(e){toast('الملف ليس نسخة صالحة من محتوى الموقع','bad');}};r.readAsText(i.files[0]);};i.click();};
}

/* ---------- البدء ---------- */
if(!window.crypto||!crypto.subtle){app.innerHTML='<div class="login"><div class="lbox"><div class="err">افتح اللوحة من رابط الموقع الآمن (https) في متصفح حديث مثل Chrome.</div></div></div>';return;}
fetch('content.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json();}).then(function(c){C=c;}).catch(function(){}).then(function(){
  var s=null;try{s=sessionStorage.getItem(SK);}catch(e){}
  if(!localStorage.getItem(VK))return setupScreen();
  if(s){TOK=s;return start();}
  loginScreen();
});
})();
