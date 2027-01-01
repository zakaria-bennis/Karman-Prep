import { PRETENDED } from "@/lib/places/card";

/** Set when a visitor chose to read the Research page as a plain page. */
export const READ_KEY = "karman-research-read";

let real: boolean | undefined;
/** Whether there is a graphics card to draw the hall with. Asked once: the answer stays. */
function card(): boolean {
  if (real !== undefined) return real;
  if (sessionStorage.getItem("karman:valley-soft") === "1") return (real = true);
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return (real = false);
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return (real = !new RegExp(PRETENDED, "i").test(name));
}

/** True when nothing asks for stillness or for the plain page, and the device can draw the hall. */
export function walks(): boolean {
  try {
    return (
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      localStorage.getItem(READ_KEY) !== "1" &&
      localStorage.getItem("karman-motion") !== "off" &&
      card()
    );
  } catch {
    return false;
  }
}

/** `card()` as a script. Asked before the first paint: a page laid out as the hall and turned into the plain page once
 *  the hall's code had come jumped, and asked for its photographs seconds late (measured 2027-01-01). */
const CARD = `function(){if(sessionStorage.getItem("karman:valley-soft")==="1")return true;var g=document.createElement("canvas").getContext("webgl2");if(!g)return false;var n=g.getExtension("WEBGL_debug_renderer_info"),r=String(g.getParameter(n?n.UNMASKED_RENDERER_WEBGL:g.RENDERER)),l=g.getExtension("WEBGL_lose_context");if(l)l.loseContext();return !/${PRETENDED}/i.test(r)}`;

/** `walks()` as a script that runs right after the Research section opens, before anything is painted
 *  (components/site/company/Gallery.tsx). It marks the section, so the page knows it ran. */
export const GALLERY_BOOT = `try{var s=document.getElementById("top");s.dataset.booted="";if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&localStorage.getItem("${READ_KEY}")!=="1"&&localStorage.getItem("karman-motion")!=="off"&&(${CARD})())s.dataset.walk=""}catch(e){}`;
