// The daily email's link: a student's day. The portal now shows it (its Day page), so this opens it
// there with the student and the day chosen. The link is checked on the portal itself.
import { redirect } from "next/navigation";

export default async function OldReportLink({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ day?: string }>;
}) {
  const [{ studentId }, { day }] = await Promise.all([params, searchParams]);
  const q = new URLSearchParams({ child: studentId, page: "day" });
  if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) q.set("day", day);
  redirect(`/dashboard/parent?${q}`);
}
