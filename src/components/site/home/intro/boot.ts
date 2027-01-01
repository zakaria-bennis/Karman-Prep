// The home page's intro, as the few lines that run before the page is painted (HomeIntro.tsx puts them in
// the page). They decide whether the intro plays, start it, send the logo to the header, end it, and let
// any click, key or scroll skip it. Nothing here waits for the page's scripts: the intro's pictures are
// CSS (HomeIntro.module.css), so the words of the page are in the document from the start and the intro
// leaves on time even if a script fails.
//
// It plays once per visit (INTRO_SEEN in sessionStorage), and never under reduced motion or with the
// footer's "Hold the painting still" on. Classes on <html>:
//   intro-on      the cover is up, the letters wait above the screen
//   intro-go      the letters fall over the valley, the fox lands: once the browser has settled, so
//                 nothing it does to put the page up can hold them mid-fall (founder, 2026-12-28)
//   intro-out     the hand-off: the logo flies to the header and the headline begins to rise
//   intro-landed  the flying logo is on the header's own (its flight has finished): the header's logo
//                 takes its place in the same frame, and the header's links arrive
//   intro-skip    the visitor skipped: the cover leaves at once and the page is simply there
//   claim-wait / claim-go  the headline waits, then arrives (painted.css)
// Event on document: "karman:intro-done" when it is over.
// It makes no sound (founder, 2026-12-16).

/** sessionStorage: "1" once the intro has started this visit. */
export const INTRO_SEEN = "karman:intro-seen";
/** The letters start to fall once the browser has drawn this many frames in a row on time (its scripts are
 *  in and run), */
export const INTRO_CALM_FRAMES = 6;
/** and by then however busy it still is. */
export const INTRO_HOLD_MS = 480;
/** When, after the letters start, the logo leaves for the header: the fox has landed (0.62 s) and flicked his ears. */
export const INTRO_FLY_AT = 1150;
/** How long the flight takes. */
export const INTRO_FLY_MS = 740;
/** The headline starts to rise this long after the flight leaves, while the logo is still on its way. */
export const INTRO_CLAIM_MS = 480;
/** Everything is over this long after the flight leaves: the landing, then the header's links (0.6 s,
 *  INTRO_PAGE_STYLE). */
export const INTRO_OUT_MS = 1360;
/** How long a skipped cover takes to leave (HomeIntro.module.css, intro-skip). */
export const INTRO_SKIP_MS = 260;
/** Whatever happens (a script error in one of its steps), the cover is gone by then: the intro's
 *  whole length (INTRO_HOLD_MS + INTRO_FLY_AT + INTRO_OUT_MS), and a little more. */
export const INTRO_FAILSAFE_MS = 3500;

/** Rules for the page around the intro, which a CSS module cannot write: the header waits under the cover
 *  for its logo to land. */
export const INTRO_PAGE_STYLE =
  `html.intro-on .ks .hd>:is(.mark,nav){opacity:0}` +
  `html.intro-on.intro-landed .ks .hd>.mark{opacity:1}` +
  `html.intro-on.intro-landed .ks .hd>nav{opacity:1;transition:opacity .6s cubic-bezier(.23,1,.32,1)}`;

export const INTRO_BOOT = `(function(){var d=document.documentElement,C=["intro-on","intro-go","intro-out","intro-skip","intro-landed"],V=["--ki-top","--ki-far"];var clean=function(){C.forEach(function(c){d.classList.remove(c)});d.classList.remove("claim-wait");V.forEach(function(v){d.style.removeProperty(v)})};try{var K="${INTRO_SEEN}";if(sessionStorage.getItem(K)==="1")return;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(/^(still|off)$/.test(localStorage.getItem("karman-motion")))return;try{sessionStorage.setItem(K,"1")}catch(e){}var W=innerWidth,H=innerHeight,big=Math.min(W*.78,620),bh=big*199/656,top=H*(W<=600?.4:.37)-bh/2;d.style.setProperty("--ki-top",top+"px");d.style.setProperty("--ki-far",(-(top+bh+60)).toFixed(1)+"px");d.classList.add("intro-on","claim-wait");setTimeout(clean,${INTRO_FAILSAFE_MS});var s=0,T=[],E=["click","keydown","wheel","touchmove"];var at=function(f,ms){T.push(setTimeout(f,ms))};var stop=function(){T.forEach(clearTimeout);T=[];E.forEach(function(n){removeEventListener(n,any,true)})};var end=function(){clean();document.dispatchEvent(new Event("karman:intro-done"))};var fin=function(){if(s===2)return;s=2;stop();d.classList.remove("claim-wait");d.classList.add("intro-skip");at(end,${INTRO_SKIP_MS})};var land=function(){if(s===1)d.classList.add("intro-landed")};var fly=function(){if(s!==0)return;s=1;stop();E.forEach(function(n){addEventListener(n,any,{capture:true,passive:true})});var f=document.getElementById("ki-fly");try{var h=document.querySelector("#ks .hd .mark .k-logo"),a=f&&f.getBoundingClientRect(),b=h&&h.getBoundingClientRect();if(a&&b&&a.width>0&&b.width>0&&b.bottom>0&&b.top<innerHeight&&f.animate){var x=b.left-a.left,y=b.top-a.top,k=b.width/a.width;f.animate([{transform:"none"},{transform:"translate("+x+"px,"+y+"px) scale("+k+")"}],{duration:${INTRO_FLY_MS},easing:"cubic-bezier(.77,0,.175,1)",fill:"forwards"}).onfinish=land}else if(f)f.dataset.fade="1"}catch(e){if(f)f.dataset.fade="1"}d.classList.add("intro-out");at(function(){d.classList.replace("claim-wait","claim-go")},${INTRO_CLAIM_MS});at(land,${INTRO_FLY_MS + 120});at(end,${INTRO_OUT_MS})};var any=function(e){if(e.type==="keydown"&&/^(Tab|Shift|Control|Alt|Meta|CapsLock)$/.test(e.key))return;fin()};E.forEach(function(n){addEventListener(n,any,{capture:true,passive:true})});var go=function(){if(s!==0||d.classList.contains("intro-go"))return;d.classList.add("intro-go");at(fly,${INTRO_FLY_AT})};at(go,${INTRO_HOLD_MS});var n=0,was=0,calm=function(t){if(s!==0||d.classList.contains("intro-go"))return;n=was&&t-was<26?n+1:0;was=t;if(n>=${INTRO_CALM_FRAMES})go();else requestAnimationFrame(calm)};requestAnimationFrame(calm)}catch(e){clean()}})()`;
