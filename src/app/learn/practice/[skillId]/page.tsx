import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import CatalogPractice from "@/components/learn/catalog-practice/CatalogPractice";
import {
  catalogEntryQuerySchema,
  catalogPracticeError,
  catalogSessionHref,
  requireEntrySkill,
  type CatalogStudentSession,
} from "@/lib/catalog-practice/student-entry";
import { actionResumeCatalogPractice } from "../../catalog-quiz-actions";
import { actionCatalogPracticePreview } from "../../catalog-actions";
import type { CatalogPreviewPage } from "@/lib/catalog-practice/preview";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ skillId: string }>;
}): Promise<Metadata> {
  const { skillId } = await params;
  const skill = CATALOG_SKILLS.find((item) => item.id === skillId);
  return { title: skill ? `${skill.label}: practice` : "Practice" };
}

/** No allocation on render: starting practice always requires the student's explicit action. */
export default async function CatalogPracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ skillId: string }>;
  searchParams?: Promise<{ session?: string; assignment?: string }>;
}) {
  const { skillId } = await params;
  const skill = CATALOG_SKILLS.find((item) => item.id === skillId);
  if (!skill) notFound();
  const query = catalogEntryQuerySchema.safeParse((await searchParams) ?? {});
  if (!query.success) notFound();
  const { userId } = await safeAuth();
  if (!userId) redirect("/auth/sign-in");
  const role = await fetchUserRole(userId);
  if (role === "parent") redirect("/dashboard/parent");
  if (role === "tutor") redirect("/tutor");
  if (role !== "student" && role !== "admin") redirect("/onboarding");

  let initialSession: CatalogStudentSession | null = null;
  let initialError: string | null = null;
  if (query.data.session) {
    try {
      initialSession = await actionResumeCatalogPractice(query.data.session);
      requireEntrySkill(initialSession, skill.id);
    } catch (error) {
      initialSession = null;
      initialError = catalogPracticeError(error);
    }
    // A stale open session was closed and replaced with a fresh one: show its address.
    if (initialSession && initialSession.id !== query.data.session) {
      redirect(catalogSessionHref(skill.id, initialSession.id));
    }
  }
  // Not awaited: the page (and its Start button) shows at once and the preview streams in after
  // it, the first few questions and the count (src/lib/catalog-practice/preview.ts).
  const preview: Promise<CatalogPreviewPage> | undefined =
    !query.data.session && !query.data.assignment
      ? actionCatalogPracticePreview({ skillId: skill.id }).catch((error: unknown) => ({
          questions: [],
          total: 0,
          from: 0,
          error: catalogPracticeError(error),
        }))
      : undefined;
  return (
    <CatalogPractice
      key={query.data.session ?? query.data.assignment ?? skill.id}
      skill={skill}
      initialSession={initialSession}
      initialError={initialError}
      resumeSessionId={query.data.session}
      assignmentId={query.data.assignment}
      preview={preview}
    />
  );
}
