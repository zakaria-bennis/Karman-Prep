// What an animation ends in happens even when the animation cannot run. On a busy computer the pictures come seconds
// apart and an animation's own clock crawls, so a button whose work waited for its last picture did nothing at all
// (founder, 2026-12-28: Start and Later under "Your streak is safe").

/** `then`, once: as soon as what this returns is called, and by itself after `ms` when it has not been. */
export function sure(then: () => void, ms: number): () => void {
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    then();
  };
  const timer = setTimeout(run, ms);
  return run;
}
