// /dev/school: the design for the school's Today with "Teach this week", on made-up classes (samples.ts).
//   ?week=shared | spread | scattered | small | fresh
// Nothing here reads or writes data. Production builds return 404.
import { notFound } from "next/navigation";
import Frame from "@/app/school/_portal/Frame";
import { TeachWeek } from "./TeachWeek";
import { WEEKS, type WeekName } from "./samples";

export const dynamic = "force-dynamic";

export default async function SchoolDevPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { week = "" } = await searchParams;
  return (
    <Frame admin={false} name="Tom" school="Riverton High School">
      <TeachWeek week={week in WEEKS ? (week as WeekName) : "scattered"} />
    </Frame>
  );
}
