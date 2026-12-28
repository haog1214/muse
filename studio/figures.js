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
      case 2: return [0,0,-.66+.039*sin(t*.92)];
      case 3: return [0,0,-.97+.045*sin(t*1.44)];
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
      const sit=actor.seated||0;
      const cycle=(t+.5)%3.9;
      const swipe=pulse(cycle,.76,1.74,.42)+.62*pulse(cycle,2.13,2.95,.31);
      const check=pulse(cycle,3.03,3.86,.39);
      const torso=frame(pose,0,.419-.135*sit+.007*sin(t*2.64),-.02*sit,0,.023-.083*sit+.022*sin(t*1.4),.017*sin(t*1.28));
      put('cushion',torso,[.325,.312,.289],hood);
      volume(torso,0,0,0,.29);
      for(const d of [-1,1]){
        const bounce=.023*sin(t*3.15+d*1.7);
        const leg=frame(pose,.15*d,.11+sit*(bounce-.055),.035+.292*sit,0,-.42*sit);
        put('cushion',leg,[.121,.117,.16],'#fce1c1');
      }
      const head=frame(torso,0,.373,.016,.104+.075*sin(1.46*t),.23-.19*check+.046*swipe+.02*cos(t*2.5),-.05*sin(t*1.69));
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
      // 直式手機與握持點共用座標，右手沿螢幕滑動後收回。
      const phone=frame(torso,-.02,.066+.045*check+.009*swipe,.476,-.024,.31+.06*sin(2*t)-.06*check,.065*cos(t));
      put('box',phone,[.102,.178,.016],'#333954',SOLID);
      put('box',frame(phone,0,0,.016),[.098,.174,.004],'#6673af',SOLID);
      put('case',frame(phone,.044,.122,.024),[.037,.04,.006],'#adb8e2',SOLID);
      for(const d of [-1,1])ball(phone,[.044+d*.014,.122+d*.016,.033],.013,'#111634',EYE,'bead');
      put('box',frame(phone,0,0,-.017),[.094,.167,.004],'#ebf4ff',INK);
      bar(phone,[-.066,.119,-.023],[.063,.119,-.023],.011,'#7085ff');
      for(let i=0;i<4;i++){
        const y=.058-((i*.05+.049*swipe)%.20);
        bar(phone,[-.063,y,-.023],[i%2?.053:.026,y,-.023],.009,i%2?'#8697dd':'#76c0aa');
      }
      for(const d of [-1,1]){
        const shoulder=point(torso,d*.253,.13,.024);
        const elbow=point(torso,d*.321,-.018+.042*swipe,.206);
        const hand=d<0?point(phone,-.109,-.079,.005):point(phone,.123-.036*swipe,-.09+.124*swipe,-.052-.038*swipe);
        limb(I,shoulder,elbow,.093,hood);
        limb(I,elbow,hand,.08,hood);
        ball(I,elbow,.088,hood,VELVET,'bead');
        ball(I,hand,.075,hood);
      }
    }

    function command(){
      const phase=StudioCommand.phase(t);
      const tap=pulse(phase,.12,.48,.155), pointOut=pulse(phase,.49,.95,.19);
      const b=frame(pose,0,.496+.005*cos(2.7*t),0,.075+.04*sin(1.76*t),-.29+.285*tap-.033*pointOut,.44+.045*sin(t*2.04));
      put('large',b,[.5,.495,.496],white);
      volume(b,0,0,0,.49);
      for(const d of [-1,1])eye(b,.102*d,.045,.483,.045,.108,d*.21);
      // 面向中央夥伴，先觸碰桌緣的發送鍵，再伸手示意派工。
      const desk=StudioCommand.table;
      const ready=!actor.anchor&&actor.turn==null&&abs(x-desk.x)<width&&abs(y-desk.y)<width*.35&&abs(yaw-desk.yaw)<.65;
      for(const d of [-1,1]){
        const shoulder=point(b,.334*d,-.056,.204);
        const elbow=point(pose,d*.432,.434+(d<0?.145:.03)*pointOut,.353);
        const hand=point(pose,d*.348,.514+.014*sin(2*t+d),.553);
        const target=d===1?point(pose,.353,.573,.638):point(pose,-.298,.745,.748);
        const tapKey=point(pose,.325*d,.484,.66);
        if(ready){
          const key=point(frame(I,0,0,0,desk.yaw),d*.32,.486,-.329);
          key[0]+=(desk.x-x)/width;
          key[2]+=(desk.y-y)/(.365*width);
          for(let j=0;j<3;j++)tapKey[j]=key[j];
        }
        const press=tap*(d===(StudioCommand.tick(t)%2?1:-1)?1:.18);
        for(let j=0;j<3;j++)hand[j]=mix(mix(hand[j],tapKey[j],press),target[j],pointOut);
        limb(I,shoulder,elbow,.077,white);
        limb(I,elbow,hand,.069,white);
        ball(I,elbow,.071,white,VELVET,'bead');
        ball(I,hand,[.086,.078,.09],white);
      }
    }

    function consoleTable(){
      const phase=StudioCommand.phase(t),active=StudioCommand.tick(t);
      const glow=StudioCommand.colors[active];
      const panel=(p,w,h,d,col,mat=SOLID)=>put('box',frame(pose,...p),[w,h,d],col,mat);
      // 雙層金屬框、深色玻璃桌面。以公仔寬度為單位，桌高約為球身的四成。
      panel([0,.033,0],.597,.034,.307,'#475160');
      panel([0,.071,0],.541,.013,.255,'#bce4f4',INK);
      panel([0,.196,0],.515,.122,.249,'#d8dce4');
      panel([0,.211,.251],.388,.082,.006,'#374155');
      for(let j=0;j<7;j++)panel([-.29+.038*j,.21,.26],.006,.045,.006,'#67758b');
      for(let j=0;j<4;j++)panel([.12+.059*j,.21,.26],.017,.009,.005,StudioCommand.colors[j],INK);
      panel([0,.31,0],.787,.038,.427,'#424e67');
      panel([0,.35,0],.83,.029,.472,'#d9e3ec');
      panel([0,.38,0],.83,.009,.473,'#79e4ff',INK);
      panel([0,.403,0],.836,.017,.48,'#303c50');
      panel([0,.42,0],.793,.006,.438,'#12263f',INK);
      const h=.435;
      const link=(x,z,x2,z2,r,color,height=h)=>bar(pose,[x,height,z],[x2,height,z2],r,color,INK);
      const circle=(x,z,r,col,height=h)=>put('rim',frame(pose,x,height,z,0,PI/2),[r,r,.09],col,INK);
      for(let i=-4;i<=4;i++)link(i*.15,-.39,i*.15,.39,.0023,'#31526b',.428);
      for(let i=-2;i<=2;i++)link(-.73,i*.15,.73,i*.15,.0023,'#31526b',.428);
      for(const d of [-1,1]){
        panel([.32*d,h,-.329],.117,.008,.052,'#395368',INK);
        panel([.32*d,h+.009,-.329],.085,.005,.021,(active%2?1:-1)===d?glow:'#a3bccd',INK);
      }
      for(let j=0;j<4;j++){
        const x=j%2?.566:-.566,z=j<2?-.184:.196,col=StudioCommand.colors[j];
        link(.143*Math.sign(x),.16*Math.sign(z),x,z,.005,'#4b799b');
        circle(x,z,.087,col,h+.008);
        ball(pose,[x,h+.013,z],[.049,.012,.049],col,INK,'bead');
        if(j===active){
          const q=smooth((phase-.31)/.38);
          circle(x,z,.121+.032*q,col,h+.009);
          ball(pose,[x*(.25+.75*q),h+.033,z*q],[.033,.021,.033],'#f0fdff',INK,'bead');
        }
      }
      circle(0,0,.254,'#5c8da2');
      circle(0,0,.19,glow,h+.009);
      circle(0,0,.113+.035*sin(t*3),'#80cfff',h+.013);
      const a=t*1.84;
      link(0,0,.231*cos(a),.231*sin(a),.0065,glow,h+.017);
      // 指揮桌中心的全息球隨派工轉動，貼近桌面以保留視線。
      const globe=frame(pose,0,.605+.01*sin(t*3.3),0,t*.74,0,.19);
      for(let i=0;i<4;i++){
        put('orbit',frame(globe,0,0,0,i*PI/4),[.128,.128,.116],i%2?'#72d9fa':glow,INK);
      }
      for(let i=-1;i<=1;i++){
        const radius=i===0?.129:.11;
        put('orbit',frame(globe,0,.065*i,0,0,PI/2),[radius,radius,.125],i===0?'#d8faff':'#67d2e3',INK);
      }
      ball(globe,[0,0,0],.027,glow,INK,'bead');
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
    [sketch,schedule,booking,command,write,consoleTable][index]();
    return {parts,occlusion,x,y,width,lift};
  }
  return {movement,build};
})();
