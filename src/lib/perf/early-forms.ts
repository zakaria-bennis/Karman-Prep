/*
 * A form sent before the page's code has come. Our forms are answered by that code, so until then the browser
 * would send one its own way: it loads the page again and everything typed is gone (seen on a slow connection,
 * 2026-12-31, on the call, Schools, Contact and Teach forms). This holds that back, so the answers stay in the
 * fields and the next press sends them. A form that names where it goes (`action`) works without code: left alone.
 * It travels with the page, first in the head (app/layout.tsx).
 */
export const EARLY_FORMS_BOOT = `addEventListener("submit",function(e){var f=e.target;if(f&&f.getAttribute&&!f.getAttribute("action")&&!(e.submitter&&e.submitter.getAttribute("formaction")))e.preventDefault()},true);`;
