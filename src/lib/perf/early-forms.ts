/*
 * A form sent before the page's code has come. Some of our forms are answered only by that code (onSubmit), so
 * until then the browser would send one its own way: it loads the page again and everything typed is gone (seen on
 * a slow connection, 2026-12-31, on the call, Schools, Contact and Teach forms). This holds that back, so the
 * answers stay in the fields and the next press sends them.
 *
 * Only a form that carries the mark is held (`<form {...NEEDS_CODE}>`): one whose own onSubmit always calls
 * preventDefault, so once React is there this changes nothing for it. Never mark a form with an `action`. A
 * server action works without code, and the server sends it with an empty `action`, so it cannot be told apart by
 * looking; held back, React would take it as already answered and the button would do nothing.
 * It travels with the page, in the head (app/layout.tsx).
 */
export const NEEDS_CODE = { "data-needs-code": "" } as const;

export const EARLY_FORMS_BOOT = `addEventListener("submit",function(e){var f=e.target;if(f&&f.hasAttribute&&f.hasAttribute("data-needs-code"))e.preventDefault()},true);`;
