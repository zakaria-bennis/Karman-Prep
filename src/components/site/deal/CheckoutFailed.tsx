"use client";

// Billing's line when checkout broke on the way to payment (?said=checkout-failed, from
// /checkout/start). Once it is on the page the code leaves the address, so a reload or a shared link
// does not say it again. The words come from the page (site-copy, "plan trouble").
import { useEffect } from "react";

export default function CheckoutFailed({ line }: { line: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("said")) return;
    url.searchParams.delete("said");
    window.history.replaceState(window.history.state, "", url);
  }, []);
  return (
    <p className="pz-now pz-need" role="alert">
      {line}
    </p>
  );
}
