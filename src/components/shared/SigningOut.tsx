// Over every page while somebody signs out (lib/auth/sign-out.ts sets `data-leaving` on the page's root): what is theirs
// is not left on a shared screen, and a slow or lost connection is not taken for "done". A quick sign-out never shows it.
const CSS = `
.kp-leaving{position:fixed;inset:0;z-index:2147483000;display:none;place-items:center;padding:24px;text-align:center;background:var(--background,#10182b);color:var(--foreground,#fff);font:600 18px/1.5 var(--font-hanken),var(--font-plex-sans),system-ui,sans-serif;animation:kp-leaving .2s ease-out .7s backwards}
html[data-leaving] .kp-leaving{display:grid}
html[data-leaving]:not([data-leaving=""]) .kp-leaving{animation:none}
html[data-leaving]:not([data-leaving=""]) body>:not(.kp-leaving){visibility:hidden}
html[data-leaving="offline"] .kp-leaving [data-going],html:not([data-leaving="offline"]) .kp-leaving [data-offline]{display:none}
@keyframes kp-leaving{from{opacity:0}}
`;

export function SigningOut() {
  return (
    <>
      <style>{CSS}</style>
      <div className="kp-leaving" role="status">
        <p data-going="">Signing out</p>
        <p data-offline="">
          You&rsquo;re offline. We&rsquo;ll sign you out as soon as you&rsquo;re back online.
        </p>
      </div>
    </>
  );
}
