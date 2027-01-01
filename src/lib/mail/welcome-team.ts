import "server-only";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";
import { postNow } from "./post";
import { welcomeKarmanTutor } from "./tutor";

/** Their first email as one of Karman's tutors: once, and only while its switch is on. */
export async function welcomeTeam(userId: string): Promise<void> {
  const { data } = await untypedAdmin()
    .from("users")
    .select("email, first_name")
    .eq("id", userId)
    .single();
  if (!data) return;
  await postNow({
    id: "tutor/welcome-team",
    about: "role",
    userId,
    to: data.email,
    mail: welcomeKarmanTutor({ first: data.first_name ?? "tutor", url: `${appUrl()}/tutor` }),
  });
}
