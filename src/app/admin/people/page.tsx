// /admin/people: everyone (students, parents, tutors, admins) in one list. Search by name or email,
// narrow by role; each row opens the person's page.
import type { Metadata } from "next";
import Link from "next/link";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { adminPage } from "@/lib/admin/portal/guard";
import { ROLES, listPeople, roleWord, type RoleFilter } from "@/lib/admin/portal/people";
import SearchBox from "../_portal/SearchBox";
import { Avatar, Chip, Empty, Pane, Row, Rows, show, ui, when } from "../_portal/ui";

export const metadata: Metadata = { title: "People" };
export const dynamic = "force-dynamic";

const SHOWN = 200;

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await adminPage();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const roleQ = one("role");
  const role: RoleFilter =
    roleQ && (ROLES as readonly string[]).includes(roleQ) ? (roleQ as RoleFilter) : "all";
  const q = one("q") ?? "";
  const read = await listPeople({ q, role, plan: one("plan") }).catch((err: unknown) => {
    console.error("[admin/people] the list could not be read", err);
    return null;
  });
  if (!read) return <DidntLoad />;
  const { people, counts } = read;
  const now = Date.now();
  const href = (r: RoleFilter) => {
    const p = new URLSearchParams();
    if (r !== "all") p.set("role", r);
    if (q) p.set("q", q);
    return `/admin/people${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className={ui.stack}>
      <Pane title="Find people" more={["/admin/applications", "Applications to teach"]}>
        <SearchBox placeholder="Search by name or email" label="Search people" />
        <nav className={ui.seg} aria-label="Who">
          {(["all", ...ROLES] as RoleFilter[]).map((r) => (
            <Link
              key={r}
              href={href(r)}
              aria-current={r === role ? "page" : undefined}
              scroll={false}
            >
              {r === "all" ? "Everyone" : `${roleWord(r)}s`}
              <small>{show(counts[r] ?? 0)}</small>
            </Link>
          ))}
        </nav>
      </Pane>
      <Pane
        title={people.length === 1 ? "1 person" : `${people.length.toLocaleString("en-US")} people`}
      >
        {people.length === 0 ? (
          <Empty title={q ? "Nobody by that name" : "Nobody here yet"}>
            {q ? "Try part of a name or an email." : "People appear here as they sign up."}
          </Empty>
        ) : (
          <Rows label="People">
            {people.slice(0, SHOWN).map((p) => (
              <Row
                key={p.id}
                href={`/admin/people/${p.id}`}
                lead={<Avatar name={p.name} role={p.role} />}
                title={p.name}
                detail={p.email ?? roleWord(p.role)}
                end={
                  <>
                    <Chip>{p.plan}</Chip>
                    <span className={ui.note}>{when(p.createdAt, now)}</span>
                  </>
                }
              />
            ))}
          </Rows>
        )}
        {people.length > SHOWN && (
          <p className={ui.note}>The first {SHOWN} are shown. Search to find anyone else.</p>
        )}
      </Pane>
    </div>
  );
}
