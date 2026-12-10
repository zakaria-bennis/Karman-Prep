// Stand-in for the server file @/app/learn/catalog-actions on the calculator's test page: the
// practice page's preview and pools come back empty (the flows under test never ask for them).
import type { CatalogPreviewPage } from "@/lib/catalog-practice/preview";

export async function actionCatalogPracticePool() {
  return [];
}
export async function actionCatalogPracticePreview(
  _input: unknown,
  from: unknown = 0
): Promise<CatalogPreviewPage> {
  return { questions: [], from: Number(from), total: 0 };
}
export async function actionCatalogAssignmentPool() {
  return [];
}
