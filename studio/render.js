// 正投影相機與室內背景使用同一個畫面座標系。深度緩衝讓前後遮擋隨轉向變化。
const FigureRenderer = (() => {
  'use strict';
  const s=.365, c=Math.sqrt(1-s*s);
  // 將底圖中的桌板、螢幕與桌腳回推為只寫入深度的平面。
  // 每個頂點以底圖 X、Y 與垂直投影到地面的 Y 表示。
  function deskDepth() {
    const verts=[],tris=[];
    function quad(a,b,d,e){
      const i=verts.length/6;
      for(const [x,y,floor] of [a,b,d,e])verts.push(x,(floor-y)/c,(floor-550)/s,0,0,1);
      tris.push(i,i+1,i+2,i,i+2,i+3);
    }
    const top=[[575,555,670],[705,497,612],[1074,628,744],[946,697,813]];
    quad(...top);
    quad(top[0],top[3],[946,710,813],[575,568,670]);
    quad(top[0],[696,505,619],[696,621,621],[575,670,670]);
    quad(top[3],top[2],[1074,745,745],[946,813,813]);
    quad([849,663,770],[946,698,813],[946,813,813],[849,775,775]);
    quad([716,431,603],[841,473,649],[841,565,649],[716,522,603]);
    quad([845,475,651],[981,520,702],[981,607,702],[845,561,651]);
    quad([758,529,634],[791,545,648],[791,564,648],[758,549,634]);
    quad([895,571,685],[926,580,697],[926,603,697],[895,592,685]);
    const shape={vertices:new Float32Array(verts),indices:new Uint16Array(tris)};
    return {x:0,y:550,width:1,occlusion:new Float32Array(16),depthOnly:true,
      parts:[{shape,m:FigureGeometry.identity,size:[1,1,1],tint:[0,0,0,0]}]};
  }
  const desk=deskDepth();
  const vertex = `
    precision highp float;
    attribute vec3 aVertex, aNormal;
    uniform mat3 basis;
    uniform vec3 center, size;
    uniform vec3 origin;
    uniform float elevation;
    varying vec3 vNorm, vPoint, vLocal;
    void main() {
      vec3 p = center + basis * (aVertex * size);
      vec3 n = normalize(basis * (aNormal / size));
      float s=elevation, c=sqrt(1.-s*s);
      vNorm = n;
      vPoint = p;
      vLocal = aVertex;
      vec2 xy = origin.xy + origin.z * vec2(p.x, s*p.z-c*p.y);
      float depth = (origin.y-550.)*c/s + (p.y*s+p.z*c)*origin.z;
      gl_Position = vec4(xy.x/836.-1.,1.-xy.y/470.5,-depth/1850.,1.);
    }`;
  const fragment = `
    precision highp float;
    uniform vec4 paint;
    uniform vec4 occ[4];
    varying vec3 vNorm, vPoint, vLocal;
    float occlusion(vec4 o,vec3 n) {
      vec3 d=o.xyz-vPoint;
      float len=length(d)+0.0001;
      return clamp(dot(n,d)/len+.27,0.,1.)*min(1.,(o.w*o.w)/(len*len));
    }
    float grain(vec2 p) {
      vec3 p3=fract(vec3(p.xyx)*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    void main() {
      vec3 n=normalize(vNorm);
      vec3 eye=vec3(0.,.365,.931);
      vec3 key=normalize(vec3(-.55,.84,.37));
      float shine=clamp(dot(n,eye),0.,1.);
      float sky=smoothstep(-.95,.95,n.y);
      float side=smoothstep(-.9,1.,dot(n,key));
      float rim=pow(1.-shine,3.);
      float spec=max(dot(n,normalize(eye+key)),0.);
      vec3 col=paint.rgb;
      if(paint.w>1.5 && paint.w<2.5){
        vec3 cool=mix(vec3(.19,.40,1.),vec3(.36,.92,1.),smoothstep(-.43,.25,vLocal.y-.62*vLocal.x));
        vec3 violet=mix(vec3(.43,.32,1.),vec3(.96,.52,1.),smoothstep(-.18,.42,vLocal.x-.08*vLocal.y));
        col=mix(cool,violet,smoothstep(-.22,.34,vLocal.x+.20*vLocal.y));
      }
      if(paint.w>.5 && paint.w<1.5) {
        vec3 refl=reflect(-eye,n);
        float light=smoothstep(.37,1.,refl.y);
        float shineDot=smoothstep(.981,.993,spec);
        vec3 dark=mix(col,vec3(.24,.235,.26),light*.83)+pow(spec,26.)*.085+rim*.16;
        float small=pow(max(dot(n,normalize(vec3(.45,.87,.61))),0.),160.);
        gl_FragColor=vec4(mix(dark+small*.5,vec3(.99,1.,1.),shineDot),1.);
        return;
      }
      float ao=0.;
      for(int i=0;i<4;i++) ao+=occlusion(occ[i],n);
      float lighting=.665+.195*sky+.144*side+.026*pow(spec,6.);
      vec3 bounce=vec3(.074,.049,.032)*max(0.,-n.y);
      vec3 rgb=col*(lighting+bounce);
      rgb*=1.-clamp(.33*ao,0.,.40);
      rgb*=.84+.16*smoothstep(-.035,.09,vPoint.y);
      if(paint.w<.5 || (paint.w>1.5 && paint.w<2.5)){
        rgb += (.062+.07*sky)*rim + vec3(.025,.017,.012)*pow(spec,8.);
      } else {
        rgb+=.12*pow(spec,28.)+.048*rim;
      }
      if(paint.w>3.5)rgb=mix(rgb,col,.8);
      rgb=min(rgb,vec3(.90))+.10*(1.-exp(-10.*max(rgb-vec3(.90),vec3(0.))));
      if(paint.w<2.5)rgb+=(grain(floor(gl_FragCoord.xy))-.5)*.032;
      gl_FragColor=vec4(rgb,1.);
    }`;

  function gpu(gl) {
    function compile(type,source){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      return shader;
    }
    const program=gl.createProgram();
    gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.clearColor(0,0,0,0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const a=gl.getAttribLocation(program,'aVertex'), b=gl.getAttribLocation(program,'aNormal');
    gl.enableVertexAttribArray(a); gl.enableVertexAttribArray(b);
    const u={};
    for(const name of ['basis','center','size','origin','paint','occ[0]','elevation']) u[name]=gl.getUniformLocation(program,name);
    gl.uniform1f(u.elevation,s);
    const cache=new WeakMap();
    function buffer(target,data){
      const id=gl.createBuffer();
      gl.bindBuffer(target,id);
      gl.bufferData(target,data,gl.STATIC_DRAW);
      return id;
    }
    return function draw(canvas,frames){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      let prev=null;
      for(const f of frames) {
        if(f.depthOnly)gl.colorMask(false,false,false,false);
        gl.uniform3f(u.origin,f.x,f.y,f.width);
        gl.uniform4fv(u['occ[0]'],f.occlusion);
        for(const {shape,m,size,tint} of f.parts) {
          if(prev!==shape){
            if(!cache.has(shape))cache.set(shape,[buffer(gl.ARRAY_BUFFER,shape.vertices),buffer(gl.ELEMENT_ARRAY_BUFFER,shape.indices)]);
            const [v,i]=cache.get(shape);
            gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);
            gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(b,3,gl.FLOAT,false,24,12);
            prev=shape;
          }
          gl.uniformMatrix3fv(u.basis,false,m.slice(0,9));
          gl.uniform3f(u.center,m[9],m[10],m[11]);
          gl.uniform3fv(u.size,size);
          gl.uniform4fv(u.paint,tint);
          gl.drawElements(gl.TRIANGLES,shape.indices.length,gl.UNSIGNED_SHORT,0);
        }
        if(f.depthOnly)gl.colorMask(true,true,true,true);
      }
    };
  }

  // 沒有 WebGL 的瀏覽器仍使用相同立體頂點和深度測試，改由 CPU 繪製。
  function cpu(canvas){
    const ctx=canvas.getContext('2d');
    const tmp=new Float32Array(7*6800);
    let image,depth;
    function tri(i,j,k,w,h,mask){
      const ax=tmp[i], ay=tmp[i+1], bx=tmp[j], by=tmp[j+1], cx=tmp[k], cy=tmp[k+1];
      const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if(mask?Math.abs(det)<.0001:det>=-.0001)return;
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
      const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
      const px=image.data;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const v=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det;
        const t=((y-ay)*(bx-ax)-(x-ax)*(by-ay))/det;
        const u=1-t-v;
        if(t<-.0001||v<-.0001||u<-.0001)continue;
        const z=u*tmp[i+2]+v*tmp[j+2]+t*tmp[k+2],loc=y*w+x;
        if(z<depth[loc])continue;
        depth[loc]=z;
        if(mask)continue;
        const q=loc*4;
        for(let n=0;n<3;n++)px[q+n]=u*tmp[i+n+3]+v*tmp[j+n+3]+t*tmp[k+n+3];
        px[q+3]=255;
      }
    }
    return (surface,frames)=>{
      const w=surface.width,h=surface.height;
      if(!image||image.width!==w||image.height!==h){image=ctx.createImageData(w,h);depth=new Float32Array(w*h);}
      image.data.fill(0);depth.fill(-2000);
      for(const f of frames)for(const {shape,m,size,tint} of f.parts){
        const vs=shape.vertices,ids=shape.indices;
        for(let l=0,r=0;l<vs.length;l+=6,r+=7){
          const x=vs[l]*size[0],y=vs[l+1]*size[1],z=vs[l+2]*size[2];
          const py=m[1]*x+m[4]*y+m[7]*z+m[10],pz=m[2]*x+m[5]*y+m[8]*z+m[11];
          tmp[r]=(f.x+f.width*(m[0]*x+m[3]*y+m[6]*z+m[9]))*w/1672;
          tmp[r+1]=(f.y+f.width*(s*pz-c*py))*h/941;
          tmp[r+2]=(f.y-550)*c/s+f.width*(s*py+c*pz);
          const a=vs[l+3]/size[0],b=vs[l+4]/size[1],d=vs[l+5]/size[2];
          const il=1/Math.sqrt(a*a+b*b+d*d);
          const nx=(m[0]*a+m[3]*b+m[6]*d)*il,ny=(m[1]*a+m[4]*b+m[7]*d)*il,nz=(m[2]*a+m[5]*b+m[8]*d)*il;
          const lit=.891+.106*ny+.124*(-.57*nx+.8*ny+.4*nz);
          const shine=Math.max(0,-.31*nx+.64*ny+.70*nz);
          const spec=tint[3]===1?Math.pow(shine,60)*245:Math.pow(shine,16)*15;
          const fac=Math.max(.0,Math.min(1,.43+x*1.5+y*.28));
          for(let j=0;j<3;j++){
            const base=tint[3]===2?(j===0?.19+.7*fac:j===1?.79-.35*fac+.36*y:1):tint[j];
            tmp[r+3+j]=255*base*lit+spec;
          }
        }
        for(let l=0;l<ids.length;l+=3)tri(ids[l]*7,ids[l+1]*7,ids[l+2]*7,w,h,f.depthOnly);
      }
      ctx.putImageData(image,0,0);
    };
  }
  function create(canvas) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:true});
    let draw=gl?gpu(gl):cpu(canvas);
    canvas.dataset.engine=gl?'webgl':'software';
    canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
    canvas.addEventListener('webglcontextrestored',()=>{draw=gpu(gl);});
    return {
      hardware:!!gl,
      resize(target){
        const w=Math.round(Math.min(gl?2680:1410,Math.max(900,target)));
        if(canvas.width!==w){canvas.width=w;canvas.height=Math.round(w*941/1672);}
      },
      draw(frames){draw(canvas,[desk,...frames]);}
    };
  }
  return {create};
})();
