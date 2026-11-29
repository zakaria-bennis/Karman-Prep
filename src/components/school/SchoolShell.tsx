/*
 * The result line from an action (?done= or ?error=), read out when it appears. Used by the parent,
 * tutor and admin pages. (The school portal itself moved to src/app/school/_portal on 2026-11-30 and no
 * longer uses this file; the line stays here so those pages keep their import.)
 */
export function ActionMessage({ done, error }: { done?: string; error?: string }) {
  if (error)
    return (
      <p className="kp-msg" data-tone="error" role="alert">
        {error}
      </p>
    );
  if (done)
    return (
      <p className="kp-msg" role="status">
        {done}
      </p>
    );
  return null;
}
