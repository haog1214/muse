// 四個工作畫面以同一個場景時鐘更新。每次按下控制台，對應螢幕會亮起並執行任務。
const StudioCommand=(()=>{
  'use strict';
  const {sin,cos,PI}=Math;
  const colors=['#65e9ff','#ba9aff','#60f5bc','#ffad70'];
  const screens=[[1204,212,117,76,.354],[1333,258,120,76,.354],
                 [1204,304,117,74,.356],[1333,349,120,75,.356]];
  const canvas=document.querySelector('#wall');
  const g=canvas.getContext('2d');
  const table={x:1228,y:646,width:159.6,yaw:-.813};
  const cycle=2.85;
  const tick=t=>Math.floor(t/cycle)%4;
  const phase=t=>(t%cycle)/cycle;
  const ease=x=>Math.max(0,Math.min(1,x));
  function line(points,color,size=1.45){
    g.beginPath();
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.strokeStyle=color;g.lineWidth=size;g.stroke();
  }
  function fill(x,y,w,h,r,color){
    g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  }
  function dot(x,y,r,color){
    g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*PI);g.fill();
  }
  function poster(t,p,col){
    const gradient=g.createLinearGradient(0,15,0,58);
    gradient.addColorStop(0,'#7d87fc');gradient.addColorStop(1,'#eaa6da');
    g.save();fill(7,16,57,42,3,gradient);g.clip();
    dot(45+6*cos(t*.71),29-3*sin(t*.58),6.3,'#fff4c6');
    for(let j=0;j<2;j++){
      g.beginPath();g.moveTo(4,60);
      for(let x=4;x<=67;x++){
        const y=40+10*j+6*Math.sin(x*.113+t*.32+j*3)+1.65*Math.sin(x*.31);
        g.lineTo(x,y);
      }
      g.lineTo(67,65);g.fillStyle=j?'#40559d':'#706ddb';g.fill();
    }
    const beam=7+57*((t*.34)%1);
    fill(beam-4,16,4,42,0,'#fefeff18');fill(beam,16,.85,42,0,'#fefeffa6');g.restore();
    fill(71,18,39,4,1.5,'#d7eafa');
    for(let i=0;i<4;i++)fill(71,29+i*5,[30,40,34,22][i]*ease(4*p-i*.39)+.01,1.9,.85,'#97aed3');
    fill(71,52,19+9*sin(t*.8),5,2,col);
  }
  function inbox(t,p,col){
    fill(7,25,38,25,3,'#dedaff');
    line([8,27,26,39,44,27],'#7760d3',2.8);
    dot(42,25,5+sin(4*t)*.7,'#ff9b84');
    fill(54,17,58,42,3,'#384064');fill(54,17,58,8,2,col);
    for(let row=0;row<3;row++)for(let c=0;c<5;c++){
      const on=(c+5*row+15-Math.floor(t*2.1)%15)%15;
      fill(59+c*10,29+row*9,7,6,1.4,on===0?'#73f8d1':on===3||on===6?col:'#707fad');
    }
    if(p>.17)line([78,41,82,45,91,34],'#fff',2.8);
  }
  function prices(t,p,col){
    for(let j=0;j<4;j++)line([7,21+12*j,112,21+12*j],'#62789358',.8);
    for(let j=0;j<13;j++){
      const h=4+12*(.5+.5*sin(t*2+j*3.35));
      fill(8+j*8.2,60-h,4.4,h,.8,'#4786ab99');
    }
    const chart=[8,26+3*sin(t),22,34+4*cos(t),37,26+7*sin(1.5*t),49,42,61,34+6*cos(t),76,45,93,33+4*sin(t),110,22+4*cos(t)];
    line(chart,col,2.6);
    const a=(t*.8)%7,i=Math.floor(a)*2,q=a%1;
    const x=chart[i]*(1-q)+chart[i+2]*q,y=chart[i+1]*(1-q)+chart[i+3]*q;
    line([x,14,x,61],'#d8fff673',.85);dot(x,y,5,'#65ffba50');dot(x,y,2.6,'#ecfff9');
    dot(110,chart[15],2.25,col);
  }
  function web(t,p,col){
    const c=['#b8a4ff',col,'#5cdcd6','#90bdf1','#ee79a8'];
    for(let i=0;i<7;i++){
      const x=[8,14,17,12,17,11,8][i],y=17+i*6.3;
      const w=i===6?Math.floor((t*17)%25):[16,13,11,8,22,10][i];
      fill(x,y,w+.01,2.4,1,c[i%5]);
      if(i<6)fill(x+w+3,y,8+(i*6)%12,2.4,1,c[(i+2)%5]);
      else fill(x+w+2,y-1,1.5,5,.3,'#fff');
    }
    fill(66,16,46,43,2.5,'#e1e9ff');
    fill(66,16,46,7,2,'#83a4d4');
    for(let i=0;i<3;i++)dot(70+i*4,19.5,1,'white');
    fill(70,26,38,14,1.1,p>.46?'#a69adc':'#78aee8');
    for(let j=0;j<3;j++)fill(70+13*j,44,11,10,1,j===Math.floor(t*.85)%3?col:'#9aaed9');
  }
  const paint=[poster,inbox,prices,web];
  let last=-1;
  function display(t){
    const frame=Math.floor(t*24);
    if(frame===last)return;
    last=frame;
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
    screens.forEach(([x,y,w,h,k],i)=>{
      g.save();
      g.setTransform(3*w/120,3*k*w/120,0,3*h/75,3*(x-1196),3*(y-200));
      g.lineJoin=g.lineCap='round';
      const c=colors[i],progress=((t/cycle-i+4-.32)%4)/4;
      const active=progress<.25;
      const panel=g.createLinearGradient(0,0,117,73);
      panel.addColorStop(0,'#17243f');panel.addColorStop(1,'#0d172b');
      fill(0,0,120,75,.6,panel);
      fill(0,0,120,12,0,active?c+'47':'#30435d');
      dot(8,6,2.3,c);
      fill(14,5,22,2,1,'#d0e6ffbb');
      for(let j=0;j<3;j++)dot(101+5*j,6,1.2,active?c:'#accbea');
      paint[i](t,progress,c);
      fill(7,66,105,3,1.5,'#374461');
      fill(7,66,Math.max(3,105*ease(progress*1.18)),3,1.5,c);
      if(active){
        g.strokeStyle=c;g.lineWidth=1.5;g.strokeRect(.9,.9,118.2,73.2);
        g.fillStyle=c+'12';g.fillRect(0,0,120,75);
      }
      g.restore();
    });
  }
  return {table,colors,tick,phase,display};
})();
