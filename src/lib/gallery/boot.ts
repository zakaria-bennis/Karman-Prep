/** Set when a visitor chose to read the Research page as a plain page. */
export const READ_KEY = "karman-research-read";

/** True when this device can draw the hall and nothing asks for stillness or for the plain page. */
export function walks(): boolean {
  try {
    return (
      "WebGL2RenderingContext" in window &&
      "DecompressionStream" in window &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      localStorage.getItem(READ_KEY) !== "1" &&
      localStorage.getItem("karman-motion") !== "off"
    );
  } catch {
    return false;
  }
}

/** `walks()` as a script that runs right after the Research section opens, before anything is painted
 *  (components/site/company/Gallery.tsx). It marks the section, so the page knows it ran. */
export const GALLERY_BOOT = `try{var s=document.getElementById("top");s.dataset.booted="";if("WebGL2RenderingContext" in window&&"DecompressionStream" in window&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&localStorage.getItem("${READ_KEY}")!=="1"&&localStorage.getItem("karman-motion")!=="off")s.dataset.walk=""}catch(e){}`;
