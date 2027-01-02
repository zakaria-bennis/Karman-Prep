// /dev/phone-kit: every piece the portals share, on one page, with the longest words each has to carry. To measure
// them at every phone's width without signing in. Nothing here reads or writes data. Production builds return 404.
//   ?sheet=1  with the sheet open      ?busy=1  with the buttons at work
import { notFound } from "next/navigation";
import Pieces from "./Pieces";

export default async function PhoneKitPage({
  searchParams,
}: {
  searchParams: Promise<{ sheet?: string; busy?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { sheet, busy } = await searchParams;
  return <Pieces opened={sheet === "1"} busy={busy === "1"} />;
}
