// SignCoach preview: presentation-only motion and accessible interaction helpers.
// Recognition, scoring, practice selection and history calculations are elsewhere.

export function reducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

const motions = new WeakMap();
function enter(node, frames, duration = 230) {
  if (!node) return;
  motions.get(node)?.cancel();
  if (reducedMotion() || !node.animate) return;
  const animation = node.animate(frames, {duration, easing: "cubic-bezier(.2,.7,.2,1)", fill: "none"});
  motions.set(node, animation);
  animation.onfinish = () => { if (motions.get(node) === animation) motions.delete(node); };
}

// Animate only a new target. A camera frame or repeat of the same letter must
// never restart this animation, and fast taps safely cancel the previous one.
export function animateTarget(direction = 1) {
  const distance = 10 * (direction < 0 ? -1 : 1);
  for (const node of [document.querySelector("#targetGlyph"), document.querySelector(".targetText"),
    document.querySelector("#guideCanvas"), document.querySelector("#steps")]) {
    enter(node, [{opacity: .45, transform: `translateX(${distance}px)`}, {opacity: 1, transform: "translateX(0)"}], 235);
  }
}

export function animatePanel(node) {
  enter(node, [{opacity: .55, transform: "translateY(5px)"}, {opacity: 1, transform: "translateY(0)"}]);
}

// Do not feed animation values back into the grading or history. The final
// number is always the exact computed metric, and updates can interrupt motion.
const counters = new WeakMap();
const numericText = /^(-?\d+(?:\.\d+)?)(.*)$/;
export function animateMetric(node, value) {
  const next = String(value);
  if (node.dataset.metricValue === next) return;
  node.dataset.metricValue = next;
  const previous = node.textContent.trim();
  const pending = counters.get(node);
  if (pending) cancelAnimationFrame(pending.frame);
  counters.delete(node);
  const from = previous.match(numericText), to = next.match(numericText);
  if (reducedMotion() || !from || !to || from[2] !== to[2] || previous === next) {
    node.textContent = next;
    if (previous !== next && !reducedMotion()) enter(node, [{opacity: .55}, {opacity: 1}], 190);
    return;
  }
  const start = Number(from[1]), end = Number(to[1]);
  const decimals = to[1].includes(".") ? to[1].split(".")[1].length : 0;
  const startTime = performance.now(), duration = 380;
  const run = {frame: 0};
  counters.set(node, run);
  function frame(now) {
    if (counters.get(node) !== run) return;
    const t = Math.min(1, (now - startTime) / duration);
    const ease = 1 - Math.pow(1 - t, 3);
    node.textContent = t === 1 ? next : `${(start + (end - start) * ease).toFixed(decimals)}${to[2]}`;
    if (t < 1 && !reducedMotion()) run.frame = requestAnimationFrame(frame);
    else { node.textContent = next; counters.delete(node); }
  }
  run.frame = requestAnimationFrame(frame);
}

export function syncTabs(mode) {
  const nav = document.querySelector(".segmented");
  nav.dataset.mode = mode;
  document.querySelector("#practiceOptionsLabel").textContent = {letters:"Choose a letter", words:"Word options", phrases:"Choose a phrase"}[mode];
  for (const tab of nav.querySelectorAll(".tab")) {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }
}

// The panels use real disclosures, not visually hidden but focusable controls.
// Return focus to the toggle when a choice closes its own panel.
export function setStudioDisclosure(toggleId,panelId,open){
  const toggle=document.getElementById?document.getElementById(toggleId):document.querySelector("#"+toggleId);
  const panel=document.getElementById?document.getElementById(panelId):document.querySelector("#"+panelId);
  if(!toggle||!panel)return;
  if(open){
    for(const [t,q] of [["checksToggle","checkDetails"],["instructionsToggle","instructionsPanel"],["practiceOptionsToggle","practiceOptionsPanel"]]){
      if(t!==toggleId)setStudioDisclosure(t,q,false);
    }
  }
  if(!open&&panel.contains(document.activeElement))toggle.focus({preventScroll:true});
  toggle.setAttribute("aria-expanded",String(open));
  panel.dataset.open=String(open);
  panel.setAttribute("aria-hidden",String(!open));
  if(open)panel.removeAttribute("inert");else panel.setAttribute("inert","");
}
export function setPracticeOptions(open){setStudioDisclosure("practiceOptionsToggle","practiceOptionsPanel",open);}

export function setupPresentation() {
  const nav = document.querySelector(".segmented");
  nav.addEventListener("keydown", event => {
    const tabs = [...nav.querySelectorAll(".tab")];
    const at = tabs.indexOf(event.target);
    if (at < 0) return;
    let next;
    if (event.key === "ArrowRight") next = (at + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (at + tabs.length - 1) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  });
  for(const [toggleId,panelId] of [["checksToggle","checkDetails"],["instructionsToggle","instructionsPanel"],["practiceOptionsToggle","practiceOptionsPanel"]]){
    const toggle=document.querySelector("#"+toggleId);
    toggle.addEventListener("click",()=>setStudioDisclosure(toggleId,panelId,toggle.getAttribute("aria-expanded")!=="true"));
  }
  const modal = document.querySelector("#completeModal");
  modal.addEventListener("keydown", event => {
    if (event.key !== "Tab" || !modal.classList.contains("show")) return;
    const focusable = [...modal.querySelectorAll("button:not(:disabled), a[href], input:not(:disabled), [tabindex='0']")];
    const first = focusable[0], last = focusable.at(-1);
    if (!first) return;
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
}

let beforeModal = null;
const background = () => [...document.querySelectorAll(".topbar, .pageMain, .layout, .footer, .skipLink")];
export function openDialog() {
  const modal = document.querySelector("#completeModal");
  if (modal.classList.contains("show")) return;
  beforeModal = document.activeElement;
  modal.removeAttribute("inert");
  modal.setAttribute("aria-hidden", "false");
  modal.classList.add("show");
  document.querySelector("#againBtn").focus({preventScroll: true});
  for (const node of background()) node.setAttribute("inert", "");
}
export function closeDialog() {
  const modal = document.querySelector("#completeModal");
  if (!modal.classList.contains("show")) return;
  for (const node of background()) node.removeAttribute("inert");
  if (modal.contains(document.activeElement)) {
    const target = beforeModal?.isConnected && beforeModal !== document.body && !beforeModal.disabled
      ? beforeModal : document.querySelector(".tab.active");
    target?.focus({preventScroll: true});
  }
  beforeModal = null;
  modal.setAttribute("inert", "");
  modal.setAttribute("aria-hidden", "true");
  modal.classList.remove("show");
}
