// Original animated landing and three distinct client-side views. The URL
// hash keeps Back/Forward and direct links working even in the offline file.
import {LETTERS} from "./signs.js";
import {drawReference} from "./reference.js";
import {reducedMotion} from "./presentation.js";

const PAGES = {
  home: {id:"homeView", heading:"welcomeTitle", title:"SignCoach — Learn with your hands."},
  practice: {id:"practiceView", heading:"studioTitle", title:"SignCoach — Practice studio"},
  progress: {id:"progressView", heading:"journeyTitle", title:"SignCoach — Your progress"},
};
const $ = s => document.querySelector(s);
const fromHash = () => {
  const value=(location.hash||"").slice(1);
  if(value==="studio")return "practice";
  if(value==="progressTitle")return "progress";
  return Object.prototype.hasOwnProperty.call(PAGES,value)?value:"home";
};

export function setupExperience({onViewChange=()=>{},onTryLetter=()=>{},onEnterPractice=()=>{}}={}) {
  const views=Object.fromEntries(Object.entries(PAGES).map(([key,p])=>[key,document.getElementById?document.getElementById(p.id):$("#"+p.id)]));
  const nav=[...document.querySelectorAll(".siteNav a, .wordmark")];
  let current=null, routeAnimation=null, demoLetter="B", turn=0, turnGoal=0, turnFrame=0;
  const demoButtons=[...document.querySelectorAll(".demoLetter")];
  const demoCanvas=$("#landingGuideCanvas");
  const animated=new WeakMap();

  function animate(node, direction=1) {
    animated.get(node)?.cancel();
    if(reducedMotion()||!node.animate)return;
    const run=node.animate([{opacity:.42,transform:`translateX(${direction*11}px)`},{opacity:1,transform:"translateX(0)"}],{duration:240,easing:"cubic-bezier(.2,.75,.2,1)",fill:"none"});
    animated.set(node,run);
    run.onfinish=()=>{if(animated.get(node)===run)animated.delete(node);};
  }
  function drawDemo() {
    if(current!=="home")return;
    drawReference(demoCanvas,{pose:demoLetter,leftHanded:false,highlight:null,motion:LETTERS[demoLetter].motion||null,sign:null,turn});
  }
  function renderDemo(letter, motion=true) {
    if(!["A","B","C","L"].includes(letter))return;
    const prior=demoLetter;
    demoLetter=letter;
    $(".demoLetters").dataset.letter=letter;
    $("#demoGlyph").textContent=letter;
    $("#demoTitle").textContent=`Letter ${letter}`;
    $("#tryDemoLabel").textContent=`Practice letter ${letter}`;
    demoCanvas.setAttribute("aria-label",`Handshape reference for letter ${letter}, ${turnGoal?"side":"front"} view`);
    $("#demoSteps").replaceChildren(...LETTERS[letter].steps.map(s=>{const li=document.createElement("li");li.textContent=s;return li;}));
    for(const b of demoButtons)b.setAttribute("aria-pressed",String(b.dataset.demoLetter===letter));
    drawDemo();
    if(motion && prior!==letter) {
      const direction=letter>prior?1:-1;
      for(const node of [demoCanvas,$(".demoLessonText"),$("#demoSteps"),$("#demoGlyph")])animate(node,direction);
    }
  }
  for(const button of demoButtons)button.addEventListener("click",()=>renderDemo(button.dataset.demoLetter));
  $("#landingTurnBtn").addEventListener("click",()=>{
    if(turnFrame)cancelAnimationFrame(turnFrame);
    const goal=turnGoal?0:60,start=turn,begin=performance.now();turnGoal=goal;
    $("#landingTurnBtn").setAttribute("aria-pressed",String(!!goal));
    $("#landingTurnLabel").textContent=goal?"Front view":"Side view";
    $("#landingViewLabel").textContent=goal?"Side view":"Front view";
    demoCanvas.setAttribute("aria-label",`Handshape reference for letter ${demoLetter}, ${goal?"side":"front"} view`);
    if(reducedMotion()){turn=goal;drawDemo();turnFrame=0;return;}
    const frame=now=>{const t=Math.min(1,(now-begin)/350);turn=start+(goal-start)*(1-Math.cos(t*Math.PI))/2;drawDemo();turnFrame=t<1?requestAnimationFrame(frame):0;};
    turnFrame=requestAnimationFrame(frame);
  });
  $("#tryDemoBtn").addEventListener("click",()=>{onTryLetter(demoLetter);navigate("practice",{userInitiated:true});});
  const scrollTop=()=>window.scrollTo?.({top:0,behavior:"instant"});

  function showRoute(route,{focus=false,scroll=true,userInitiated=false}={}) {
    if(!PAGES[route])route="home";
    if(route===current)return;
    const previous=current;
    current=route;
    if(previous==="home" && turnFrame){cancelAnimationFrame(turnFrame);turnFrame=0;turn=turnGoal;}
    for(const [key,view] of Object.entries(views))view.hidden=key!==route;
    document.body.dataset.view=route;
    for(const link of nav){if(link.dataset.route===route)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");}
    const page=PAGES[route];
    document.title=page.title;
    if(scroll&&previous!==null)scrollTop();
    routeAnimation?.cancel();
    if(previous!==null && !reducedMotion() && views[route].animate) {
      routeAnimation=views[route].animate([{opacity:.05,transform:"translateY(9px)"},{opacity:1,transform:"translateY(0)"}],{duration:290,easing:"cubic-bezier(.2,.78,.2,1)",fill:"none"});
    }
    // This call stays inside the original click task, before tracker setup.
    if(route==="practice"&&userInitiated)onEnterPractice();
    onViewChange(route,previous);
    if(focus && !$("#completeModal").classList.contains("show"))$("#"+page.heading).focus?.({preventScroll:true});
    if(route==="home"){renderDemo(demoLetter,false);requestAnimationFrame(drawDemo);}
  }
  function navigate(route,{userInitiated=false}={}) {
    if(!PAGES[route])return;
    if(location.hash!=="#"+route)location.hash="#"+route;
    if(route===current) {scrollTop();return;}
    showRoute(route,{focus:true,userInitiated});
  }
  for(const link of document.querySelectorAll("a[data-route]"))link.addEventListener("click",e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||(e.button!==undefined&&e.button!==0))return;
    e.preventDefault();navigate(link.dataset.route,{userInitiated:true});
  });
  window.addEventListener("hashchange",()=>{
    const route=fromHash(),hash=(location.hash||"").slice(1);
    const anchor=route==="home"&&["howItWorks","interactiveDemo"].includes(hash)?hash:null;
    const changed=route!==current;
    showRoute(route,{focus:changed&&!anchor,scroll:!anchor});
    if(anchor&&changed)requestAnimationFrame(()=>$("#"+anchor)?.scrollIntoView?.({block:"start",behavior:reducedMotion()?"auto":"smooth"}));
  });
  window.addEventListener("resize",drawDemo);
  document.fonts?.ready.then(drawDemo);

  // Reveal each landing section the first time it actually enters view.
  // All content remains readable if observers/animation are unavailable.
  if(window.IntersectionObserver && !reducedMotion()) {
    const observer=new window.IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        observer.unobserve(entry.target);
        if(reducedMotion()||!entry.target.animate)continue;
        entry.target.animate([{opacity:.18,transform:"translateY(25px)"},{opacity:1,transform:"translateY(0)"}],{duration:600,easing:"cubic-bezier(.2,.75,.2,1)",fill:"none"});
        for(const [i,item] of [...entry.target.querySelectorAll(".howItem")].entries())item.animate?.([{opacity:.35,transform:"translateY(12px)"},{opacity:1,transform:"translateY(0)"}],{duration:460,delay:i*95,easing:"cubic-bezier(.2,.75,.2,1)",fill:"both"});
      }
    },{threshold:.10});
    for(const node of document.querySelectorAll(".revealBlock"))observer.observe(node);
  }
  renderDemo(demoLetter,false);
  showRoute(fromHash(),{focus:false,scroll:false});
  return {navigate,get current(){return current;}};
}
