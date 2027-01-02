// The parent portal (/dashboard/parent), rebuilt 2026-11-29 in the student portal's world. Read once
// on the server for the signed-in parent and the child open on screen (src/lib/parent/view-server.ts),
// then drawn by ./_portal. A parent with no student yet lands on the way to link one.
//   ?child=<id>   the student open (one of the parent's own; admins may open any for support)
//   ?page=        home | progress | guarantee | chat | schedule | account | day (&day=YYYY-MM-DD)
import type { Metadata } from "next";
import { KeepZone } from "@/components/portal/useKeepZone";
import { requireChild, requireParentContext } from "@/lib/parent/server";
import { loadParentView } from "@/lib/parent/view-server";
import { LABEL, type Page } from "./_portal/nav";
import Portal from "./_portal/Portal";

export const dynamic = "force-dynamic";

type Asked = { searchParams: Promise<{ child?: string; page?: string; day?: string }> };

/** The browser tab names the page that is open. */
export async function generateMetadata({ searchParams }: Asked): Promise<Metadata> {
  const { page = "home" } = await searchParams;
  return { title: Object.hasOwn(LABEL, page) ? LABEL[page as Page] : LABEL.home };
}

export default async function ParentPortalPage({ searchParams }: Asked) {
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
      <Portal data={data} asked={page ?? null} gone={gone} />
    </>
  );
}
