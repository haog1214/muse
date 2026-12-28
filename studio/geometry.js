// 所有模型使用右手座標。+Y 朝上，+Z 朝向觀察者，單位為一隻公仔的原始寬度。
const FigureGeometry = (() => {
  'use strict';
  const {sin,cos,PI,abs,sign,exp,hypot}=Math;
  const tau=PI*2;
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const unit=a=>scale(a,1/(hypot(...a)||1));
  const identity = [1,0,0,0,1,0,0,0,1,0,0,0];
  const vector = (m,x,y,z) => [
    m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z
  ];
  const point=(m,x,y,z)=>add(vector(m,x,y,z),m.slice(9));
  function frame(m,x=0,y=0,z=0,yaw=0,pitch=0,roll=0) {
    const a=sin(yaw),b=cos(yaw),c=sin(pitch),d=cos(pitch),e=sin(roll),f=cos(roll);
    const t=point(m,x,y,z);
    if (!(yaw||pitch||roll)) return [...m.slice(0,9),...t];
    return [
      ...vector(m,b*f+a*c*e,d*e,-a*f+b*c*e),
      ...vector(m,-b*e+a*c*f,d*f,a*e+b*c*f),
      ...vector(m,a*d,-c,b*d),...t
    ];
  }
  // 將局部 Y 軸對準端點方向，用於觸角、筆、手臂及道具。
  function span(m,a,b) {
    const y=unit(sub(b,a));
    const x=unit(cross(y,abs(y[2])<.96?[0,0,1]:[1,0,0]));
    return [...vector(m,...x),...vector(m,...y),...vector(m,...cross(x,y)),...point(m,...scale(add(a,b),.5))];
  }
  function surface(cols,rows,position,normal) {
    const vertices=[],indices=[];
    const eps=.00018;
    for(let j=0;j<=rows;j++) {
      for(let i=0;i<=cols;i++) {
        const u=i/cols,v=j/rows;
        const p=position(u,v);
        let n;
        if(normal) n=normal(u,v,p);
        else {
          const t=Math.min(.9995,Math.max(.0005,v));
          const dx=sub(position(u+eps,t),position(u-eps,t));
          const dy=sub(position(u,t+eps),position(u,t-eps));
          n=unit(cross(dx,dy));
        }
        vertices.push(...p,...n);
        if(i<cols && j<rows){
          const k=j*(cols+1)+i;
          indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
        }
      }
    }
    return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
  }
  const sphere=(u,v)=>{
    const a=u*tau,b=(v-.5)*PI;
    return [sin(a)*cos(b),sin(b),cos(a)*cos(b)];
  };
  const raised=(v,p)=>abs(v)<1e-12?0:sign(v)*Math.pow(abs(v),p);
  function softBox(p,q,cols=24,rows=16){
    return surface(cols,rows,(u,v)=>{
      const y=(v-.5)*PI;
      return [raised(sin(u*tau),p)*raised(cos(y),q),raised(sin(y),q),raised(cos(u*tau),p)*raised(cos(y),q)];
    },(u,v)=>{
      const y=(v-.5)*PI;
      return unit([raised(sin(u*tau),2-p)*raised(cos(y),2-q),raised(sin(y),2-q),raised(cos(u*tau),2-p)*raised(cos(y),2-q)]);
    });
  }
  function lathe(profile,cols=24) {
    return surface(cols,profile.length-1,(u,v)=>{
      const [r,y]=profile[Math.round(v*(profile.length-1))]; return [r*sin(tau*u),y,r*cos(tau*u)];
    },(u,v)=>{
      const i=Math.round(v*(profile.length-1)),p=profile[Math.max(0,i-1)],q=profile[Math.min(i+1,profile.length-1)];
      return unit([sin(tau*u)*(q[1]-p[1]),p[0]-q[0],cos(tau*u)*(q[1]-p[1])]);
    });
  }
  function ring(fat,arc=tau) {
    return surface(48,10,(u,v)=>{
      const r=1+fat*cos(tau*v);
      return [r*cos(u*arc),r*sin(u*arc),fat*sin(tau*v)];
    });
  }
  // 雲朵使用平滑聯集求出封閉曲面，背面與側面均為實體。
  const lobes=[
    [0,.170,0,.199,.225,.213],[-.18,.071,0,.176,.185,.202],[.18,.071,0,.176,.185,.202],
    [-.298,-.063,0,.202,.202,.215],[.298,-.063,0,.202,.202,.215],
    [-.174,-.205,0,.16,.168,.194],[.174,-.205,0,.16,.168,.194],
    [0,-.204,0,.2,.185,.224],[0,-.045,0,.376,.316,.286]
  ];
  function cloudDistance(x,y,z) {
    let f=10;
    for(const [cx,cy,cz,rx,ry,rz] of lobes){
      const g=(Math.sqrt(((x-cx)/rx)**2+((y-cy)/ry)**2+((z-cz)/rz)**2)-1)*ry;
      const k=.056, h=Math.max(k-abs(f-g),0);
      f=Math.min(f,g)-h*h/(4*k);
    }
    return f;
  }
  function cloudPoint(u,v){
    const [x,y,z]=sphere(u,v);
    let a=0,b=.56;
    for(let i=0;i<16;i++){
      const r=(a+b)/2;
      if(cloudDistance(x*r,y*r,z*r)>0) b=r; else a=r;
    }
    return [x*a,y*a,z*a];
  }
  function cloudNormal(u,v,[x,y,z]){
    const e=.003, d=cloudDistance;
    return unit([d(x+e,y,z)-d(x-e,y,z),d(x,y+e,z)-d(x,y-e,z),d(x,y,z+e)-d(x,y,z-e)]);
  }
  function starPoint(u,v) {
    const a=tau*u,b=(v-.5)*PI,c=cos(b);
    const rad=(.315+c**1.45*(.048+.111*cos(a*4)+.026*cos(a*8)))*c;
    return [cos(a)*rad,sin(a)*rad,.231*sin(b)];
  }
  const shapes={
    orb:surface(32,20,sphere,(u,v,p)=>p),
    large:surface(56,36,sphere,(u,v,p)=>p),
    bead:surface(16,12,sphere,(u,v,p)=>p),
    capsule:softBox(1,.61,24,16),
    cushion:softBox(.80,.81,36,24),
    box:softBox(.16,.16,24,16),
    case:softBox(.32,.29),
    pipe:lathe([[0,-1],[.91,-1],[1,-.97],[1,.97],[.91,1],[0,1]]),
    cone:lathe([[0,-1],[1,-1],[.004,1]]),
    ring:ring(.125),rim:ring(.059),orbit:ring(.023),halo:ring(.205),
    cloud:surface(100,60,cloudPoint,cloudNormal),
    star:surface(100,56,starPoint)
  };
  return {identity,frame,span,point,add,sub,scale,unit,shapes};
})();
