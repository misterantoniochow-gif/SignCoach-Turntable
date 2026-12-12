// Scroll-driven presentation only. No continuous render loop, and no hidden
// navigation can be clicked or focused during the opening scene.
import {reducedMotion} from "./presentation.js";
import {setupPhotoDepth} from "./depth.js";
import {setupTurntable} from "./turntable.js";
const $=s=>document.querySelector(s);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};

export function setupCinematic() {
  const scroll=$("#introScroll"), scene=$("#introScene"), visual=$("#heroVisual"), copy=$("#introCopy"), cue=$("#introCue"), header=$(".topbar");
  const depth=setupPhotoDepth(visual,$("#depthField"));
  let raf=0, route="home", progress=0, pointerX=0,pointerY=0;
  let turntable;
  const prop=(name,value)=>scene.style.setProperty?.(name,String(value));
  function inert(node,on){if(on)node.setAttribute("inert","");else node.removeAttribute("inert");}
  function refresh() {
    raf=0;
    route=document.body.dataset.view||"home";
    if(document.documentElement)document.documentElement.dataset.view=route;
    const modalOpen=$("#completeModal").classList.contains("show");
    if(route!=="home") {
      pointerX=pointerY=0;
      depth.setScene({home:false});
      turntable?.setProgress(0,{home:false});
      document.documentElement.dataset.chapterSnap="off";
      document.body.dataset.intro="revealed";
      if(!modalOpen)inert(header,false);
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content","#000000");
      return;
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content","#f8f8f6");
    const vh=window.innerHeight||800;
    const staticIntro=reducedMotion()||vh<510;
    document.body.dataset.introStatic=String(staticIntro);
    document.documentElement.dataset.chapterSnap=staticIntro?"off":"on";
    const r=scroll.getBoundingClientRect?.()||{top:0,height:vh*5.8};
    const height=scene.clientHeight||vh;
    const range=Math.max(1,(scroll.offsetHeight||r.height||vh*5.8)-height);
    progress=staticIntro?1:clamp(-r.top/range);
    // Longer still holds and native snap anchors separate the photo-only
    // turn, wordmark, and full welcome. All scroll-linked motion is reversible.
    const rotation=smooth(.07,.31,progress);
    const first=smooth(.36,.47,progress), final=smooth(.67,.84,progress);
    const brand=smooth(.38,.47,progress)*(1-smooth(.67,.76,progress));
    const title=smooth(.75,.87,progress), action=smooth(.83,.92,progress);
    const act=staticIntro||progress>=.92?"welcome":progress<.36?"hand":progress>=.47&&progress<=.67?"brand":"transition";
    scene.dataset.act=act;
    const initialHeight=visual.offsetHeight||visual.clientHeight||Math.min(470,vh*.55);
    const midHeight=Math.min(initialHeight*.79,vh*.39,355), endHeight=Math.min(initialHeight*.63,vh*.245,245);
    const midScale=midHeight/Math.max(1,initialHeight), endScale=endHeight/Math.max(1,initialHeight);
    const scale=1+(midScale-1)*first+(endScale-midScale)*final;
    prop("--scene-scale",scale.toFixed(4));prop("--scene-y",`${(-vh*(.12*first+.105*final)).toFixed(2)}px`);
    prop("--brand-alpha",staticIntro?0:brand.toFixed(4));prop("--brand-y",`${(16*(1-smooth(.38,.47,progress))).toFixed(2)}px`);
    prop("--copy-alpha",title>0?1:0);prop("--title-alpha",title.toFixed(4));prop("--action-alpha",action.toFixed(4));
    prop("--copy-y",`${(18*(1-title)).toFixed(2)}px`);prop("--cue-alpha",(1-smooth(.69,.86,progress)).toFixed(4));prop("--halo-alpha",(smooth(.76,.92,progress)*.19).toFixed(4));
    const cueLabel=progress<.31?"scroll to explore":"keep scrolling";
    if($("#introCueLabel").textContent!==cueLabel)$("#introCueLabel").textContent=cueLabel;
    const rScene=scene.getBoundingClientRect?.();
    const scrollY=Math.max(0,-r.top);
    const visible=!rScene||rScene.bottom>0&&rScene.top<vh;
    turntable?.setProgress(staticIntro?0:rotation,{home:true,visible,staticMotion:staticIntro});
    depth.setScene({home:true,visible,
      intro:progress,first,final,travel:scrollY/Math.max(1,vh),x:pointerX,y:pointerY,staticMotion:staticIntro});
    const ready=progress>=.92||staticIntro;
    document.body.dataset.intro=ready?"revealed":"opening";
    if(!modalOpen)inert(header,!ready);
    // The text is readable as it appears; its controls only become keyboard
    // targets once they're visibly present. The skip link remains available.
    inert(copy,progress<.92&&!staticIntro);
    inert(cue,progress>=.86||staticIntro);
    cue.setAttribute("aria-hidden",String(progress>=.86||staticIntro));
  }
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(refresh);};
  turntable=setupTurntable(schedule);
  window.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("pointermove",e=>{
    if(route!=="home"||reducedMotion()||e.pointerType!=="mouse")return;
    pointerX=clamp(e.clientX/Math.max(1,window.innerWidth||1024)*2-1,-1,1);
    pointerY=clamp(e.clientY/Math.max(1,window.innerHeight||800)*2-1,-1,1);
    schedule();
  },{passive:true});
  const resetPointer=()=>{if(pointerX||pointerY){pointerX=pointerY=0;schedule();}};
  window.addEventListener("pointerout",e=>{if(!e.relatedTarget)resetPointer();},{passive:true});
  window.addEventListener("blur",resetPointer);
  window.addEventListener("resize",schedule,{passive:true});
  window.addEventListener("load",schedule);
  window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change",schedule);
  cue.addEventListener("click",e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    if(reducedMotion())return;
    const r=scroll.getBoundingClientRect?.();
    if(!r)return;
    const currentY=window.scrollY||document.documentElement?.scrollTop||0;
    const total=scroll.offsetHeight||r.height;
    const height=scene.clientHeight||window.innerHeight||800;
    const next=progress<.31?.33:progress<.47?.57:.95;
    window.scrollTo?.({top:Math.max(0,currentY+r.top+(total-height)*next),behavior:"smooth"});
  });
  refresh();
  return {refresh,schedule,get progress(){return progress;},get depth(){return depth;},get turntable(){return turntable;}};
}

// Request browser fullscreen synchronously on a deliberate Practice click.
// Deep links, history navigation, blocked requests and unsupported devices stay
// in the edge-to-edge studio; never force fullscreen back after Escape.
export function setupFullscreen() {
  const btn=$("#fullscreenBtn"), label=$("#fullscreenLabel"), icon=$("#fullscreenIcon"), root=document.documentElement;
  const request=root?.requestFullscreen||root?.webkitRequestFullscreen;
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  const allowed=root?.requestFullscreen?document.fullscreenEnabled!==false:document.webkitFullscreenEnabled!==false;
  const supported=typeof request==="function"&&typeof exit==="function"&&allowed;
  const active=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
  let owned=false,pending=false,leaving=false,settleTimer=0;
  btn.hidden=!supported;
  function settle() {pending=false;clearTimeout(settleTimer);settleTimer=0;}
  function sync() {
    const element=active();
    if(element===root&&pending){owned=true;settle();}
    if(!element&&!pending)owned=false;
    const isFull=!!element;
    const name=isFull?"Exit full screen":"Full screen";
    btn.setAttribute("aria-pressed",String(isFull));btn.setAttribute("aria-label",name);btn.setAttribute("title",name);
    icon.setAttribute("href",isFull?"#i-minimize":"#i-expand");label.textContent=name;
    btn.disabled=pending||leaving;
    document.body.dataset.fullscreen=String(isFull);
    if(owned&&element===root&&document.body.dataset.view!=="practice")void leave();
  }
  async function enter() {
    if(!supported||pending||leaving||active()||document.body.dataset.view!=="practice")return false;
    pending=true;btn.disabled=true;
    try {
      // Do not await anything before this call: browsers require user activation.
      const result=request.call(root);
      if(result&&typeof result.then==="function") {
        await result;
        if(active()===root)owned=true;
        settle();
      }else if(active()===root){owned=true;settle();}
      else if(pending){settleTimer=setTimeout(()=>{settle();sync();},1800);}
    }catch{settle();owned=false;}
    finally{sync();}
    return active()===root;
  }
  async function exitCurrent() {
    if(!supported||!active()||leaving)return;
    owned=false;leaving=true;sync();
    try{await exit.call(document);}catch{/* The browser may already be exiting. */}
    finally{leaving=false;sync();}
  }
  async function leave(){if(owned&&active()===root)await exitCurrent();}
  if(supported){
    document.addEventListener("fullscreenchange",sync);
    document.addEventListener("webkitfullscreenchange",sync);
    const onError=()=>{settle();sync();};
    document.addEventListener("fullscreenerror",onError);
    document.addEventListener("webkitfullscreenerror",onError);
    btn.addEventListener("click",()=>{
      if(pending||leaving||document.body.dataset.view!=="practice")return;
      if(active())void exitCurrent();else void enter();
    });
  }
  sync();
  return {enter,leave};
}
