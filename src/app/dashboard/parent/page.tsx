// The parent portal (/dashboard/parent), rebuilt 2026-11-29 in the student portal's world. Read once
// on the server for the signed-in parent and the child open on screen (src/lib/parent/view-server.ts),
// then drawn by ./_portal. A parent with no student yet lands on the way to link one.
//   ?child=<id>   the student open (one of the parent's own; admins may open any for support)
//   ?page=        home | progress | guarantee | chat | schedule | account | day (&day=YYYY-MM-DD)
import type { Metadata } from "next";
import { headers } from "next/headers";
import { FirstDraw } from "@/components/portal/FirstDraw";
import { KeepZone } from "@/components/portal/useKeepZone";
import { requireChild, requireParentContext } from "@/lib/parent/server";
import { firstLayoutOf } from "@/lib/quiz/first-layout";
import { loadParentView } from "@/lib/parent/view-server";
import Portal from "./_portal/Portal";

export const metadata: Metadata = { title: "Parent portal" };
export const dynamic = "force-dynamic";

export default async function ParentPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string; page?: string; day?: string }>;
}) {
  const ctx = await requireParentContext();
  const { child: asked, page, day } = await searchParams;
  // a child no longer linked (just disconnected, or an old email link) opens the first one, not a
  // 404; only an admin may open a child who is not theirs
  const linked = asked ? ctx.children.find((c) => c.id === asked) : undefined;
  const child =
    linked ?? (asked && ctx.isAdmin ? await requireChild(ctx, asked) : (ctx.children[0] ?? null));
  const data = await loadParentView(ctx, child, { page, day });
  // the asked child is no longer connected (an old email link): the page says so, once
  const gone = !!asked && !linked && !ctx.isAdmin;
  return (
    <>
      <KeepZone who={ctx.viewer.userId} kept={data.timeZone} />
      <FirstDraw phone={firstLayoutOf(await headers()) === "compact"} zone={data.timeZone}>
        <Portal data={data} asked={page ?? null} gone={gone} />
      </FirstDraw>
    </>
  );
}
