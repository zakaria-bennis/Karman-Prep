// Preload for render-figures.tsx: a .css import is a no-op outside the browser bundle.
require.extensions[".css"] = () => {};
