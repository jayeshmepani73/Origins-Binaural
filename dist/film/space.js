/* Camera stage. All builders share one context. Each scene is its own world,
   so a fast seek can render the destination without visiting earlier scenes. */
window.makeSpace=function(canvas,images){
 const T=window.THREE, {min,max,sin,cos,atan,sqrt}=Math;
 const sat=v=>max(0,min(1,v)),smooth=(a,b,v)=>{const k=sat((v-a)/(b-a));return k*k*(3-2*k)};
 const eye=new T.PerspectiveCamera(38,1,.035,170),scenes=new Map(),maps=new Map();
 let renderer,screenW,screenH,soft=false,bad=false,lost=false;
 try{
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true});
   if(gl){
     renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:false,premultipliedAlpha:true});
     renderer.setClearColor(0,0);
     renderer.debug.onShaderError=(gl,program,vs,fs)=>{
       console.error('Scene shader',gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs),gl.getProgramInfoLog(program));bad=true
     };
     canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;canvas.hidden=true});
     canvas.addEventListener('webglcontextrestored',()=>{lost=false;screenW=0})
   }
 }catch(error){console.warn('Using software projection',error);renderer=null}
 const api={
  texture(key){
    if(maps.has(key))return maps.get(key);
    const image=images[key],tex=new T.Texture();
    tex.colorSpace=T.SRGBColorSpace;
    const update=()=>{
      const size=(key.startsWith('earth')&&!soft&&innerWidth>720)?4096:2048;
      if(image.naturalWidth>size){
        const scaled=document.createElement('canvas');scaled.width=size;scaled.height=Math.round(size*image.naturalHeight/image.naturalWidth);
        scaled.getContext('2d').drawImage(image,0,0,scaled.width,scaled.height);tex.image=scaled
      }else tex.image=image;
      tex.needsUpdate=true
    };
    if(image.naturalWidth)update();else image.addEventListener('load',update,{once:true});
    maps.set(key,tex);return tex
  },
  glow(size,color,opacity){
    if(!api.radial){
      const a=document.createElement('canvas');a.width=a.height=192;const c=a.getContext('2d'),g=c.createRadialGradient(96,96,0,96,96,96);
      for(const [r,b] of [[0,1],[.085,.76],[.2,.39],[.41,.15],[.77,.022],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+b+')');
      c.fillStyle=g;c.fillRect(0,0,192,192);api.radial=new T.CanvasTexture(a)
    }
    const sprite=new T.Sprite(new T.SpriteMaterial({map:api.radial,color,opacity,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
    sprite.scale.set(size,size,1);return sprite
  }
 };
 const cues=[
  [.45,8.71,buildDawn],[8.31,11.04,buildStellar],[11.45,16.55,buildOrbits],[16.55,20.89,buildTide],[27.46,29,buildHome]
 ];
 function prepare(i){
    if(scenes.has(i))return scenes.get(i);
    const scene=new T.Scene(),root=new T.Group();scene.add(root);
    const update=cues[i][2](T,root,api);
    const rec={scene,root,update};scenes.set(i,rec);return rec
 }
 const prime=i=>{if(!renderer||bad||lost||scenes.has(i))return;
   try{
     const rec=prepare(i);
     if(renderer.compileAsync)renderer.compileAsync(rec.scene,eye).catch(()=>{});
   }catch(e){bad=true;console.error(e)}
 };
 if(renderer)(window.requestIdleCallback||window.setTimeout)(()=>prime(0));
 function render(p,t,w,h,mx,my,v,low){
   if(!renderer||lost||bad){canvas.hidden=true;return false}
   try{
     let i=cues.findIndex(([a,b])=>p>=a&&p<=b);
     if(i<0){canvas.hidden=true;const next=cues.findIndex(([a])=>a>p&&a-p<.96);if(next>=0)prime(next);return false;}
     // Dissolve the whole orbital layer before the ocean caption. Restore
     // opacity for every other scene, including after a backwards seek.
     const opacity=p<=16.55?1-smooth(16.23,16.375,p):1;
     if(canvas.style.opacity!==String(opacity))canvas.style.opacity=opacity;
     const mobile=w/h<.92;
     if(w!==screenW||h!==screenH||soft!==low){
       screenW=w;screenH=h;soft=low;
       const dpr=min(window.devicePixelRatio||1,1.85,sqrt((low?960000:2360000)/(w*h)));
       renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false);
     }
     const leave=smooth(28.07,28.84,p);
     let x=mobile?.5:.63,y=mobile?.35:.42;
     x+=(.5-x)*leave;y+=(.25-y)*leave;
     x+=(.5-x)*v.focus; y+=(.48-y)*v.focus;
     const m=min(w,h);
     x+=mx*.012*m/w;y+=my*.014*m/h;
     eye.fov=360/Math.PI*atan(.3443*h/m);
     eye.zoom=v.zoom;
     eye.setViewOffset(w,h,(.5-x)*w,(.5-y)*h,w,h);
     const action=smooth(.45,1.5,p)*(1-smooth(27.46,27.86,p))+smooth(28.04,28.54,p);
     const yaw=v.yaw+action*(.046*mx+.044*sin(t*.21)),pitch=v.pitch+.048*my*action;
     eye.position.set(6*sin(yaw)*cos(pitch),6*sin(pitch),6*cos(yaw)*cos(pitch));
     eye.lookAt(0,0,0);
     renderer.autoClear=true;
     for(;i<cues.length&&cues[i][0]<=p;i++){
        const rec=prepare(i);
        rec.update({p,t,yaw,pitch,zoom:v.zoom,low,mobile});
        if(!renderer.autoClear)renderer.clearDepth();
        renderer.render(rec.scene,eye);renderer.autoClear=false
     }
     if(i<cues.length && cues[i][0]-p<1.3)prime(i);
     canvas.hidden=bad;return !bad
   }catch(e){console.error(e);bad=true;canvas.hidden=true;return false}
 }
 return {render,get hardware(){return !!renderer&&!lost&&!bad}}
};
