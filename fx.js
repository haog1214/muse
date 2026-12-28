/* Muse 實作課：整頁切換與頁內互動。動態參考 RE:LOCATE（關稅政策下的遷移計畫）：同章節左右疊入、跨章節色塊疊入、首頁上下推移，標題逐字升起，沒有使用外部函式庫。 */
(() => {
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const root=document.documentElement,pages=$$('.pg'),top=$('.top'),foot=$('.foot'),links=$('#links'),menu=$('.menu');
root.classList.add('js');
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const PAGE='cubic-bezier(.76,0,.24,1)',OUT='cubic-bezier(.16,1,.3,1)';
const fade=(el,ms=250)=>calm?null:el.animate([{opacity:0},{opacity:1}],{duration:ms,easing:'ease-out'});

/* ---------- 進場 ---------- */
/* 標題拆字：以標點為界成組，避免標點落在行首 */
$$('.pg h1,.pg h2').forEach(el=>{
  el.setAttribute('aria-label',el.textContent.trim());
  const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),T=[];while(walk.nextNode())T.push(walk.currentNode);
  for(const t of T){const box=document.createDocumentFragment();
    for(const w of t.data.match(/[^，。？！ ]+[，。？！ ]*|[，。？！ ]+/g)||[]){const g=document.createElement('span');g.className='wd';g.setAttribute('aria-hidden','true');
      for(const c of w){const x=document.createElement('span');x.className='ch';x.textContent=c;g.append(x)}box.append(g)}
    t.replaceWith(box)}
});
/* 大容器往下拆，段落、清單項目、圖片各自成一個單位 */
const UNIT='.clip,.film,.kit,.friends,h1,h2,h3,p,li,a,button,img,.studio,.say,.ask,.tabs,.picks,.mode,.ref,.cta,.app,.opt';
const units=(el,limit)=>[...el.children].flatMap(c=>!c.offsetWidth&&!c.offsetHeight?[]:c.matches(UNIT)||!c.children.length||c.offsetHeight<limit?[c]:units(c,limit));
const REST={opacity:1,translate:'0 0',rotate:'0deg',scale:'1'};
let running=[];
const play=(el,from,duration,delay,easing=OUT)=>{const to={};for(const k in from)to[k]=REST[k];running.push(el.animate([from,to],{duration,delay,easing,fill:'backwards'}))};
function enter(box,at=0){
  running.forEach(a=>a.cancel());running=[];if(calm)return;
  const px=innerHeight/900,home=box.id==='home',U=units(box,innerHeight*.22);
  $$('h1,h2',box).forEach(h=>$$('.ch',h).forEach((c,i)=>play(c,{translate:'0 110%',rotate:home?'8deg':'6deg',opacity:0},home?1000:900,at+80+i*(home?45:30))));
  const pics=U.filter(e=>e.matches('.m,.studio')),rest=U.filter(e=>!e.matches('h1,h2,.m,.studio')),gap=Math.min(80,560/rest.length);
  rest.forEach((e,i)=>play(e,{translate:`0 ${24*px}px`,opacity:0},800,at+150+i*gap));
  pics.forEach(e=>e.matches('.studio')?play(e,{scale:'.85',opacity:0},1400,at+100):play(e,{translate:'0 16%',opacity:0},1100,at+200));
}

/* ---------- 換頁 ---------- */
let cur=-1,busy=false,queued=null;
const dark=p=>p.classList.contains('dark')||p.id==='computer';
const CHAP=$$('a',links).map(a=>pages.findIndex(p=>'#'+p.id===a.hash));
function chrome(i){
  const p=pages[i];top.classList.toggle('lt',dark(p));foot.classList.toggle('lt',p.classList.contains('dark')||p.id==='computer');foot.classList.toggle('pad',p.id==='teacher');
  let k=-1;CHAP.forEach((c,j)=>{if(c<=i)k=j});$$('a',links).forEach((a,j)=>j===k?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
  const n=pages[i+1];$('#nextT').textContent=n?n.dataset.title:'';$('#next').disabled=!n;$('#prev').disabled=!i;
  $('#next').setAttribute('aria-label',n?'下一頁：'+n.dataset.title:'下一頁');
  $('#prog').style.strokeDashoffset=1-(i+1)/pages.length;
}
/* 成品影片：按了才載入。在浮動視窗放大播放；翻頁、關閉、點視窗外或播完就回到封面 */
const clip=$('.clip'),film=$('video',clip),cinema=$('#cinema');
function stop(){if(!clip.classList.contains('play'))return;clip.classList.remove('play');film.pause();film.controls=false;if(cinema.open)cinema.close();if(film.parentNode!==clip)clip.prepend(film);film.load()}
const roll=()=>film.play().catch(e=>{if(e.name==='NotAllowedError')film.controls=true});
$('button',clip).onclick=()=>{clip.classList.add('play');film.controls=true;cinema.append(film);cinema.showModal();roll()};
/* 有些瀏覽器無法直接串流，改成整支下載後再播 */
film.onerror=async()=>{if(!clip.classList.contains('play')||film.src.startsWith('blob:'))return;try{film.src=URL.createObjectURL(await (await fetch(film.src)).blob());roll()}catch{stop()}};
film.onended=stop;$('button',cinema).onclick=stop;cinema.onclose=stop;cinema.onclick=e=>{if(e.target===cinema)stop()};
/* 提示詞視窗：關閉、點視窗外、Esc 或翻頁就收起 */
const boxes=$$('dialog.box,#qr-big');
$$('[data-open]').forEach(b=>b.onclick=()=>{const d=$(b.dataset.open);d.showModal();d.scrollTop=0});
boxes.forEach(d=>{$('.shut',d).onclick=()=>d.close();d.onclick=e=>{if(e.target===d||d.id==='qr-big')d.close()}});
/* 封面：點精靈切換群組 QR Code */
const tap=$('.tap'),qr=$('.qr');
$('#qr-big').addEventListener('close',()=>qr.matches(':focus-visible')||qr.blur());
tap.onclick=e=>{if(e.detail)tap.blur();const o=$('#cover').classList.toggle('open');qr.hidden=!o;tap.setAttribute('aria-expanded',o);tap.setAttribute('aria-label',o?'收起課程 LINE 群組 QR Code':'顯示課程 LINE 群組 QR Code');
  if(!calm){const t={duration:600,easing:'cubic-bezier(.16,1,.3,1)'};$('.ttl h1').animate([{opacity:.2,transform:`translateY(${o?6:-6}rem)`},{opacity:1,transform:'none'}],t);if(o)qr.animate([{opacity:0,transform:'translateY(5rem)'},{opacity:1,transform:'none'}],t)}};
/* 動畫圖：先顯示靜態圖，輪到這一頁或前一頁時才載入；減少動態時維持靜態 */
const wake=p=>p&&!calm&&$$('[data-anim]',p).filter(e=>getComputedStyle(e).display!=='none'&&getComputedStyle(e.parentNode).display!=='none').forEach(e=>{const src=e.dataset.anim;e.removeAttribute('data-anim');const im=new Image();im.src=src;im.decode().then(()=>e.src=src).catch(()=>{})});
function show(i){stop();boxes.forEach(d=>d.open&&d.close());pages.forEach((p,k)=>{p.classList.toggle('on',k===i);p.inert=k!==i});cur=i;pages[i].scrollTop=0;wake(pages[i]);setTimeout(()=>wake(pages[i+1]),1200)}
const chap=i=>{let k=-1;if(i)CHAP.forEach((c,j)=>{if(c<=i)k=j});return k};
const L1=$('.lay.a'),L2=$('.lay.b');
/* 三種換頁：開頭幾頁（還沒進章節）上下推移、同章節左右疊入、跨章節先疊兩層色塊；回傳新頁的進場時間點 */
function move(old,nx,dir,from,to){
  const mv=(el,k,duration,delay=0,easing=PAGE)=>el.animate(k,{duration,delay,easing,fill:'both'}),X=(a,b)=>[{transform:a},{transform:b}];
  const sh=dir>0?'-':'',back=(axis,z,b)=>[{transform:'none',filter:'brightness(1)'},{transform:`translate${axis}(${-30*dir}%) scale(${z})`,filter:`brightness(${b})`}];
  if(!from||!to||chap(from)<0||chap(to)<0)return[550,[mv(old,X('none',`translateY(${-100*dir}%)`),1100),mv(nx,X(`translateY(${100*dir}%)`,'none'),1100)]];
  if(chap(from)===chap(to)){nx.style.boxShadow=`${sh}6rem 0 12rem rgb(11 11 40/.28)`;return[450,[mv(old,back('X',.92,.55),1000),mv(nx,X(`translateX(${100*dir}%)`,'none'),1000)]]}
  const c=chap(to),b=$('b',L1),up=X(`translateY(${100*dir}%)`,'none');
  $('i',L1).textContent=String(c+1).padStart(2,'0');b.textContent=$$('a',links)[c].textContent;
  L1.style.boxShadow=L2.style.boxShadow=nx.style.boxShadow=`0 ${sh}6rem 12rem rgb(11 11 40/.28)`;L1.hidden=L2.hidden=false;
  return[1000,[mv(old,back('Y',.9,.5),1300),mv(L1,up,850),mv(b.parentNode,[{transform:`translateY(${16*dir}rem)`,opacity:0},{transform:'none',opacity:1}],600,220,OUT),mv(L2,up,850,400),mv(nx,up,950,580)]];
}
async function go(i,{push=true}={}){
  i=clamp(i,0,pages.length-1);if(i===cur)return;
  if(busy){queued=i;return}
  busy=true;setMenu(false);
  const from=cur,old=pages[from],nx=pages[i];
  if(push)try{history.pushState(null,'','#'+nx.id)}catch{}
  show(i);nx.focus({preventScroll:true});
  if(calm)chrome(i);else{
    old.classList.add('under');
    const [at,A]=move(old,nx,i>from?1:-1,from,i);enter(nx,at);
    setTimeout(()=>chrome(i),at);
    await Promise.all(A.map(a=>a.finished)).catch(()=>{});
    A.forEach(a=>a.cancel());old.classList.remove('under');L1.hidden=L2.hidden=true;nx.style.boxShadow='';
  }
  busy=false;if(queued!==null){const q=queued;queued=null;go(q)}
}

/* ---------- 操作：一次手勢只換一頁 ---------- */
const step=n=>{if(!busy)go(cur+n)};
const canScroll=n=>{const p=pages[cur],r=p.scrollHeight-p.clientHeight;return r>24&&p.id!=='home'&&(n>0?p.scrollTop<r-2:p.scrollTop>2)};
let lastW=0,lastD=0,armed=true,sum=0;
addEventListener('wheel',e=>{
  if(e.ctrlKey||$('dialog[open]'))return;const y=Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX,n=Math.sign(y),a=Math.abs(y)*(e.deltaMode?30:1),t=e.timeStamp;
  if(!busy&&canScroll(n)){armed=false;lastW=t;return}
  e.preventDefault();
  if(t-lastW>170){armed=true;sum=0}else if(!busy&&a>lastD*1.6&&a>40){armed=true;sum=0}
  lastW=t;lastD=a;if(busy||!armed)return;
  sum+=a;if(sum>24){armed=false;step(n)}
},{passive:false});
let ts=null;
addEventListener('touchstart',e=>{ts=e.touches.length===1&&!links.classList.contains('open')&&!e.target.closest('.station,video,dialog')?{x:e.touches[0].clientX,y:e.touches[0].clientY,up:canScroll(-1),dn:canScroll(1)}:null},{passive:true});
addEventListener('touchmove',e=>{if(!ts)return;const dy=ts.y-e.touches[0].clientY;if(!(dy>0?ts.dn:ts.up)&&e.cancelable)e.preventDefault()},{passive:false});
addEventListener('touchend',e=>{if(!ts)return;const t=e.changedTouches[0],dx=ts.x-t.clientX,dy=ts.y-t.clientY,s=ts;ts=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))<44)return;
  if(Math.abs(dx)>Math.abs(dy))step(Math.sign(dx));else if(!(dy>0?s.dn:s.up))step(Math.sign(dy))},{passive:true});
addEventListener('keydown',e=>{
  if(e.key==='Escape')return $('dialog[open]')||setMenu(false);
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.closest('input,video,dialog'))return;
  const c=e.target.closest('button,a,summary');
  const n={ArrowDown:1,PageDown:1,ArrowRight:1,ArrowUp:-1,PageUp:-1,ArrowLeft:-1}[e.key]||(e.key===' '&&!c?(e.shiftKey?-1:1):0);
  if(n){e.preventDefault();if(!e.repeat)step(n)}
  else if(e.key==='Home')go(0);else if(e.key==='End')go(pages.length-1)});
$('#next').onclick=()=>step(1);$('#prev').onclick=()=>step(-1);
const setMenu=o=>{links.classList.toggle('open',o);top.classList.toggle('open',o);menu.setAttribute('aria-expanded',o);menu.textContent=o?'關閉':'選單'};
menu.onclick=()=>setMenu(!links.classList.contains('open'));
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const i=pages.findIndex(p=>'#'+p.id===a.hash);if(i<0)return;e.preventDefault();
  if(a.dataset.pick)pick(a.dataset.pick,false);setMenu(false);go(i)});
addEventListener('popstate',()=>{const i=pages.findIndex(p=>'#'+p.id===location.hash);go(i<0?0:i,{push:false})});

/* ---------- 頁內互動 ---------- */
const tools=$('#tools'),seen=el=>el.offsetParent!==null;
function pick(k,fx=true){
  $$('.tool',tools).forEach(t=>t.classList.toggle('on',t.id==='t-'+k));$$('.picks button',tools).forEach(b=>b.setAttribute('aria-pressed',b.dataset.pick===k));
  const t=$('#t-'+k);tools.style.setProperty('--bg',t.dataset.bg);
  if(fx)enter(t);
}
$$('.picks button').forEach(b=>b.onclick=()=>pick(b.dataset.pick));pick('grok',false);
$$('.do').forEach(box=>{const T=$$('.tabs button',box),J=$$('.job',box);
  const set=(i,fx)=>{T.forEach((b,k)=>b.setAttribute('aria-pressed',k===i));J.forEach((j,k)=>j.classList.toggle('on',k===i));if(fx)enter(J[i])};
  T.forEach((b,i)=>b.onclick=()=>set(i,true));set(0)});
$$('.mode button').forEach(b=>b.onclick=()=>{document.body.dataset.mode=b.dataset.m;$$('.mode button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.m===b.dataset.m));
  $$('.job.on p,.say:not(.job) p',pages[cur]).filter(seen).forEach(p=>fade(p,250))});
/* 名稱和外觀：選項直接改寫右邊的指令 */
const put=(k,v)=>{const o=$(`[data-o=${k}]`);if(o.textContent===v)return;o.textContent=v;fade(o,300)};
$$('.opt button').forEach(b=>b.onclick=()=>{$$('button',b.parentNode).forEach(x=>x.setAttribute('aria-pressed',x===b));
  const v=b.dataset.v.split('|');if(v[1])put('unit',v[0]);put(b.dataset.k,v[1]||v[0])});
const called=$('#look-name'),name=()=>{const v=called.value.trim();$('#look-call').hidden=!v;put('name',v)};
called.oninput=name;name();
$$('.copy').forEach(b=>{const label=b.textContent;b.onclick=async()=>{
  const p=b.dataset.copy?$(b.dataset.copy):$$('p',b.closest('.say,.ask')).find(x=>x.textContent.length>20&&seen(x));let ok=false;
  try{await navigator.clipboard.writeText([...p.childNodes].filter(n=>!n.hidden).map(n=>n.textContent).join(''));ok=true}
  catch{const r=document.createRange();r.selectNodeContents(p);const s=getSelection();s.removeAllRanges();s.addRange(r);try{ok=document.execCommand('copy')}catch{}}
  b.textContent=ok?'已複製':'已選取，請手動複製';b.classList.toggle('ok',ok);
  setTimeout(()=>{b.textContent=label;b.classList.remove('ok')},2000)}});

/* ---------- 素材包：複製的是圖片本身，可直接貼到群組 ---------- */
if(window.self!==window.top)document.documentElement.classList.add('framed');
{let store=null;window.claude?.use?.('downloads').then(d=>store=d,()=>{});
const say=(b,t,ok)=>{b.dataset.t=b.dataset.t||b.textContent;b.textContent=t;b.classList.toggle('ok',!!ok);clearTimeout(b.timer);b.timer=setTimeout(()=>{b.textContent=b.dataset.t;b.classList.remove('ok')},2600)};
$$('.mats figure').forEach(g=>{const src=$('img',g).src,cp=$('.cp',g),dl=$('.dl',g);let got=null;
  const file=()=>got=got||fetch(src).then(r=>{if(!r.ok)throw r;return r.blob()}).catch(e=>{got=null;throw e});
  $('[data-open="#box-kit"]').addEventListener('click',()=>file().catch(()=>{}));
  cp.onclick=async()=>{try{await navigator.clipboard.write([new ClipboardItem({'image/png':file()})]);say(cp,'已複製',true)}catch{say(cp,'請改用下載')}};
  dl.onclick=async()=>{try{
    if(store)await store.save({filename:dl.dataset.name,data:await file()});
    else if(window.self!==window.top)return say(dl,'請長按圖片存圖');
    else{const a=document.createElement('a');a.href=src;a.download=dl.dataset.name;a.click()}
    say(dl,'已下載')}catch{say(dl,'沒有下載')}}})}

/* ---------- 開場 ---------- */
$$('.pg').forEach(p=>p.tabIndex=-1);
const s0=Math.max(0,pages.findIndex(p=>'#'+p.id===location.hash));show(s0);chrome(s0);enter(pages[s0]);
window.__go=go;window.__state=()=>({cur,busy,n:running.length});
})();
