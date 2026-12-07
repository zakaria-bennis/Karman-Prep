// A short vibration for a press that needs one. Android phones feel it; an iPhone's browser ignores it.
export const buzz = (ms = 12) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported: nothing to do */
  }
};
