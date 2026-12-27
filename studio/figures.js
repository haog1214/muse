// 五個獨立的工作動作。時間以秒計，角度以弧度計，X 與 Y 對應室內圖的地面位置。
const StudioFigures = (() => {
  'use strict';
  const {identity:I,shapes,frame,span,point,scale,add,sub}=FigureGeometry;
  const {cos,sin,PI,hypot,abs}=Math;
  const mix=(a,b,t)=>a+(b-a)*t;
  const clamp=t=>Math.min(1,Math.max(0,t));
  const smooth=t=>clamp(t)*clamp(t)*(3-2*clamp(t));
  const pulse=(x,start,stop,fade)=>smooth((x-start)/fade)*smooth((stop-x)/fade);
  const VELVET=0,EYE=1,AURORA=2,SOLID=3,INK=4;
  const cloud='#fffaf2',white='#fffaf4',hood='#ffe9ce',skin='#ffdec0',orange='#ff6434';
  const paintCache=new Map();
  const shade=(hex,type)=>{
    const key=hex+type;
    if(!paintCache.has(key)){
      const n=parseInt(hex.slice(1),16);
      paintCache.set(key,[(n>>16)/255,((n>>8)&255)/255,(n&255)/255,type]);
    }
    return paintCache.get(key);
  };
  function movement(i,t) {
    // dx, dy 在室內地面上行走。俯仰、轉身、關節動作由下方骨架處理。
    switch(i){
      case 0: {
        const look=pulse((t+3.9)%11,2,9,2);
        return [18*sin(t*.73)+21*look,-8*sin(t*.73)-15*look,-.89-1.76*look+.11*sin(t*1.7)];
      }
      case 1: {
        const carry=pulse((t+.65)%9,1.8,7.8,1.8);
        return [49*carry-11*cos(t*.76),-43*carry+5*sin(t*1.2),-.61-1.98*carry+.13*sin(t)];
      }
      case 2: {
        const reach=pulse((t+1)%12,2.6,9.5,2.3);
        return [44*reach-14,-26*reach+8,1.01+1.44*reach+.075*cos(2*t)];
      }
      case 3: {
        const scan=sin(t*.68-.8);
        return [52*scan,15*scan+5*cos(.6*t),1.64+.64*scan+.06*cos(t*1.9)];
      }
      default: return [0,0,2.56+.2*sin(t*.94)+.034*cos(t*2.4)];
    }
  }
  function build(index,time,actor) {
    const parts=[],occlusion=new Float32Array(16);
    const {x,y,width,yaw}=actor;
    const t=time;
    const pose=frame(I,0,0,0,yaw);
    const blinkTime=(t+index*.87)%(4.3+.16*index);
    const open=1-.88*pulse(blinkTime,2.1,2.28,.08);
    let lift=0,occIndex=0;
    function volume(m,a,b,c,r) {
      if(occIndex<4)occlusion.set([...point(m,a,b,c),r],4*occIndex++);
    }
    function put(shape,m,size,color,kind=VELVET){
      parts.push({shape:shapes[shape],m,size,tint:shade(color,kind)});
    }
    function ball(m,p,size,color,kind=VELVET,mesh='orb') {
      put(mesh,frame(m,...p),typeof size==='number'?[size,size,size]:size,color,kind);
    }
    function bar(m,a,b,r,color,kind=SOLID,mesh='pipe'){
      put(mesh,span(m,a,b),[r,hypot(...sub(b,a))*.5,r],color,kind);
    }
    function limb(m,a,b,r,color) {
      put('capsule',span(m,a,b),[r,hypot(...sub(b,a))*.5+.60*r,r],color);
    }
    function eye(m,x,y,z,w,h,turn=0){
      put(h>w*1.35?'capsule':'orb',frame(m,x,y,z,turn),[w,h*open,w*.66],'#151418',EYE);
    }
    function smile(m,cy,cz,w,d,r){
      let prev;
      for(let i=0;i<=9;i++) {
        const x=i/4.5-1;
        const p=[x*w,cy+d*x*x,cz-.003*x*x];
        if(prev) bar(m,prev,p,r,'#28222a',SOLID);
        if(i===0||i===9)ball(m,p,r,'#28222a',SOLID,'bead');
        prev=p;
      }
    }

    function sketch(){
      lift=.055+.023*sin(2.6*t);
      const b=frame(pose,0,.39+lift,0,0,-.17+.08*sin(1.12*t),.058*sin(1.69*t));
      put('cloud',b,[1,1,1],cloud);
      volume(b,0,-.05,0,.302);
      for(const d of [-1,1])eye(b,.076*d,.008,.278,.031,.073,d*.14);
      // 筆跟著持筆的雲瓣移動，筆尖和橡皮擦分別建模。
      const grasp=frame(b,.323,-.03+.042*sin(t*3.4),.296,-.05,.64+.16*sin(t*3.4),.11+.095*cos(t*2.4));
      ball(b,[.294,-.067,.22],[.10,.102,.097],white);
      const pen=frame(grasp,0,.085,.04);
      bar(pen,[0,-.23,0],[0,.217,0],.031,'#ffb02f');
      bar(pen,[0,-.257,0],[0,-.213,0],.033,'#adc0d3');
      bar(pen,[0,-.30,0],[0,-.257,0],.031,'#fa8d84');
      bar(pen,[0,.216,0],[0,.307,0],.031,'#efc08c',SOLID,'cone');
      bar(pen,[0,.278,0],[0,.322,0],.012,'#39323a',SOLID,'cone');
      ball(grasp,[.024,-.019,.034],[.083,.064,.066],white);
    }

    function schedule(){
      const cycle=(t+.65)%9;
      const rise=pulse(cycle,1.5,8.4,1.85);
      lift=.06+.31*rise+.039*sin(t*2.17);
      const b=frame(pose,0,.51+lift,0,0,-.28-.17*rise+.11*cos(t*.71),.16*sin(t*1.34));
      put('star',b,[1,1,1],'#80acff',AURORA);
      for(const d of [-1,1])eye(b,.121*d,.035,.219,.031,.050,d*.16);
      smile(b,-.041,.233,.034,.021,.008);
      const sending=smooth((cycle-4.1)/1.8);
      const size=1-.99*smooth((cycle-5.48)/.43);
      const dx=mix(-.273-.25*rise,.035,sending),dy=mix(.352+lift+.17*rise,1.31,sending);
      const letter=frame(I,dx,dy,mix(.27,-.29,sending),.28*sin(t*1.1),-.33,.09*cos(t*2.2));
      if(size<.1)return;
      put('box',letter,[.16*size,.104*size,.014*size],'#fcfdff',SOLID);
      for(const sign of [-1,1]) {
        bar(letter,[sign*.148*size,.09*size,.014*size],[0,-.015*size,.017*size],.011*size,'#688be9');
      }
      ball(letter,[0,-.009*size,.023*size],[.022*size,.022*size,.009*size],'#687cf4',SOLID,'bead');
    }

    function booking(){
      const phase=(t+1)%12, check=pulse(phase,2.6,9.5,2.3);
      const walk=pulse(phase,2.55,5.2,.44)+pulse(phase,7,9.75,.44);
      const step=sin(t*7.2)*walk;
      const torso=frame(pose,0,.419+.028*abs(step),0,0,.018+.039*sin(t*1.4),.048*step);
      put('cushion',torso,[.325,.312,.289],hood);
      volume(torso,0,0,0,.29);
      for(const d of [-1,1]){
        const leg=frame(pose,.143*d,.11+.069*Math.max(0,step*d),.035+.094*step*d,0,.18*step*d);
        put('cushion',leg,[.13,.122,.158],'#fce1c1');
      }
      const head=frame(torso,0,.373,.016,.11*sin(2*t),.13-.40*check+.07*cos(t*2.5),-.085*sin(t*1.66));
      put('large',head,[.349,.337,.326],hood);
      volume(head,0,0,0,.328);
      ball(head,[0,-.008,.174],[.287,.224,.166],'#fce2c1');
      put('halo',frame(head,0,-.012,.234),[.23,.177,.245],'#ffedd6');
      ball(head,[0,-.019,.236],[.239,.17,.106],skin);
      for(const d of [-1,1]){
        eye(head,.102*d,-.013,.333,.029,.031,.22*d);
        ball(head,[.164*d,-.056,.310],[.037,.016,.008],'#f5b9a8',VELVET,'bead');
      }
      smile(head,-.07,.338,.033,.016,.007);
      // 一手持裝置，另一手點選選項並向服務鈴示意。
      const pad=frame(torso,-.165,.069+.034*sin(t*1.86),.478,-.20,.42+.12*sin(2*t),.055*cos(t));
      put('box',pad,[.137,.178,.019],'#414862',SOLID);
      put('box',frame(pad,0,0,-.019),[.125,.161,.004],'#f5f6ff',INK);
      bar(pad,[-.086,.104,-.024],[.075,.104,-.024],.013,'#6f8cea');
      for(let i=0;i<3;i++)bar(pad,[-.084,.047-i*.066,-.024],[.08-i*.03,.047-i*.066,-.024],.011,'#9accbf');
      ball(pad,[0,0,.02],[.031,.031,.005],'#a9b5da',SOLID,'bead');
      const palm=point(pad,-.117,-.059,.015);
      limb(I,point(torso,-.288,.087,0),palm,.086,hood);
      ball(I,palm,.085,hood);
      const tap=pulse(phase,5.35,7.15,.66);
      const hand=point(torso,.006+.14*tap,.091+.229*tap+.036*sin(5.3*t),.369+.126*tap+.028*cos(t*5.3));
      const elbow=point(torso,.342,-.045+.14*tap,.173);
      limb(I,point(torso,.263,.102,0),elbow,.097,hood);
      limb(I,elbow,hand,.083,hood);
      ball(I,hand,.08,hood);
    }

    function research(){
      const tilt=-.42+.12*cos(t*2.14);
      const b=frame(pose,0,.496,0,0,tilt,.375+.17*sin(t*.98));
      put('large',b,[.5,.495,.496],white);
      volume(b,0,0,0,.49);
      for(const d of [-1,1])eye(b,.102*d,.045,.483,.045,.108,d*.21);
      // 追蹤螢幕走勢的放大鏡，鏡框中空，轉到側面可以看見厚度。
      const center=point(pose,-.185,.973+.075*sin(t*2.09),.746+.036*cos(t*1.82));
      const lens=frame(I,...center,yaw-1.37+.16*sin(t*1.43),-.16,-.42);
      const grip=point(lens,0,-.327,0);
      limb(I,point(pose,-.283,.553,.329),grip,.063,white);
      put('ring',lens,[.142,.142,.192],'#354775',SOLID);
      put('rim',frame(lens,0,0,.019),[.127,.127,.14],'#6db5f9',SOLID);
      bar(lens,[0,-.128,0],[0,-.208,0],.023,'#8da6c7');
      bar(lens,[0,-.195,0],[0,-.433,0],.038,'#2d3754');
      ball(lens,[0,-.327,0],[.078,.078,.082],white);
      for(let i=0;i<7;i++){
        const a=1.87+i*.092;
        bar(lens,[.102*cos(a),.102*sin(a),.018],[.102*cos(a+.095),.102*sin(a+.095),.018],.007,'#fffefe',INK);
      }
    }

    function write(){
      const bob=.01*sin(3.2*t);
      // 小圓凳由坐墊、支柱與腳座組合，身體可以獨立旋轉。
      for(let i=0;i<5;i++){
        const a=2*PI*i/5+.2;
        const leg=[.247*cos(a),.052,.247*sin(a)];
        bar(I,[0,.093,0],leg,.026,'#afafb4');
        ball(I,[leg[0],.038,leg[2]],[.041,.039,.036],'#53545b',SOLID,'bead');
      }
      bar(I,[0,.042,0],[0,.249,0],.054,'#bebdc0');
      bar(I,[0,.21,0],[0,.285,0],.308,'#e4d9ca');
      const body=frame(pose,0,.697+bob,0,.071*sin(1.63*t),.087+.045*sin(2.66*t),.025*cos(2*t));
      put('large',body,[.425,.426,.411],orange);
      volume(body,0,0,0,.414);
      for(const d of [-1,1]){
        const foot=frame(pose,d*.133,.251+.017*cos(t*3+d),.281,0,-.21);
        put('cushion',foot,[.088,.102,.136],'#f55424');
        const ant=frame(body,.14*d,.355,0,0,.1*sin(2.66*t),-d*.58+.136*sin(3.8*t+d));
        bar(ant,[0,0,0],[0,.125,0],.032,orange,VELVET);
        ball(ant,[0,.14,0],.055,orange);
        eye(body,.129*d,.108,.376,.05,.052,d*.28);
        const typing=.5+.5*sin(8.65*t+1.55*d+.9*sin(t*2.73));
        const shoulder=point(body,d*.342,-.006,.069);
        const elbow=point(pose,d*.427,.695+.022*typing,.255);
        const hand=point(pose,d*.184+.058*sin(t*2.31+d),.748+.046*typing,.691+.033*cos(t*1.54+d));
        limb(I,shoulder,elbow,.078,orange);
        limb(I,elbow,hand,.068,orange);
        ball(I,elbow,.075,orange,VELVET,'bead');
        ball(I,hand,[.092,.068,.086],orange);
      }
    }
    [sketch,schedule,booking,research,write][index]();
    return {parts,occlusion,x,y,width,lift};
  }
  return {movement,build};
})();
