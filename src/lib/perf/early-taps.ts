/*
 * A tap on a button that is on screen before the page's code has come (speed, 2026-12-26: on a slow phone the
 * portal is seen after three seconds and answers after nine). The tap used to be lost. Now a few lines that travel
 * with the page keep it, the button shows the kit's own ring at once, and the moment the code is there the button is
 * pressed for the student. Only the last tap counts. Links, and a form's own button, work without code: left alone.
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
   - live: a part of the page still waiting for its own code swallows a press, so it is made again until it is heard. */
export const EARLY_TAPS_BOOT = `(function(){try{
if(window.__kpTaps)return;
var wait=${WAIT_MS},kept=null,timer=0;
function drop(){clearTimeout(timer);if(kept)kept.removeAttribute("aria-busy");kept=null}
function tap(e){
var b=e.target&&e.target.closest&&e.target.closest("button");
if(!b||b.disabled||!b.closest(".kp-shell")||(b.type==="submit"&&b.form))return;
e.preventDefault();e.stopImmediatePropagation();
drop();kept=b;b.setAttribute("aria-busy","true");timer=setTimeout(drop,wait)}
addEventListener("click",tap,true);
window.__kpTaps={live:function(){
removeEventListener("click",tap,true);delete window.__kpTaps;
var b=kept,until=Date.now()+wait;drop();
function press(){
if(!b||!b.isConnected||Date.now()>until)return;
var heard=false,hear=function(){heard=true};
b.addEventListener("click",hear,true);b.click();b.removeEventListener("click",hear,true);
if(!heard&&!b.disabled)setTimeout(press,100)}
press()}}
}catch(e){}})()`;
