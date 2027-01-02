import { PREFERS_STILL_JS } from "@/lib/painting/motion";

// How a visitor comes to the sign-in and sign-up pages, decided before the first paint so the photograph behind the
// words is the right one (SiteValley.module.css). data-arrive on #ks: "far" flies down from the home page's view, and
// "there" starts at the cabin: it was seen a moment ago in this tab, or movement is not wanted. data-inside: the words
// lie on the room, not on the snow (cabin.css).
export const arriveBoot = (page: "in" | "up" | "desk") =>
  // the tutor plan's welcome page is inside from the start: its news never waits for a flight
  page === "desk"
    ? 'try{var k=document.getElementById("ks");k.dataset.arrive="there";k.dataset.inside=""}catch(e){}'
    : `try{var k=document.getElementById("ks"),r=document.referrer,o=location.origin,s="karman:cabin-seen",h=r.indexOf(o+"/")===0&&r.indexOf(o+"/auth")!==0,n=(performance.getEntriesByType("navigation")[0]||{}).type;k.dataset.arrive=${PREFERS_STILL_JS}||n==="reload"||n==="back_forward"||(!h&&sessionStorage.getItem(s))?"there":"far";sessionStorage.setItem(s,"1")}catch(e){document.getElementById("ks").dataset.arrive="far"}${
        page === "in"
          ? 'try{var c=document.getElementById("ks");if(c.dataset.arrive==="there")c.dataset.inside=""}catch(e){}'
          : ""
      }`;
