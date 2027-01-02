/*
 * A tap on a button that is on screen before the page's code has come, in a portal or on the site (SitePage.tsx,
 * answered by ShellBehaviour.tsx). Speed, 2026-12-26: on a slow phone the
 * portal is seen after three seconds and answers after nine). The tap used to be lost. Now a few lines that travel
 * with the page keep it, the button shows the kit's own ring at once, and the moment the code is there the button is
 * pressed for the student. Only the last tap counts. Links, and a form's own button, work without code: left alone.
 *
 * A button marked `data-now` pays, sends or takes something away the moment it is pressed, with no question after
 * it. Such a tap is not kept: it is made again by hand, never seconds later by the page. Mark every new one that is
 * in the page as the server sends it (one that is only there after another press cannot be tapped this early).
 */

import { BUILD_PATH, RELOAD_GAP_MS, RELOAD_KEY } from "@/lib/deploy/skew";

declare global {
  interface Window {
    /** There until the code has come: it answers the tap that was kept, and later taps go their usual way. */
    __kpTaps?: { live: () => void };
    /** The page's code runs (EarlyTaps.tsx): from then on this script never starts. */
    __kpAwake?: true;
  }
}

/** How long a tap waits for the code. After that the ring goes, so the button can be pressed again. */
export const WAIT_MS = 30_000;
/** After this long with no code, the page says so and offers Try again. */
export const LATE_MS = 8000;
export const LATE_WORDS = "This page is taking longer than usual.";

/* Written as text, like the page's other first scripts: a function printed into the page would carry names that only
   the server's bundle knows.
   - look: the page's code itself is gone (a tab from before a publish, which the browser brought back): nothing in
     the page would ever run to notice, so this does. It asks which build the server runs and loads the page again
     when that is another one, once a minute at most and never over typed words: the rules, and the note of the last
     time, are lib/deploy/skew.ts's.
   - awake: on a slow load the page's code can draw the portal itself before the server's drawing of it arrives, with
     this script inside. Started then, it kept every press and nobody ever came to answer them: the menu lit Library
     and stayed on Homework until a reload (founder, 2026-12-28).
   - tap: React must not answer it as well, should it wake between the tap and `live`, so nobody else hears it.
   - live: a part of the page still waiting for its own code swallows a press, so it is made again until it is heard,
     or until the student does anything else (`isTrusted`: a finger, a mouse or a key, not our own press). */
export const EARLY_TAPS_BOOT = `(function(){try{
if(window.__kpTaps||window.__kpAwake)return;
var wait=${WAIT_MS},kept=null,timer=0,late=0,note=null,asked=0,mine=${JSON.stringify(process.env.KP_BUILD_ID ?? "")};
function again(){try{
if(navigator.onLine===false||[].some.call(document.querySelectorAll("input,textarea"),function(i){return /^(text|email|search|tel|url|number|password|textarea)$/.test(i.type)&&i.value}))return;
var was=Number(sessionStorage.getItem("${RELOAD_KEY}")),now=Date.now();
if(was&&now-was<${RELOAD_GAP_MS})return;
sessionStorage.setItem("${RELOAD_KEY}",String(now));location.reload()}catch(e){}}
function look(){if(!mine||Date.now()-asked<5000)return;asked=Date.now();
fetch("${BUILD_PATH}",{cache:"no-store"}).then(function(r){return r.json()}).then(function(d){
if(window.__kpTaps&&d.build&&d.build!==mine)again()}).catch(function(){})}
function lost(e){var t=e.target,at=t&&(t.src||t.href);if(typeof at==="string"&&at.indexOf("/_next/static/")>0)look()}
addEventListener("error",lost,true);
if(performance.getEntriesByType("resource").some(function(r){return r.responseStatus>=400&&r.name.indexOf("/_next/static/")>0}))look();
function say(){look();if(note||!window.__kpTaps)return;
note=document.createElement("div");note.setAttribute("role","status");note.setAttribute("data-kp-late","");
note.style.cssText="position:fixed;z-index:90;left:50%;top:max(16px,env(safe-area-inset-top));transform:translateX(-50%);display:flex;align-items:center;gap:14px;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;padding:8px 8px 8px 18px;border-radius:16px;background:#1b2236;color:#f6f1e8;font:600 15px/1.35 system-ui,sans-serif;box-shadow:0 12px 40px -12px rgb(0 0 0/.5)";
note.textContent="${LATE_WORDS}";
var b=document.createElement("button");b.type="button";b.textContent="Try again";
b.style.cssText="flex:none;min-height:44px;padding:0 16px;border:0;border-radius:12px;background:rgb(255 255 255/.14);color:inherit;font:inherit;cursor:pointer";
b.onclick=function(){location.reload()};note.appendChild(b);document.body.appendChild(note)}
function drop(){clearTimeout(timer);if(kept)kept.removeAttribute("aria-busy");kept=null}
function tap(e){
var b=e.target&&e.target.closest&&e.target.closest("button");
if(!b||b.disabled||!b.closest(".kp-shell,.ks")||(b.type==="submit"&&b.form))return;
drop();if(b.hasAttribute("data-now"))return;
e.preventDefault();e.stopImmediatePropagation();
kept=b;b.setAttribute("aria-busy","true");timer=setTimeout(drop,wait);clearTimeout(late);late=setTimeout(say,${LATE_MS})}
addEventListener("click",tap,true);
window.__kpTaps={live:function(){
removeEventListener("click",tap,true);removeEventListener("error",lost,true);clearTimeout(late);if(note)note.remove();delete window.__kpTaps;
var b=kept,until=Date.now()+wait;drop();
var on=["pointerdown","click","keydown"];
function other(e){if(e.isTrusted)end()}
function end(){b=null;on.forEach(function(t){removeEventListener(t,other,true)})}
on.forEach(function(t){addEventListener(t,other,true)});
function press(){
if(!b||!b.isConnected||Date.now()>until)return end();
var heard=false,hear=function(){heard=true};
b.addEventListener("click",hear,true);b.click();b.removeEventListener("click",hear,true);
if(b&&!heard&&!b.disabled)setTimeout(press,100);else end()}
press()}}
}catch(e){}})()`;
