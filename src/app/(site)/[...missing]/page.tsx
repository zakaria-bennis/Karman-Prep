// Every address that matches no other page lands here and is answered with the marketing site's 404 page
// ((site)/not-found.tsx) and a 404 status. Without this catch-all, Next.js would draw the root
// not-found.tsx, and anything that file imports is loaded by every route in the app.
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { LOST_HEADER } from "@/lib/routes/known";
import NotFound from "../not-found";

export const metadata: Metadata = {
  title: { absolute: "Page not found | Karman Prep" },
  robots: { index: false, follow: true },
};

export default async function Missing({ params }: { params: Promise<{ missing: string[] }> }) {
  // the middleware has given the 404: the words go out with the page. Anywhere else notFound() gives it, and the words
  // wait for the page's code.
  const address = "/" + (await params).missing.join("/");
  if ((await headers()).get(LOST_HEADER) === address) return <NotFound />;
  notFound();
}
