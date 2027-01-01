/** Whether this browser keeps a cookie for the site. `navigator.cookieEnabled` alone can say yes where the visitor's
 *  settings refuse them, and signing in then failed with words about the internet: so one is written and read back. */
export function cookiesKept(): boolean {
  if (!navigator.cookieEnabled) return false;
  const name = "karman-kept";
  try {
    document.cookie = `${name}=1; path=/; max-age=60; samesite=lax`;
    const kept = document.cookie.includes(`${name}=1`);
    document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
    return kept;
  } catch {
    return false;
  }
}
