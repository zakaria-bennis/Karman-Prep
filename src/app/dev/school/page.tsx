// /dev/school: designs for "Teach this week" on the school's Today, on a made-up class (samples.ts).
//   ?look=1 the three side by side   ?look=2 the question they missed   ?look=3 the class in groups
// Nothing here reads or writes data. Production builds return 404.
import { notFound } from "next/navigation";
import Frame from "@/app/school/_portal/Frame";
import { Looks } from "./Looks";

export const dynamic = "force-dynamic";

export default async function SchoolDevPage({
  searchParams,
}: {
  searchParams: Promise<{ look?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { look } = await searchParams;
  return (
    <Frame admin={false} name="Tom" school="Riverton High School">
      <Looks look={look === "2" || look === "3" ? look : "1"} />
    </Frame>
  );
}
