// Photo-only turntable. The 208 positions are pre-rendered image frames,
// assembled from 32 photographic source views. No 3D renderer or per-pixel
// animation work runs in the browser.
import {TURNTABLE_DATA} from "./turntable-data.js";
const {width:W,height:H,samples:SAMPLES,views:VIEWS}=TURNTABLE_DATA;
const TILES=16,STRIDE_X=376,STRIDE_Y=368,PAD_X=8,PAD_Y=11;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function sampleTurntable(progress) {
  const step=Math.round(clamp(Number.isFinite(progress)?progress:0,0,1)*SAMPLES);
  const pos=step/SAMPLES*VIEWS.length,whole=Math.floor(pos),sample=Math.min(SAMPLES-1,step),tile=sample%TILES;
  return {step,a:whole%VIEWS.length,b:(whole+1)%VIEWS.length,mix:pos-whole,
    still:step===0||step===SAMPLES,group:Math.floor(sample/TILES),sx:(tile%4)*STRIDE_X+PAD_X,sy:Math.floor(tile/4)*STRIDE_Y+PAD_Y};
}
export function setupTurntable(schedule) {
  const art=document.querySelector(".handArt"),canvas=document.querySelector("#handTurntable");
  const sources=[document.querySelector("#originalHand"),document.querySelector("#turntableSheetA"),document.querySelector("#turntableSheetB")];
  const groups=Array.from({length:Math.ceil(SAMPLES/TILES)},(_,i)=>({status:"idle",color:document.querySelector("#turnColor"+i),mask:document.querySelector("#turnMask"+i)}));
  let ctx;try{ctx=canvas.getContext("2d");}catch{/* Keep the approved original. */}
  let sourceState=ctx?"idle":"fallback",active=false,lastKey="",draws=0,requested=0,stage="still",currentGroup=-1;
  canvas.width=W;canvas.height=H;
  const still=()=>{art.dataset.turntable="still";art.dataset.photoFrame=String(requested);lastKey="";stage="still";};
  const loaded=img=>img.complete&&img.naturalWidth>0;
  function checkSource(){
    if(sourceState==="loading"&&sources.every(loaded)){sourceState="ready";schedule();}
  }
  function loadSource(){
    if(sourceState!=="idle")return;sourceState="loading";
    for(const img of sources.slice(1))img.src=img.dataset.src;
    checkSource();
  }
  for(const img of sources){img.addEventListener("load",checkSource);img.addEventListener("error",()=>{sourceState="fallback";schedule();});}
  for(const group of groups){
    const check=()=>{if(group.status==="loading"&&loaded(group.color)&&loaded(group.mask)){group.status="ready";schedule();}};
    const fail=()=>{if(group.status==="loading"){group.status="failed";schedule();}};
    group.check=check;
    for(const img of [group.color,group.mask]){img.addEventListener("load",check);img.addEventListener("error",fail);}
  }
  function loadGroup(i){
    const g=groups[i];if(!g||g.status!=="idle")return;
    g.status="loading";
    for(const img of [g.color,g.mask]){
      img.src=img.dataset.src;
      // Decoding ahead of the next scroll position keeps draws inexpensive.
      try{img.decode?.().catch(()=>{});}catch{/* load events also handle it. */}
    }
    g.check();
  }
  function releaseGroup(i){
    const g=groups[i];if(g.status==="idle"||g.status==="failed")return;
    g.status="idle";
    for(const img of [g.color,g.mask])img.removeAttribute("src");
  }
  function selectGroup(i){
    if(currentGroup===i)return;
    currentGroup=i;
    // Hold only the active atlas and its immediate neighbours. This bounds
    // the decoded image working set instead of keeping all 208 images live.
    for(let j=0;j<groups.length;j++)if(Math.abs(j-i)>1)releaseGroup(j);
    loadGroup(i);loadGroup(i+1);loadGroup(i-1);
  }
  function releaseAll(){if(currentGroup===-1)return;currentGroup=-1;for(let j=0;j<groups.length;j++)releaseGroup(j);}
  function drawView(index,alpha=1){
    const view=VIEWS[index];ctx.globalAlpha=alpha;ctx.drawImage(sources[view.sheet],...view.src,...view.dst);
  }
  function drawFallback(s){
    if(sourceState!=="ready")return false;
    ctx.globalCompositeOperation="source-over";ctx.clearRect(0,0,W,H);drawView(s.a,1-s.mix);
    if(s.mix>0){ctx.globalCompositeOperation="lighter";drawView(s.b,s.mix);}
    ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;stage="blend";return true;
  }
  function drawAtlas(s){
    const g=groups[s.group];ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;ctx.clearRect(0,0,W,H);
    ctx.drawImage(g.color,s.sx,s.sy,W,H,0,0,W,H);
    // Lossless alpha mask restores the original transparent edge of each
    // photographic frame; the JPEG's RGB is never left on the background.
    ctx.globalCompositeOperation="destination-in";ctx.drawImage(g.mask,s.sx,s.sy,W,H,0,0,W,H);
    ctx.globalCompositeOperation="source-over";stage="atlas";
  }
  function setProgress(progress,{home,visible,staticMotion}){
    const otherRoute=["#practice","#studio","#progress","#progressTitle"].includes(location.hash);
    active=!!ctx&&home&&visible&&!staticMotion&&!otherRoute;
    const s=sampleTurntable(progress);requested=s.step;
    if(!active){still();releaseAll();return;}
    loadSource();selectGroup(s.group);
    if(s.still){still();return;}
    const atlas=groups[s.group].status==="ready",key=s.step+":"+(atlas?"atlas":"blend");
    if(key===lastKey)return;
    try{
      if(atlas){
        try{drawAtlas(s);}catch{groups[s.group].status="failed";if(!drawFallback(s)){still();return;}}
      }else if(!drawFallback(s)){still();return;}
      lastKey=s.step+":"+stage;draws++;art.dataset.turntable="active";art.dataset.photoFrame=String(s.step);
    }catch{sourceState="fallback";still();}
  }
  return {setProgress,get state(){return !ctx?"fallback":groups.some(g=>g.status==="ready")||sourceState==="ready"?"ready":groups.some(g=>g.status==="loading")||sourceState==="loading"?"loading":"fallback";},
    get active(){return active;},get draws(){return draws;},get frame(){return requested;},get stage(){return stage;},get activeGroup(){return currentGroup;},get loadedGroups(){return groups.filter(g=>g.status==="loading"||g.status==="ready").length;}};
}
