// Older links (the alert emails) open a student's page here: the portal now holds every page of a
// student, so this opens it with that student chosen. The link is checked on the portal itself.
import { redirect } from "next/navigation";

export default async function OldStudentLink({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  redirect(`/dashboard/parent?child=${encodeURIComponent(studentId)}`);
}
