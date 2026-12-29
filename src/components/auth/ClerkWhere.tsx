"use client";

// Where Clerk is loaded. Every page but the marketing pages has Clerk around it, as before. A marketing page
// (lib/auth/open-pages.ts) has none of it for a visitor who is not signed in, which is nearly every visitor
// there: Clerk's code was about a fifth of what such a page waited for before a button worked (speed,
// 2026-12-29). For someone who is signed in, a marketing page loads Clerk after it has drawn, beside the page,
// so the account circle gets its picture and its menu works (components/site/AccountSpot.tsx).
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { NOBODY, tellWho } from "@/lib/auth/who";
import { SESSION_COOKIE, isOpenPage } from "@/lib/auth/open-pages";
import type { ClerkLook } from "./ClerkAll";

const ClerkAll = dynamic(() => import("./ClerkAll"));

/** On a marketing page: nobody signed in is known at once from the cookie; a session brings Clerk in. */
function ClerkIfSignedIn({ look }: { look: ClerkLook }) {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let has = false;
    try {
      has = SESSION_COOKIE.test(document.cookie);
    } catch {
      // cookies cannot be read: nobody, as far as this page can tell
    }
    if (has) setSignedIn(true);
    else tellWho(NOBODY);
  }, []);
  return signedIn ? <ClerkAll look={look} /> : null;
}

/** `look`: Clerk's colors and classes (lib/clerkAppearance.ts), handed down by the root layout on the server. */
export default function ClerkWhere({ children, look }: { children: ReactNode; look: ClerkLook }) {
  const pathname = usePathname() ?? "/";
  if (!isOpenPage(pathname)) return <ClerkAll look={look}>{children}</ClerkAll>;
  return (
    <>
      <ClerkIfSignedIn look={look} />
      {children}
    </>
  );
}
