/* 首頁工作室：接上 Codex 版的 geometry / command / render / figures / interaction，這裡只負責鏡頭、特寫與任務內容 */
(() => {
'use strict';
const $=s=>document.querySelector(s);
const page=$('#home'),view=$('.studio'),camera=$('#camera'),room=$('#room'),detail=$('#detail'),pause=$('#pause-scene');
const tall=matchMedia('(max-aspect-ratio:1/1)');
/* stand：工作室底圖上的位置與模型寬度；proportion：高寬比 */
const team=[
 {pick:'chatgpt',tone:'#087e67',stand:[352,610,203.3],proportion:.8,title:'文案和配圖一起做',text:'先用語音說出想法、上傳檔案，接著寫文案、生成圖片。',prompt:'請讀這份活動簡報，寫一篇 80 字的社群貼文，再生成一張正方形配圖。畫面上方留白，方便我加標題。'},
 {pick:'gemini',tone:'#4858d8',stand:[560,523,171],proportion:1,title:'整理信箱與會議',text:'把 Gmail 的往來信件、日曆行程和雲端硬碟的資料整理在一起。',prompt:'請從明天的日曆找出專案會議，再整理 Gmail 的相關信件和雲端硬碟裡的提案。列出三個待確認事項，並附上來源連結。'},
 {pick:'muse',tone:'#ac6a0d',stand:[1018,380,157],proportion:1.12,title:'訂位、比價、盯消息',text:'把條件和預算一起交代，讓它先比價，等你確認再訂位。',prompt:'幫我找週五晚上六點、台北車站附近可訂四人的餐廳，每人預算 800 元。比較三家餐廳的價位與空位，等我確認後再訂位。'},
 {pick:'grok',tone:'#2366b7',stand:[1354,602,159.6],proportion:1,title:'追即時話題\n與分派任務',text:'先從 X 上的討論追查消息源頭，再把查證結果分派給團隊。指揮桌是課堂分工的模擬。',prompt:'請追查這則熱門消息的原始貼文與時間，列出來源連結，區分已查證資訊與推測。再為圖文、會議、比價和網頁四項工作各寫一份任務說明，列出交付內容與驗收方式。'},
 {pick:'claude',tone:'#ce4b24',stand:[683,770,181],proportion:1.2,title:'長文件與網頁',text:'比對兩版合約、修改長篇稿件，或把整理好的內容做成網頁。',prompt:'請比對這兩版合約，標出付款、交期和解約條款的差異，附上對應頁碼，再做成一頁能搜尋和篩選的對照網頁。'}
];
let current=-1,origin=null,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const models=mountFigures({team,room,choose,haltTour(){},layout,isPaused:()=>still||!page.classList.contains('on'),getCurrent:()=>current});

/* 全景時房間照版面擺放；特寫時把選到的公仔移到說明卡以外的空間中央 */
function layout(){
  const W=view.clientWidth,H=view.clientHeight,css=getComputedStyle(room),natural=room.offsetWidth;
  if(!natural)return;
  const cx=parseFloat(css.getPropertyValue('--cx'))/100*W,cy=parseFloat(css.getPropertyValue('--cy'))/100*H;
  let x=cx,y=cy,zoom=1;
  if(current>=0){
    const p=team[current],[bx,by,w]=p.stand,[fx,fy]=models.figures[current].anchor||[bx,by];
    const free=tall.matches?[W,detail.offsetTop]:[detail.offsetLeft,H];
    /* 指揮桌與四面螢幕要一起入鏡，所以 Grok 在原位時鏡頭拉遠 */
    const command=current===3&&!models.figures[3].anchor;
    const shown=command?Math.min(free[0]*2.4,H*(tall.matches?2.6:2.4)):tall.matches?Math.min(W*2.5,free[1]*4.4):Math.min(free[0]*2.6,H*3);
    zoom=shown/natural;
    x=free[0]/2-((command?1290:fx)-836)/1672*shown;
    y=free[1]*(tall.matches?(command?.44:current===2?.54:.6):.56)-((command?480:fy-w*(p.proportion*.5+(current===1?.29:0)))-470.5)/1672*shown;
  }
  camera.style.transform=`translate3d(${x}px,${y}px,0) scale(${zoom})`;
  models.update(natural,zoom);
}
function choose(i,from){
  const p=team[i];if(current<0)origin=from||document.activeElement;
  current=i;page.classList.add('focused');detail.hidden=false;detail.style.setProperty('--tone',p.tone);
  $('#d-title').textContent=p.title;$('#d-text').textContent=p.text;$('#d-prompt').textContent=p.prompt;$('#d-link').dataset.pick=p.pick;
  models.stations.forEach((s,k)=>{s.classList.toggle('selected',k===i);s.setAttribute('aria-expanded',k===i);s.inert=k!==i});
  layout();
  if(!still)detail.animate([{opacity:0,transform:tall.matches?'translateY(40px)':'translateX(40px)'},{opacity:1,transform:'none'}],{duration:800,easing:'cubic-bezier(.16,1,.3,1)'});
  if(origin?.matches(':focus-visible'))$('#d-close').focus({preventScroll:true});
}
function overview(){
  if(current<0)return;
  current=-1;page.classList.remove('focused');detail.hidden=true;
  models.stations.forEach(s=>{s.classList.remove('selected');s.setAttribute('aria-expanded',false);s.inert=false});
  layout();if(page.classList.contains('on')&&origin?.isConnected)origin.focus({preventScroll:true});
}
function setStill(v){still=v;page.classList.toggle('still',v);pause.textContent=v?'播放':'暫停';pause.setAttribute('aria-label',v?'播放場景動態':'暫停場景動態')}
$('#d-close').onclick=overview;
pause.onclick=()=>setStill(!still);
addEventListener('keydown',e=>{if(e.key==='Escape')overview()});
/* 換到別頁後才收回特寫，避免離場時鏡頭還在動 */
new MutationObserver(()=>{if(!page.classList.contains('on')&&!page.classList.contains('under'))overview()}).observe(page,{attributes:true,attributeFilter:['class']});
new ResizeObserver(layout).observe(view);
setStill(still);layout();
})();
