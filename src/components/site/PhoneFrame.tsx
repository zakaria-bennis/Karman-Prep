// The iPhone 17 Pro in Cosmic Orange, drawn in CSS (phone.css): the band, the glass, the island and the
// home bar, around whatever is on the screen. It imports nothing, so a client component can use it without
// carrying the rest of the marketing parts into the browser.
import type { ReactNode } from "react";

export default function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="iphone">
      <span className="btns" aria-hidden="true" />
      <div className="glass">
        {children}
        <span className="island" aria-hidden="true" />
        <span className="home" aria-hidden="true" />
      </div>
    </div>
  );
}

/** The time, the signal, the Wi-Fi and the battery, either side of the island. */
export function PhoneStatus() {
  return (
    <div className="txt-status" aria-hidden="true">
      <b>9:41</b>
      <svg viewBox="0 0 80 14">
        <path d="M1 9.6h3v3.4H1zM5.8 7.2h3V13h-3zM10.6 4.600h3V13h-3zM15.4 1.800h3V13h-3z" />
        <path d="M35 3.200c2.7 0 5.2 1 7.1 2.800l1.2-1.300A12 12 0 0 0 35 1.300c-3.2 0-6.1 1.3-8.3 3.400L27.9 6A10.2 10.2 0 0 1 35 3.200zm0 3.700c1.7 0 3.3.7 4.5 1.800l1.2-1.300a8.3 8.3 0 0 0-11.4 0l1.2 1.300A6.5 6.5 0 0 1 35 6.900zm0 3.700c-.8 0-1.5.300-2 .800l2 2.2 2-2.200c-.5-.5-1.2-.8-2-.8z" />
        <rect x="51" y="1" width="25" height="12" rx="3.8" />
        <path d="M77.4 4.800v4.400c.9-.3 1.6-1.2 1.6-2.200s-.7-1.9-1.6-2.200z" opacity=".45" />
      </svg>
    </div>
  );
}
