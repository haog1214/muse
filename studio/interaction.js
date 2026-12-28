// 公仔與工作區共用座標系。手指與滑鼠皆可直接操控同一個模型。
function mountFigures(options) {
  'use strict';
  const {team,room,choose,haltTour,isPaused,getCurrent,layout}=options;
  const canvas=document.querySelector('#models');
  const renderer=FigureRenderer.create(canvas);
  const controls=document.querySelector('#placement');
  const moveButton=document.querySelector('#move-mode');
  const rotateButton=document.querySelector('#turn-mode');
  const reset=document.querySelector('#reset-positions');
  const message=document.querySelector('#placement-message');
  const figures=team.map(({stand:[x,y,width]})=>({x,y,width,yaw:0,anchor:null,turn:null}));
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  let tool='move',drag=null,simTime=0,last=0,dirty=true,animationId=0;
  let returning=null;
  const stations=team.map((item,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.className='station';
    button.setAttribute('aria-label',item.title);
    button.setAttribute('aria-controls','detail');
    button.setAttribute('aria-expanded','false');
    button.style.setProperty('--tone',item.tone);
    button.style.width=(item.stand[2]/1672*100)+'%';
    button.style.height=(item.stand[2]*item.proportion/941*100)+'%';
    button.innerHTML='<span class="floor-shadow"></span>';
    let moved=false;
    button.addEventListener('contextmenu',e=>e.preventDefault());
    button.addEventListener('pointerdown',e=>{
      if(drag||e.button===1||!e.isPrimary)return;
      const f=figures[i];
      moved=false;
      returning=null;
      drag={i,id:e.pointerId,x:e.clientX,y:e.clientY,fromX:f.x,fromY:f.y,angle:f.yaw,
        rotate:tool==='turn'||e.shiftKey||e.button===2||getCurrent()>=0,unit:1672/room.getBoundingClientRect().width};
      button.setPointerCapture(e.pointerId);
      button.classList.add('held');
    });
    button.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId||drag.i!==i)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!moved && Math.hypot(dx,dy)<4)return;
      if(!moved)haltTour();
      moved=true;
      const f=figures[i];
      if(drag.rotate){
        // 一次拖曳最多約兩個公仔寬度即可轉一圈。
        const arc=Math.max(146,Math.min(382,button.getBoundingClientRect().width*1.85));
        f.turn=wrap(drag.angle+dx/arc*2*Math.PI);
      } else {
        f.anchor=floorPoint(drag.fromX+dx*drag.unit,drag.fromY+dy*drag.unit);
      }
      dirty=true;
      render();
    });
    function release(e){
      if(!drag||drag.id!==e.pointerId||drag.i!==i)return;
      if(button.hasPointerCapture(e.pointerId))button.releasePointerCapture(e.pointerId);
      button.classList.remove('held');
      drag=null;
      dirty=true;
    }
    for(const evt of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(evt,release);
    button.addEventListener('click',e=>{
      if(moved&&e.detail){moved=false;return;}
      if(getCurrent()<0)choose(i,button);
    });
    button.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      if(getCurrent()>=0 && !e.shiftKey)return;
      e.stopPropagation();e.preventDefault();haltTour();
      const f=figures[i],dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
      const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
      if(tool==='turn'||e.shiftKey)f.turn=wrap(f.yaw+(dx||dy)*Math.PI/9);
      else f.anchor=floorPoint(f.x+dx*17,f.y+dy*17);
      dirty=true;
    });
    document.querySelector('#cast').append(button);
    return button;
  });

  function floorPoint(px,py) {
    // 扣除牆面、沙發與工作桌占用的地面。
    const x=clamp(px,215,1457);
    let low=374+Math.abs(835-x)*.375;
    if(x<500)low+=37;
    if(x>=490&&x<=713)low=Math.max(low,485-(x-490)*.33);
    if(x>864&&x<1162)low=Math.max(low,435+(x-864)*.338);
    if(x>=1162)low=Math.max(low,485+(x-1162)*.34);
    const high=893-Math.abs(835-x)*.386;
    let y=clamp(py,low,high);
    // 家具後側的窄道不能容納整隻公仔，移向桌面時沿桌邊滑行。
    if(x>540 && x<1103){
      const back=483+(x-540)*.345;
      const front=685+(x-540)*.348;
      if(y>back-36&&y<front+20){
        if(y<.5*(back+front))y=Math.max(low,back-36);
        else y=Math.min(high,front+20);
      }
    }
    // 將斜放的指揮桌投影到拖曳位置，讓公仔停在離手勢最近的桌緣。
    const desk=StudioCommand.table;
    const dx=x-desk.x,cs=Math.cos(desk.yaw),sn=-Math.sin(desk.yaw);
    const w=desk.width*1.10,d=desk.width*.74;
    const back=desk.y+.365*Math.max((-w-dx*cs)/sn,(-d+dx*sn)/cs);
    const front=desk.y+.365*Math.min((w-dx*cs)/sn,(d+dx*sn)/cs);
    if(y>back&&y<front)y=front>high||y-back<front-y?Math.max(low,back):front;
    return [x,y];
  }
  function drawPose(i,f){
    const [ox,oy]=team[i].stand;
    const [dx,dy,rot]=StudioFigures.movement(i,simTime);
    f.x=f.anchor?f.anchor[0]:ox+dx;
    f.y=f.anchor?f.anchor[1]:oy+dy;
    f.seated=Number(i===2&&!f.anchor);
    if(i===3&&f.turn==null){
      const [cx,cy]=figures[4].anchor||team[4].stand;
      f.yaw=Math.atan2(cx-f.x,(cy-f.y)/.365)+rot+.97;
    }else f.yaw=f.turn??rot;
    if(returning){
      const a=clamp((performance.now()-returning.time)/660,0,1),p=1-a*a*(3-2*a);
      const origin=returning.from[i];
      f.x+=(origin.x-f.x)*p; f.y+=(origin.y-f.y)*p; f.yaw+=wrap(origin.yaw-f.yaw)*p;
      f.seated+=((origin.seated||0)-f.seated)*p;
      if(a===1)returning=null;
    }
    const model=StudioFigures.build(i,simTime,f);
    const station=stations[i];
    station.classList.toggle('seated',f.seated>.5);
    station.style.left=(f.x/1672*100)+'%';
    station.style.top=((f.y-model.lift*f.width*.93+f.seated*15)/941*100)+'%';
    station.style.zIndex=Math.round(f.y);
    station.style.setProperty('--rise',(model.lift*100*.93/team[i].proportion)+'%');
    const behindDesk=f.x>550&&f.x<1088&&f.y<558+(f.x-575)*.37;
    station.firstChild.style.opacity=f.seated ? .7 : behindDesk ? .105 : clamp(1-model.lift*1.8,.23,.98);
    return model;
  }
  function render(){
    StudioCommand.display(simTime);
    const view=getCurrent(),frames=[StudioFigures.build(5,simTime,StudioCommand.table)];
    for(let i=0;i<figures.length;i++){
      if(view>=0&&view!==i)continue;
      frames.push(drawPose(i,figures[i]));
    }
    renderer.draw(frames);
    dirty=false;
  }
  function tick(now) {
    animationId=requestAnimationFrame(tick);
    if(document.hidden){last=now;return;}
    const delta=now-last;
    if(!dirty&&delta<(renderer.hardware?1000/48:1000/23))return;
    last=now;
    if(!isPaused())simTime+=Math.min(.09,delta/1000);
    if(!isPaused()||dirty||returning)render();
  }
  function mode(value){
    tool=value;
    moveButton.setAttribute('aria-pressed',String(tool==='move'));
    rotateButton.setAttribute('aria-pressed',String(tool==='turn'||getCurrent()>=0));
    room.dataset.mode=tool;
    document.querySelector('#gesture').textContent=tool==='move'?'拖曳移動，點選公仔查看任務。':'左右拖曳旋轉，點選公仔查看任務。';
  }
  function restore(){
    const view=getCurrent();
    if(!isPaused())returning={from:figures.map(f=>({...f})),time:performance.now()};
    figures.forEach((f,i)=>{
      if(view<0||view===i){f.anchor=null;f.turn=null;}
    });
    dirty=true;
    if(view<0)mode('move');
    message.textContent=view<0?'公仔已回到工作位置':'已恢復工作方向';
    if(view>=0)layout();
    else render();
  }
  moveButton.addEventListener('click',()=>mode('move'));
  rotateButton.addEventListener('click',()=>{
    const i=getCurrent();
    if(i<0){mode('turn');return;}
    haltTour();
    const f=figures[i];
    if(!isPaused())returning={time:performance.now(),from:figures.map(item=>({...item}))};
    f.turn=wrap(f.yaw+Math.PI/4);
    dirty=true;
  });
  reset.addEventListener('click',restore);
  function update(natural,zoom){
    renderer.resize(natural*zoom*Math.min(window.devicePixelRatio*1.18,2.1));
    controls.classList.toggle('turn-only',getCurrent()>=0);
    rotateButton.title=getCurrent()>=0?'旋轉 45 度':'左右拖曳公仔可旋轉';
    mode(tool);
    dirty=true;
    render();
  }
  mode('move');
  tick(performance.now());
  window.addEventListener('pagehide',()=>cancelAnimationFrame(animationId));
  window.addEventListener('pageshow',e=>{if(e.persisted)tick(performance.now());});
  return {stations,figures,update,restore};
}
