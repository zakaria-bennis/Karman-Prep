import "server-only";
/*
 * Every admin page calls adminPage() before it reads anything. The layout checks too, but a page must
 * never rely on its layout: a page can be rendered on its own (Next.js streams layouts and pages
 * separately), so each one checks the real role (users.role, not the "view as" lens) for itself.
 */
import { redirect } from "next/navigation";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";

export async function adminPage(): Promise<AdminUser> {
  try {
    return await requireAdmin();
  } catch (err) {
    // the role could not be read: the page says it did not load, and offers to try again
    if (!(err instanceof AdminRequiredError)) throw err;
    if (err.message === "Not signed in") redirect("/auth/sign-in");
    redirect("/dashboard/student");
  }
}
