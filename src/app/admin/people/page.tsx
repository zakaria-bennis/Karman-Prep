// /admin/people: everyone (students, parents, tutors, admins) in one list. Search by name or email,
// narrow by role; each row opens the person's page.
import type { Metadata } from "next";
import Link from "next/link";
import { Seg } from "@/app/admin/_portal/Seg";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { adminPage } from "@/lib/admin/portal/guard";
import { ROLES, listPeople, roleWord, type RoleFilter } from "@/lib/admin/portal/people";
import { First } from "../_portal/First";
import { KeptList } from "../_portal/beside";
import SearchBox from "../_portal/SearchBox";
import { shownOf } from "../_portal/shown";
import { Avatar, Chip, Empty, Pane, Row, Rows, show, ui, when } from "../_portal/ui";

export const metadata: Metadata = { title: "People" };
export const dynamic = "force-dynamic";

/** Everyone with the role is in a group: a school's teachers and outside tutors stand with our own tutors, whom Private
 *  counts alone. */
const GROUP: Record<RoleFilter, string> = {
  all: "Everyone",
  student: "Students",
  parent: "Parents",
  tutor: "Tutors and school staff",
  admin: "Admins",
};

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
  const plan = one("plan");
  const read = await listPeople({ q, role, plan }).catch((err: unknown) => {
    console.error("[admin/people] the list could not be read", err);
    return null;
  });
  if (!read) return <DidntLoad />;
  const { people, counts } = read;
  const now = Date.now();
  const shown = shownOf(sp.show);
  const href = (r: RoleFilter) => {
    const p = new URLSearchParams();
    if (r !== "all") p.set("role", r);
    if (q) p.set("q", q);
    return `/admin/people${p.size ? `?${p}` : ""}`;
  };
  // the list as it is: its next ones are of the same people
  const here = new URLSearchParams(
    Object.entries({ role: role === "all" ? "" : role, q, plan: plan ?? "" }).filter(([, v]) => v)
  );

  const total = people.length === 1 ? "1 person" : `${show(people.length)} people`;

  return (
    <div className={ui.stack}>
      <Pane strip title="Find people" more={["/admin/applications", "Applications to teach"]}>
        <SearchBox placeholder="Search by name or email" label="Search people" />
        <Seg label="Who">
          {(["all", ...ROLES] as RoleFilter[]).map((r) => (
            <Link
              key={r}
              href={href(r)}
              aria-current={r === role ? "page" : undefined}
              scroll={false}
            >
              {GROUP[r]}
              <small>{show(counts[r] ?? 0)}</small>
            </Link>
          ))}
        </Seg>
      </Pane>
      <Pane title={total}>
        {people.length === 0 ? (
          <Empty title={q ? "Nobody by that name" : "Nobody here yet"}>
            {q ? "Try part of a name or an email." : "People appear here as they sign up."}
          </Empty>
        ) : (
          <KeptList title={total} opens="/admin/people/">
            <Rows line label="People">
              {people.slice(0, shown).map((p) => (
                <Row
                  key={p.id}
                  href={`/admin/people/${p.id}`}
                  lead={<Avatar name={p.name} role={p.role} />}
                  title={p.name}
                  detail={p.email ?? roleWord(p.role)}
                  end={
                    <>
                      <Chip>{p.plan}</Chip>
                      <span className={ui.note}>
                        Joined{" "}
                        {when(p.createdAt, now).replace(/^(Today|Yesterday)/, (d) =>
                          d.toLowerCase()
                        )}
                      </span>
                    </>
                  }
                />
              ))}
            </Rows>
          </KeptList>
        )}
        <First
          n={Math.min(people.length, shown)}
          of={people.length}
          path={`/admin/people?${here}`}
        />
      </Pane>
    </div>
  );
}
