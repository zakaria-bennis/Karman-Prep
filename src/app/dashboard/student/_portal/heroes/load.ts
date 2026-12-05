// The Library sky's code: three.js (in the stage), GSAP and the scene. LibraryHero builds from it, and
// lazyTabs.preloadTabs fetches it while the portal is idle, so the first visit to the Library does not
// wait on the download. Before (2026-12-05, iPhone simulator): the first visit from Progress showed the
// bare landscape for 0.8 to 3.6 s while this loaded. Only code is fetched: nothing is drawn and no
// WebGL context is made until the Library is opened.
export const loadSky = () => Promise.all([import("./stage"), import("gsap"), import("./splitSky")]);
