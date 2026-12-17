// The home page's intro, as the few lines that run before the page is painted (HomeIntro.tsx puts them in
// the page). They decide whether the intro plays, start it, end it, and let any click, key or scroll skip it.
// Nothing here waits for the page's scripts: the intro's pictures are CSS (HomeIntro.module.css), so the
// words of the page are in the document from the start and the intro leaves on time even if a script fails.
//
// It plays once per visit (INTRO_SEEN in sessionStorage), and never under reduced motion or with the
// footer's "Hold the painting still" on. Classes on <html>:
//   intro-on    the cover is up
//   intro-play  its pictures are moving (set when the typefaces are in, or after INTRO_FONT_WAIT)
//   intro-out   the hand-off: the cover fades while the valley's own opening plays (HomeValley.tsx)
//   intro-skip  the visitor skipped: the cover leaves at once and the page is simply there
//   claim-wait / claim-go  the headline waits, then arrives (painted.css)
// Events on document: "karman:intro" asks the valley for its opening; "karman:intro-replay" starts the
// pictures again (IntroSound.tsx, so the music and the picture begin together); "karman:intro-done".

/** sessionStorage: "1" once the intro has started this visit. */
export const INTRO_SEEN = "karman:intro-seen";
/** How long the pictures run before the hand-off: the moment the screen is all mist. Their clock (--T,
 *  3.8 s, in HomeIntro.module.css) runs on under the fade, so there is no wait on an empty screen. */
export const INTRO_MS = 3200;
/** How long the cover takes to fade at the hand-off (HomeIntro.module.css, intro-out). */
export const INTRO_OUT_MS = 1100;
/** How long a skipped cover takes to leave (HomeIntro.module.css, intro-skip). */
export const INTRO_SKIP_MS = 260;
/** The longest the pictures wait for the name's typeface. They ask for that face itself
 *  (--font-young-serif on the page's .ks), not document.fonts.ready, which is already settled when this
 *  runs, before any word asks for a face; and only its first family, because the variable also names a
 *  local() fallback that fails on devices without it and would end the whole load (as #614 found). */
export const INTRO_FONT_WAIT = 800;
/** The headline starts to arrive this long into the hand-off, once the cover has thinned. */
export const INTRO_CLAIM_MS = 450;

export const INTRO_BOOT = `(function(){var d=document.documentElement,C=["intro-on","intro-play","intro-out","intro-skip"];try{var K="${INTRO_SEEN}";if(!d.hasAttribute("data-intro-force")&&sessionStorage.getItem(K)==="1")return;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(localStorage.getItem("karman-motion")==="off")return;try{sessionStorage.setItem(K,"1")}catch(e){}if(!d.getAttribute("data-intro-pick"))d.setAttribute("data-intro-pick","a");d.classList.add("intro-on","claim-wait");var s=0,t=0,w=0,E=["click","keydown","wheel","touchmove"];var end=function(){C.forEach(function(c){d.classList.remove(c)});d.classList.remove("claim-wait");document.dispatchEvent(new Event("karman:intro-done"))};var fin=function(skip){if(s===2)return;s=2;clearTimeout(t);clearTimeout(w);E.forEach(function(n){removeEventListener(n,any,true)});document.removeEventListener("karman:intro-replay",play);if(skip){d.classList.remove("claim-wait");d.classList.add("intro-skip");setTimeout(end,${INTRO_SKIP_MS})}else{d.classList.add("intro-out");var k=document.getElementById("ks");if(k){k.dataset.intro="1";document.dispatchEvent(new Event("karman:intro"))}setTimeout(function(){d.classList.replace("claim-wait","claim-go")},${INTRO_CLAIM_MS});setTimeout(end,${INTRO_OUT_MS})}};var play=function(){if(s===2)return;s=1;clearTimeout(t);clearTimeout(w);d.classList.remove("intro-play");void d.offsetWidth;d.classList.add("intro-play");t=setTimeout(function(){fin(false)},${INTRO_MS})};var any=function(e){if(e.type==="keydown"&&/^(Tab|Shift|Control|Alt|Meta|CapsLock)$/.test(e.key))return;var g=e.target;if(g&&g.closest&&g.closest("[data-intro-keep]"))return;fin(true)};E.forEach(function(n){addEventListener(n,any,{capture:true,passive:true})});document.addEventListener("karman:intro-replay",play);w=setTimeout(play,${INTRO_FONT_WAIT});var ready=function(){if(s===0){clearTimeout(w);w=setTimeout(play,120)}};if(document.fonts){var sc=document.currentScript,ks=sc&&sc.closest(".ks"),face=ks?getComputedStyle(ks).getPropertyValue("--font-young-serif").split(",")[0].trim():"";(face?document.fonts.load("1em "+face):document.fonts.ready).then(ready,ready)}}catch(e){C.forEach(function(c){d.classList.remove(c)});d.classList.remove("claim-wait")}})()`;
