"use server";

// The page behind the button in an applicant's emails (/teach/next): where they stand, and the time they choose. The
// sealed link opens it, and nothing in it can be changed but the one time.
import { bookSchema, pageSchema } from "@/lib/apply/schema";
import { sentOf, type Sent } from "@/lib/apply/kept";
import { book, type Round } from "@/lib/apply/rounds";
import { getApplication, type Application } from "@/lib/apply/store";
import { pageToken, readPageToken } from "@/lib/apply/token";
import { dayText, timeText, zoneOr } from "@/lib/apply/when";
import { sendOnce } from "@/lib/mail/again";
import { applicationBooked } from "@/lib/mail/tutor";
import { appUrl, later, tellFounder } from "@/lib/reserve/notify";
import { actionIp, withinLimit } from "@/lib/security/rate-limit";

type No = { ok: false; why: "many" | "gone" | "server" };
const no = (why: No["why"]): No => ({ ok: false, why });
const failed = (e: unknown): No => {
  console.error("[teach/next]", e instanceof Error ? e.message : e);
  return no("server");
};

export async function whereIStand(input: unknown): Promise<{ ok: true; sent: Sent } | No> {
  const v = pageSchema.safeParse(input);
  const id = v.success && readPageToken(v.data.token);
  if (!id) return no("gone");
  try {
    if (!(await withinLimit("ai", await actionIp()))) return no("many");
    const app = await getApplication(id);
    const sent = app && sentOf(app);
    return sent ? { ok: true, sent } : no("gone");
  } catch (e) {
    return failed(e);
  }
}

/** `taken`: the time is not one of his any more, so the page shows the ones that are. */
export async function bookTime(
  input: unknown
): Promise<{ ok: true; sent: Sent; taken: boolean } | No> {
  const v = bookSchema.safeParse(input);
  const id = v.success && readPageToken(v.data.token);
  if (!v.success || !id) return no("gone");
  try {
    if (!(await withinLimit("form", await actionIp()))) return no("many");
    const was = await getApplication(id);
    if (!was || (was.status !== "call" && was.status !== "exam")) {
      const sent = was && sentOf(was);
      return sent ? { ok: true, sent, taken: true } : no("gone");
    }
    const round: Round = was.status;
    const got = await book(id, round, v.data.at);
    if (typeof got === "string") {
      const now = await getApplication(id);
      const sent = now && sentOf(now);
      return sent ? { ok: true, sent, taken: true } : no("gone");
    }
    await later(() => tell(got.app, round));
    return { ok: true, sent: sentOf(got.app)!, taken: false };
  } catch (e) {
    return failed(e);
  }
}

/** Both of them, once for each time that is booked. */
async function tell(a: Application, round: Round) {
  const at = a[`${round}_at`]!;
  const zone = zoneOr(a.zone);
  const what = round === "call" ? "teaching call" : "exam";
  const first = await sendOnce({
    id: `tutor/application-${round}-booked`,
    key: `application:${a.id}:${round}:${at}`,
    userId: null,
    to: a.email,
    mail: applicationBooked({
      first: a.first_name,
      round,
      day: dayText(at, zone),
      time: timeText(at, zone, true),
      join: a[`${round}_join`]!,
      url: `${appUrl()}/teach/next#${pageToken(a.id)}`,
    }),
  }).catch((e: unknown) => {
    console.error("[teach/next] email", e instanceof Error ? e.message : e);
    return true;
  });
  if (!first) return;
  const ours = "America/New_York";
  await tellFounder(
    `${a.name} booked a time for the ${what}`,
    [
      `${dayText(at, ours)}, ${timeText(at, ours, true)}`,
      `For them it is ${timeText(at, zone, true)}.`,
      `Join: ${a[`${round}_join`]}`,
      "",
      `Their application: ${appUrl()}/admin/applications/${a.id}`,
    ],
    a.email
  );
}
