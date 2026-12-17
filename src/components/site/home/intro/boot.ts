// The home page's intro, as the few lines that run before the page is painted (HomeIntro.tsx puts them in
// the page). They decide whether the intro plays, start it, send the logo to the header, end it, and let
// any click, key or scroll skip it. Nothing here waits for the page's scripts: the intro's pictures are
// CSS (HomeIntro.module.css), so the words of the page are in the document from the start and the intro
// leaves on time even if a script fails.
//
// It plays once per visit (INTRO_SEEN in sessionStorage), and never under reduced motion or with the
// footer's "Hold the painting still" on. Classes on <html>:
//   intro-on      the cover is up and its pictures move: the letters fall, the fox lands
//   intro-hold    the valley behind is not drawn yet: the letters take turns hopping (the loading motion,
//                 logoMotion.module.css) and the sky waits, for INTRO_HOLD_MAX at most
//   intro-out     the hand-off: the logo flies to the header as the sky fades over the valley's own opening
//   intro-landed  the flying logo is on the header's own (its flight has finished): the header's logo
//                 takes its place in the same frame, and the header's links arrive
//   intro-skip    the visitor skipped: the cover leaves at once and the page is simply there
//   claim-wait / claim-go  the headline waits, then arrives (painted.css)
// Events on document: "karman:intro" asks the valley for its opening; "karman:intro-done" when it is over.
// It makes no sound (founder, 2026-12-16).

/** sessionStorage: "1" once the intro has started this visit. */
export const INTRO_SEEN = "karman:intro-seen";
/** When the logo leaves for the header, if the valley is drawn: the fox has landed (1.42 s), flicked his
 *  ears and blinked (the draft's clock, build.py: hit 1.42, fly 2.37). */
export const INTRO_FLY_AT = 2370;
/** How long the flight takes (HomeIntro.module.css has the same curve). */
export const INTRO_FLY_MS = 780;
/** The headline starts to arrive this long after the flight leaves, as the sky has thinned. */
export const INTRO_CLAIM_MS = 720;
/** The cover is taken away this long after the flight leaves: the landing, then the header's links
 *  (0.6 s, INTRO_PAGE_STYLE). Everything is over by INTRO_FLY_AT + INTRO_OUT_MS, 3.77 s. */
export const INTRO_OUT_MS = 1400;
/** How long a skipped cover takes to leave (HomeIntro.module.css, intro-skip). */
export const INTRO_SKIP_MS = 260;
/** One round of the hopping letters (logoMotion.module.css) and the point in a round from which every
 *  letter is at rest until the next round. */
export const INTRO_HOP_MS = 1500;
export const INTRO_HOP_REST = 1380;
/** A held logo may leave while its last letters are still in the air, if they land before it does. */
const HOP_FLY_FROM = INTRO_HOP_REST - INTRO_FLY_MS;
/** The longest the letters hop for a valley that is not drawn: then the intro goes on, at a moment when
 *  every letter is at rest, whether the valley is drawn or not. */
export const INTRO_HOLD_MAX = 1440;

/** Whatever happens (a script error in one of its steps), the cover is gone by then: the longest the
 *  intro can run (INTRO_FLY_AT + INTRO_HOLD_MAX + INTRO_OUT_MS), and a little more. */
export const INTRO_FAILSAFE_MS = 6000;

/** Rules for the page around the intro, which a CSS module cannot write: the header waits under the cover
 *  for its logo to land; the logo's colours are registered so the flying logo's can ease from the night's
 *  to the page's (HomeIntro.module.css). */
export const INTRO_PAGE_STYLE =
  `@property --kl-ink{syntax:"<color>";inherits:true;initial-value:#E88E1A}` +
  `@property --kl-shade{syntax:"<color>";inherits:true;initial-value:#A9570A}` +
  `html.intro-on .ks .hd>:is(.mark,nav){opacity:0}` +
  `html.intro-on.intro-landed .ks .hd>.mark{opacity:1}` +
  `html.intro-on.intro-landed .ks .hd>nav{opacity:1;transition:opacity .6s cubic-bezier(.23,1,.32,1)}`;

export const INTRO_BOOT = `(function(){var d=document.documentElement,C=["intro-on","intro-out","intro-skip","intro-hold","intro-landed"],V=["--ki-top","--ki-far"];var clean=function(){C.forEach(function(c){d.classList.remove(c)});d.classList.remove("claim-wait");V.forEach(function(v){d.style.removeProperty(v)})};try{var K="${INTRO_SEEN}";if(sessionStorage.getItem(K)==="1")return;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(localStorage.getItem("karman-motion")==="off")return;try{sessionStorage.setItem(K,"1")}catch(e){}var W=innerWidth,H=innerHeight,big=Math.min(W*.78,620),bh=big*199/656,top=H*(W<=600?.4:.37)-bh/2;d.style.setProperty("--ki-top",top+"px");d.style.setProperty("--ki-far",(-(top+bh+60)/(big/656)).toFixed(1)+"px");d.classList.add("intro-on","claim-wait");setTimeout(clean,${INTRO_FAILSAFE_MS});var s=0,T=[],hs=0,E=["click","keydown","wheel","touchmove"];var at=function(f,ms){T.push(setTimeout(f,ms))};var stop=function(){T.forEach(clearTimeout);T=[];document.removeEventListener("karman:valley-ready",onv);E.forEach(function(n){removeEventListener(n,any,true)})};var end=function(){clean();document.dispatchEvent(new Event("karman:intro-done"))};var fin=function(){if(s===2)return;s=2;stop();d.classList.remove("intro-hold","claim-wait");d.classList.add("intro-skip");at(end,${INTRO_SKIP_MS})};var land=function(){if(s===1)d.classList.add("intro-landed")};var fly=function(){if(s!==0)return;s=1;stop();E.forEach(function(n){addEventListener(n,any,{capture:true,passive:true})});var f=document.getElementById("ki-fly");try{var g=f&&f.querySelector("svg"),h=document.querySelector("#ks .hd .mark .k-logo"),a=g&&g.getBoundingClientRect(),b=h&&h.getBoundingClientRect();if(a&&b&&a.width>0&&b.width>0&&b.bottom>0&&b.top<innerHeight&&f.animate){var x=b.left-a.left,y=b.top-a.top,k=b.width/a.width;f.animate([{transform:"none"},{transform:"translate("+x+"px,"+y+"px) scale("+k+")"}],{duration:${INTRO_FLY_MS},easing:"cubic-bezier(.77,0,.175,1)",fill:"forwards"}).onfinish=land}else if(f)f.dataset.fade="1"}catch(e){if(f)f.dataset.fade="1"}d.classList.add("intro-out");var ks=document.getElementById("ks");if(ks){ks.dataset.intro="1";document.dispatchEvent(new Event("karman:intro"))}at(function(){d.classList.replace("claim-wait","claim-go")},${INTRO_CLAIM_MS});at(land,${INTRO_FLY_MS + 120});at(end,${INTRO_OUT_MS})};var go=function(){if(s!==0||!hs)return;var p=(Date.now()-hs)%${INTRO_HOP_MS};if(p>=${INTRO_HOP_REST}){d.classList.remove("intro-hold");return fly()}var w=Math.max(0,${HOP_FLY_FROM}-p);T.push(setTimeout(function(){fly();at(function(){d.classList.remove("intro-hold")},${INTRO_HOP_REST}-p-w)},w))};var onv=function(){go()};var hold=function(){var k=document.getElementById("ks");if(!k||k.dataset.valley==="ready")return fly();hs=Date.now();d.classList.add("intro-hold");document.addEventListener("karman:valley-ready",onv);at(go,${INTRO_HOLD_MAX})};var any=function(e){if(e.type==="keydown"&&/^(Tab|Shift|Control|Alt|Meta|CapsLock)$/.test(e.key))return;fin()};E.forEach(function(n){addEventListener(n,any,{capture:true,passive:true})});at(hold,${INTRO_FLY_AT})}catch(e){clean()}})()`;
