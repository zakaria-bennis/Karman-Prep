// The home page's intro, as the few lines that run before the page is painted (HomeIntro.tsx puts them in
// the page). They decide whether the intro plays, start it, end it, and let any click, key or scroll skip it.
// Nothing here waits for the page's scripts: the intro's pictures are CSS (HomeIntro.module.css), so the
// words of the page are in the document from the start and the intro leaves on time even if a script fails.
//
// It plays once per visit (INTRO_SEEN in sessionStorage), and never under reduced motion or with the
// footer's "Hold the painting still" on. Classes on <html>:
//   intro-on    the cover is up
//   intro-play  its pictures are moving (set when the typefaces are in, or after INTRO_FONT_WAIT)
//   intro-hold  the pictures wait on the sunrise, because the valley is not drawn yet (INTRO_HOLD_AT)
//   intro-out   the hand-off: the cover fades while the valley's own opening plays (SiteValley.tsx)
//   intro-skip  the visitor skipped: the cover leaves at once and the page is simply there
//   claim-wait / claim-go  the headline waits, then arrives (painted.css)
// Events on document: "karman:intro" asks the valley for its opening; "karman:intro-done" when it is over.
// It makes no sound (founder, 2026-12-16).

/** sessionStorage: "1" once the intro has started this visit. */
export const INTRO_SEEN = "karman:intro-seen";
/** How long the pictures run before the hand-off: while the cloud is still rising, so the valley comes
 *  through it. (Handing off once the screen was all mist left 0.6 s of plain cream, filmed 2026-12-16.)
 *  Their clock (--T, 3.8 s, in HomeIntro.module.css) runs on under the fade. */
export const INTRO_MS = 2700;
/** How long the cover takes to fade at the hand-off (HomeIntro.module.css, intro-out). */
export const INTRO_OUT_MS = 1100;
/** How long a skipped cover takes to leave (HomeIntro.module.css, intro-skip). */
export const INTRO_SKIP_MS = 260;
/** The longest the pictures wait for the name's typeface. They ask for that face itself
 *  (--font-young-serif on the page's .ks), not document.fonts.ready, which is already settled when this
 *  runs, before any word asks for a face; and only its first family, because the variable also names a
 *  local() fallback that fails on devices without it and would end the whole load (as #614 found). */
export const INTRO_FONT_WAIT = 800;
/** When the sunrise is up and the name is in: if the valley behind is not drawn yet (SiteValley.tsx says
 *  so with "karman:valley-ready" and data-valley on #ks), the pictures hold here rather than end on an
 *  empty screen of mist while a slow device draws it. */
export const INTRO_HOLD_AT = 1900;
/** The longest they hold: then the intro goes on whether the valley is drawn or not. */
export const INTRO_HOLD_MAX = 1500;
/** The headline starts to arrive this long into the hand-off, once the cover has thinned. */
export const INTRO_CLAIM_MS = 450;

export const INTRO_BOOT = `(function(){var d=document.documentElement,C=["intro-on","intro-play","intro-out","intro-skip","intro-hold"];try{var K="${INTRO_SEEN}";if(sessionStorage.getItem(K)==="1")return;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(localStorage.getItem("karman-motion")==="off")return;try{sessionStorage.setItem(K,"1")}catch(e){}d.classList.add("intro-on","claim-wait");var s=0,t=0,w=0,h=0,held=0,E=["click","keydown","wheel","touchmove"];var end=function(){C.forEach(function(c){d.classList.remove(c)});d.classList.remove("claim-wait");document.dispatchEvent(new Event("karman:intro-done"))};var fin=function(skip){if(s===2)return;s=2;clearTimeout(t);clearTimeout(w);clearTimeout(h);document.removeEventListener("karman:valley-ready",onv);d.classList.remove("intro-hold");E.forEach(function(n){removeEventListener(n,any,true)});if(skip){d.classList.remove("claim-wait");d.classList.add("intro-skip");setTimeout(end,${INTRO_SKIP_MS})}else{d.classList.add("intro-out");var k=document.getElementById("ks");if(k){k.dataset.intro="1";document.dispatchEvent(new Event("karman:intro"))}setTimeout(function(){d.classList.replace("claim-wait","claim-go")},${INTRO_CLAIM_MS});setTimeout(end,${INTRO_OUT_MS})}};var go=function(){if(held===2||s===2)return;held=2;clearTimeout(h);d.classList.remove("intro-hold");t=setTimeout(function(){fin(false)},${INTRO_MS - INTRO_HOLD_AT})};var onv=function(){if(held===1)go()};var hold=function(){if(s===2)return;var k=document.getElementById("ks");if(k&&k.dataset.valley==="ready")return go();held=1;d.classList.add("intro-hold");h=setTimeout(go,${INTRO_HOLD_MAX})};var play=function(){if(s!==0)return;s=1;clearTimeout(w);d.classList.add("intro-play");document.addEventListener("karman:valley-ready",onv);t=setTimeout(hold,${INTRO_HOLD_AT})};var any=function(e){if(e.type==="keydown"&&/^(Tab|Shift|Control|Alt|Meta|CapsLock)$/.test(e.key))return;fin(true)};E.forEach(function(n){addEventListener(n,any,{capture:true,passive:true})});w=setTimeout(play,${INTRO_FONT_WAIT});var ready=function(){if(s===0){clearTimeout(w);w=setTimeout(play,120)}};if(document.fonts){var sc=document.currentScript,ks=sc&&sc.closest(".ks"),face=ks?getComputedStyle(ks).getPropertyValue("--font-young-serif").split(",")[0].trim():"";(face?document.fonts.load("1em "+face):document.fonts.ready).then(ready,ready)}}catch(e){C.forEach(function(c){d.classList.remove(c)});d.classList.remove("claim-wait")}})()`;
