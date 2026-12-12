// Original spatial dot field, projected from a gently curved surface.
// The hero itself is the original photograph-like artwork, not a mesh or a
// flat card pretending to make a full rotation. Render only on user movement.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const ease=(lo,hi,n)=>{const t=clamp((n-lo)/(hi-lo),0,1);return t*t*(3-2*t);};

// World coordinates -> perspective projection. Pure math for deterministic
// checks; the spacing and iteration bounds remain modest even on large displays.
export function projectDots(width,height,{intro=0,travel=0,x=0,y=0}={}) {
  width=Math.max(1,width);height=Math.max(1,height);
  const short=Math.min(width,height);
  const spacing=Math.max(18,Math.min(29,short*.033),width/112,height/104);
  const columns=Math.min(96,Math.ceil(width*.82/spacing)+3);
  const rows=Math.min(96,Math.ceil(height*.89/spacing)+3);
  const emerge=ease(.12,.78,intro);
  const phase=1.45*intro+travel*.38;
  const pitch=.23+.21*emerge+.045*y;
  const yaw=-.045+.035*x;
  const sinPitch=Math.sin(pitch),cosPitch=Math.cos(pitch),sinYaw=Math.sin(yaw),cosYaw=Math.cos(yaw);
  const focal=Math.max(width,height)*1.08+240;
  const amplitude=short*(.04+.06*emerge);
  const waveLength=Math.max(220,short*.67), scrollOffset=-(travel*height*.025)%spacing;
  const opacity=.15+.18*emerge;
  const points=[];
  for(let j=-rows;j<=rows;j++) {
    const v=j*spacing+scrollOffset;
    for(let i=-columns;i<=columns;i++) {
      const u=i*spacing;
      // The wave is real depth, not a stretched 2-D texture. Dots nearer the
      // camera become wider spaced and slightly larger.
      const wave=amplitude*Math.cos(u/waveLength*2.2+phase)*Math.sin(v/waveLength*1.85-phase*.48);
      const worldY=v*cosPitch-wave*sinPitch;
      const worldZ=v*sinPitch+wave*cosPitch;
      const worldX=u*cosYaw+worldZ*sinYaw;
      const depth=worldZ*cosYaw-u*sinYaw;
      const p=clamp(focal/(focal-depth),.66,1.57);
      const sx=width*.5+worldX*p-x*9;
      const sy=height*.5+worldY*p-y*7;
      if(sx< -3||sx>width+3||sy< -3||sy>height+3)continue;
      // Soft central negative space protects the hand and the actual copy.
      const dx=(sx-width*.5)/(width*.54),dy=(sy-height*.47)/(height*.62);
      const fromCenter=Math.hypot(dx,dy);
      const clear=.18+.82*ease(.18,.84,fromCenter);
      const edge=1-.36*ease(1.02,1.47,fromCenter);
      const nearPointer=1-.85*ease(0,.75,Math.hypot((sx-width*.5)/width-x*.44,(sy-height*.5)/height-y*.44));
      const alpha=clamp(opacity*clear*edge*(.76+p*.24)+Math.abs(x+y)*nearPointer*.014,0,.40);
      const radius=clamp((.90+.25*emerge)*p,.58,1.78);
      points.push({x:sx,y:sy,radius,alpha});
    }
  }
  return points;
}

export function setupPhotoDepth(visual,canvas) {
  const art=visual.querySelector(".handArt");
  let ctx=null;
  try{ctx=canvas.getContext("2d");}catch{/* A static CSS grid works without canvas. */}
  let mode=ctx?"projected":"static";
  canvas.dataset.renderer=mode;
  let active=false,lastKey="",draws=0,pointCount=0;
  const clearPhoto=()=>{for(const [name,value] of Object.entries({"--photo-x":"0px","--photo-y":"0px","--photo-roll":"0deg","--photo-yaw":"0deg","--photo-pitch":"0deg"}))art.style.setProperty(name,value);};
  function setScene({home,visible=false,intro=0,first=0,final=0,travel=0,x=0,y=0,staticMotion=false}) {
    active=home;
    if(!home){lastKey="";clearPhoto();return;}
    x=staticMotion?0:clamp(x,-1,1);y=staticMotion?0:clamp(y,-1,1);
    if(visible&&!staticMotion){
      // Deliberately shallow parallax, never an edge-on turn of the photo.
      art.style.setProperty("--photo-x",`${(x*7).toFixed(2)}px`);
      art.style.setProperty("--photo-y",`${(y*5).toFixed(2)}px`);
      art.style.setProperty("--photo-roll",`${(-3*first+4*final+.7*x).toFixed(3)}deg`);
      art.style.setProperty("--photo-yaw",`${(5*first-3*final+3*x).toFixed(3)}deg`);
      art.style.setProperty("--photo-pitch",`${(-2*first+3*final-2*y).toFixed(3)}deg`);
    }else clearPhoto();
    if(!ctx)return;
    const w=Math.max(1,window.innerWidth||document.documentElement.clientWidth||1024);
    const h=Math.max(1,window.innerHeight||800);
    // Bound the backing store for Retina and very large displays.
    const dpr=Math.min(clamp(window.devicePixelRatio||1,1,2),Math.sqrt(8000000/(w*h)),4096/Math.max(w,h));
    const p=staticMotion?1:intro,t=staticMotion?0:travel;
    const key=[w,h,dpr,p.toFixed(4),t.toFixed(4),x.toFixed(3),y.toFixed(3)].join(":");
    if(key===lastKey)return;
    lastKey=key;
    try {
      const bw=Math.round(w*dpr),bh=Math.round(h*dpr);
      if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;}
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);
      const points=projectDots(w,h,{intro:p,travel:t,x,y});
      ctx.fillStyle="#66666b";
      // Batch paths by opacity, avoiding thousands of canvas fill calls.
      const bins=Array.from({length:30},()=>[]);
      for(const dot of points)bins[Math.max(1,Math.min(29,Math.round(dot.alpha*72)))].push(dot);
      for(let i=1;i<bins.length;i++){
        if(!bins[i].length)continue;
        ctx.globalAlpha=i/72;
        ctx.beginPath();
        for(const dot of bins[i]){ctx.moveTo(dot.x+dot.radius,dot.y);ctx.arc(dot.x,dot.y,dot.radius,0,Math.PI*2);}
        ctx.fill();
      }
      ctx.globalAlpha=1;
      draws++;pointCount=points.length;
    }catch{
      ctx=null;mode="static";canvas.dataset.renderer=mode;
    }
  }
  return {setScene,get mode(){return mode;},get active(){return active;},get draws(){return draws;},get pointCount(){return pointCount;}};
}
