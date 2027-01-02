// /admin/settings: the switches and the tools around the edges. The release switch for graded
// generated questions (ungraded ones never reach students: src/lib/generator/gate.ts), the testing
// switch's state and
// the plans testers picked, seeing the app as someone else, health (failed emails and webhooks), and
// the older question and chat tools.
import type { Metadata } from "next";
import Link from "next/link";
import { adb, rows } from "@/lib/admin/portal/db";
import { GIVEN_UP, whoAndWhat, type GivenUp } from "@/lib/admin/portal/failed-emails";
import { adminPage } from "@/lib/admin/portal/guard";
import { gradedReadyCount, gradedShown } from "@/lib/generator/switch";
import { testerSwitchOn } from "@/lib/plans/tester";
import { loadJobs, type JobState } from "@/lib/observability/jobs";
import { loadWaiting } from "@/lib/admin/portal/waiting";
import { jobsHealth, wholeHealth } from "@/lib/admin/portal/health";
import { launchSetup } from "@/lib/admin/launch-setup";
import {
  Chip,
  Empty,
  Figure,
  Figures,
  Fold,
  Pane,
  Row,
  Rows,
  Two,
  show,
  ui,
  when,
} from "../_portal/ui";
import { First } from "../_portal/First";
import { AdminYou, FailedEmails, GradedRelease, ViewAs } from "./SettingsControls";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

/** A job's chip in Background jobs. */
const JOB_CHIP: Record<JobState, ["good" | "bad" | "warn", string]> = {
  good: ["good", "On track"],
  failed: ["bad", "Failing"],
  late: ["bad", "Stopped"],
  waiting: ["warn", "Not run yet"],
};

const TOOLS: Array<[string, string, string]> = [
  ["/studio", "Page Studio", "Every page, with notes and word changes"],
  ["/admin/moderation", "Chat moderation", "Flagged messages and paused students"],
  ["/admin/questions/preview", "Question preview", "Every question, as the quiz draws it"],
  ["/admin/questions/inspect", "Question inspector", "Problems found in questions, one at a time"],
  ["/admin/questions/review", "Imported questions", "Questions waiting after an import"],
  ["/admin/questions/import", "Import", "Add questions from a file"],
  ["/admin/jobs", "Uploaded files", "How far each uploaded file is"],
  ["/admin/pdf-pipeline/jobs", "Import runs", "What each run found and kept"],
  ["/admin/curriculum", "Curriculum", "Lessons, videos and questions by skill"],
];

export default async function SettingsPage() {
  await adminPage();
  const now = Date.now();
  // Whether each launch setting is set, never its value (src/lib/admin/launch-setup.ts). Each is
  // named here so the build inlines the two public keys, which the Worker does not hold at runtime.
  const setup = launchSetup({
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    ADMIN_NOTIFICATION_EMAIL: process.env.ADMIN_NOTIFICATION_EMAIL,
    CRON_SECRET: process.env.CRON_SECRET,
    SITE_PASSWORD: process.env.SITE_PASSWORD,
  });
  const [graded, ready, waiting, testers, emailsRead, hooksRead, switchRow, jobs] =
    await Promise.all([
      gradedShown(),
      gradedReadyCount().catch(() => null),
      loadWaiting(now),
      rows<{ user_id: string; plan_id: string; updated_at: string }>(
        adb()
          .from("tester_plans")
          .select("user_id, plan_id, updated_at")
          .order("updated_at", { ascending: false })
          .limit(50)
      ),
      adb()
        .from("failed_emails")
        .select(GIVEN_UP, { count: "exact" })
        .not("given_up_at", "is", null)
        .is("succeeded_at", null)
        .order("given_up_at", { ascending: false })
        .limit(20),
      adb()
        .from("webhook_events")
        .select("id, source, event_type, error_message, received_at", { count: "exact" })
        .not("error_message", "is", null)
        .eq("processed", false)
        .order("received_at", { ascending: false })
        .limit(20),
      adb()
        .from("admin_switches")
        .select("updated_at")
        .eq("key", "show_graded_generated")
        .maybeSingle(),
      loadJobs(now).catch((e) => {
        console.error("[admin/settings]", e);
        return null;
      }),
    ]);
  // the twenty newest are listed; the figures say how many there are, or a dash when unread
  const failedEmails = (emailsRead.data ?? []) as unknown as GivenUp[];
  const failedHooks = (hooksRead.data ?? []) as Array<{
    id: string;
    source: string;
    event_type: string;
    error_message: string | null;
    received_at: string;
  }>;
  const emailsFailed = emailsRead.error ? null : (emailsRead.count ?? 0);
  const hooksFailed = hooksRead.error ? null : (hooksRead.count ?? 0);
  const ran = jobsHealth(jobs);
  const health = wholeHealth(emailsFailed, hooksFailed, jobs);
  const names = new Map<string, string>();
  if (testers.length)
    for (const u of await rows<{
      clerk_id: string;
      first_name: string | null;
      email: string | null;
    }>(
      adb()
        .from("users")
        .select("clerk_id, first_name, email")
        .in(
          "clerk_id",
          testers.map((t) => t.user_id)
        )
    ))
      names.set(u.clerk_id, u.first_name || u.email || u.clerk_id);
  const changed = (switchRow.data as { updated_at?: string } | null)?.updated_at ?? null;

  return (
    <Two
      equal
      first={
        <>
          <AdminYou />
          <Pane title="Graded questions" action={<GradedRelease on={graded} ready={ready} />}>
            <Figures n={2}>
              <Figure
                label={graded ? "Students see" : "Ready"}
                value={ready === null ? "?" : show(ready)}
                note={ready === null ? "Could not be counted" : undefined}
              />
              <Figure
                label="For students"
                value={graded ? "On" : "Off"}
                tone={graded ? "good" : undefined}
                note={changed ? `Changed ${when(changed, now)}` : undefined}
              />
            </Figures>
            <p className={ui.note}>
              Generated questions that passed all three graders. Questions that were not graded
              never reach students.
            </p>
          </Pane>

          <div className={ui.cols}>
            <Pane title="Test plans">
              <p className={ui.note}>
                {testerSwitchOn()
                  ? "Staff and test accounts can try any plan, in the student portal's Settings. This stops by itself when the site's password is taken off."
                  : "Staff and test accounts can try any plan only while the site has a password. It has none now, so plans come only from payments, schools and tutors."}
              </p>
              {testers.length === 0 ? (
                <Empty title="No test plans">Plans that testers pick show here.</Empty>
              ) : (
                <Rows label="Tester plans">
                  {testers.map((t) => (
                    <Row
                      key={t.user_id}
                      title={names.get(t.user_id) ?? t.user_id}
                      end={<Chip>{t.plan_id}</Chip>}
                      detail={when(t.updated_at, now)}
                    />
                  ))}
                </Rows>
              )}
            </Pane>
            <Pane title="View as" id="view-as">
              <p className={ui.note}>
                Opens a portal on your own account, so it is empty, and what you press there is
                saved to your account. To see what a real person sees, open their page in{" "}
                <Link href="/admin/people">People</Link> and press &ldquo;See the app as
                them&rdquo;.
              </p>
              <ViewAs />
            </Pane>
          </div>
        </>
      }
      then={
        <>
          <Pane
            title="Launch setup"
            id="launch-setup"
            action={
              setup.some((r) => r.tone === "bad") ? (
                <Chip tone="bad">Not ready</Chip>
              ) : (
                <Chip tone="good">Ready</Chip>
              )
            }
          >
            <Rows label="What the live site needs set">
              {setup.map((r) => (
                <Row
                  key={r.label}
                  title={r.label}
                  detail={r.detail}
                  end={<Chip tone={r.tone}>{r.state}</Chip>}
                />
              ))}
            </Rows>
          </Pane>

          <Pane
            title="Health"
            id="health"
            action={health && <Chip tone={health.tone}>{health.words}</Chip>}
          >
            <Figures n={3}>
              <Figure
                label="Emails that failed every try"
                value={show(emailsFailed)}
                tone={emailsFailed === null ? undefined : emailsFailed ? "bad" : "good"}
              />
              <Figure
                label="Webhooks that failed"
                value={show(hooksFailed)}
                tone={hooksFailed === null ? undefined : hooksFailed ? "bad" : "good"}
              />
              <Figure
                label="Chat flags"
                value={show(waiting.chatFlags)}
                href="/admin/moderation"
                tone={waiting.chatFlags ? "warn" : undefined}
              />
            </Figures>
            <FailedEmails
              emails={failedEmails.map((e) => ({
                id: e.id,
                title: whoAndWhat(e),
                why: e.last_error,
                at: when(e.given_up_at, now),
              }))}
            />
            {!!emailsFailed && <First n={failedEmails.length} of={emailsFailed} />}
            {failedHooks.length > 0 && (
              <Rows label="Webhooks that failed">
                {failedHooks.map((h) => (
                  <Row
                    key={h.id}
                    title={`${h.source}: ${h.event_type}`}
                    detail={h.error_message ?? undefined}
                    end={
                      <>
                        <Chip tone="bad">Failed</Chip>
                        {when(h.received_at, now)}
                      </>
                    }
                  />
                ))}
              </Rows>
            )}
            {!!hooksFailed && <First n={failedHooks.length} of={hooksFailed} />}
          </Pane>

          <Pane
            title="Background jobs"
            id="jobs"
            action={ran && <Chip tone={ran.tone}>{ran.words}</Chip>}
          >
            {jobs ? (
              <Rows label="Background jobs">
                {jobs.map(({ id, name, often, run, state }) => (
                  <Row
                    key={id}
                    title={name}
                    detail={state === "failed" ? `${often}. ${run?.error ?? ""}` : often}
                    end={
                      <>
                        <Chip tone={JOB_CHIP[state][0]}>{JOB_CHIP[state][1]}</Chip>
                        {run ? when(run.ran_at, now) : null}
                      </>
                    }
                  />
                ))}
              </Rows>
            ) : (
              <Empty title="This did not load. Reload the page." />
            )}
          </Pane>

          <Fold title="Older tools" hint={show(TOOLS.length)}>
            <Rows label="Older tools">
              {TOOLS.map(([href, title, detail]) => (
                <Row key={href} href={href} title={title} detail={detail} />
              ))}
            </Rows>
          </Fold>
        </>
      }
    />
  );
}
