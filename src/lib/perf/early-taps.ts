/*
 * A tap on a button that is on screen before the page's code has come (speed, 2026-12-26: on a slow phone the
 * portal is seen after three seconds and answers after nine). The tap used to be lost. Now a few lines that travel
 * with the page keep it, the button shows the kit's own ring at once, and the moment the code is there the button is
 * pressed for the student. Only the last tap counts. Links, and a form's own button, work without code: left alone.
 *
 * A button marked `data-now` pays, sends or takes something away the moment it is pressed, with no question after
 * it. Such a tap is not kept: it is made again by hand, never seconds later by the page. Mark every new one that is
 * in the page as the server sends it (one that is only there after another press cannot be tapped this early).
 */

declare global {
  interface Window {
    /** There until the code has come: it answers the tap that was kept, and later taps go their usual way. */
    __kpTaps?: { live: () => void };
  }
}

/** How long a tap waits for the code. After that the ring goes, so the button can be pressed again. */
export const WAIT_MS = 30_000;

/* Written as text, like the page's other first scripts: a function printed into the page would carry names that only
   the server's bundle knows.
   - tap: React must not answer it as well, should it wake between the tap and `live`, so nobody else hears it.
   - live: a part of the page still waiting for its own code swallows a press, so it is made again until it is heard,
     or until the student does anything else (`isTrusted`: a finger, a mouse or a key, not our own press). */
export const EARLY_TAPS_BOOT = `(function(){try{
if(window.__kpTaps)return;
var wait=${WAIT_MS},kept=null,timer=0;
function drop(){clearTimeout(timer);if(kept)kept.removeAttribute("aria-busy");kept=null}
function tap(e){
var b=e.target&&e.target.closest&&e.target.closest("button");
if(!b||b.disabled||!b.closest(".kp-shell")||(b.type==="submit"&&b.form))return;
drop();if(b.hasAttribute("data-now"))return;
e.preventDefault();e.stopImmediatePropagation();
kept=b;b.setAttribute("aria-busy","true");timer=setTimeout(drop,wait)}
addEventListener("click",tap,true);
window.__kpTaps={live:function(){
removeEventListener("click",tap,true);delete window.__kpTaps;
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
