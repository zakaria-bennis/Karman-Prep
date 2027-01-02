// The helper invite rules against a real database: the LOCAL one only (docs/overnight/local-db.md).
// Skipped unless STUDIO_LOCAL_DB=1 and the database address is 127.0.0.1, so CI and the live
// database are never touched. Run: STUDIO_LOCAL_DB=1 npx vitest run src/lib/page-studio/access.local-db.test.ts
// It needs the local accounts local_helper_sara and local_helper_other (made up) and dev_seed_admin.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: null }) }));

function localEnv(): boolean {
  if (process.env.STUDIO_LOCAL_DB !== "1") return false;
  try {
    for (const line of readFileSync(".env.local", "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
    }
  } catch {
    return false;
  }
  return (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").startsWith("http://127.0.0.1");
}

const LOCAL = localEnv();

describe.skipIf(!LOCAL)("helper invite links (local database)", () => {
  it("are single use, 14 days, hash only, removable at once, and can't be guessed", async () => {
    const A = await import("./access");
    const { newToken } = await import("./token");
    const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.SUPABASE_SERVICE_ROLE_KEY as string
    );
    const id = async (c: string) =>
      (await db.from("users").select("id").eq("clerk_id", c).single()).data!.id as string;
    const sara = await id("local_helper_sara");
    const other = await id("local_helper_other");
    const admin = await id("dev_seed_admin");
    const results: [string, boolean][] = [];
    const check = (name: string, ok: boolean) => results.push([name, ok]);

    // a fresh link: open, then bound to Sara; Sara is a helper at once
    const t1 = newToken();
    const h1 = await A.createInvite(admin, "Sara", t1);
    const stored = (
      await db.from("page_studio_helpers").select("token_hash").eq("id", h1.id).single()
    ).data!.token_hash;
    check("only a hash is stored", stored !== t1 && /^[0-9a-f]{64}$/.test(stored));
    check("new link is open", (await A.inviteState(t1, sara)).state === "open");
    check("Sara claims it", await A.claimInvite(t1, sara));
    check("Sara is a helper now", Boolean(await A.activeHelperByUserId(sara)));
    check(
      "Sara opening it again goes straight in",
      (await A.inviteState(t1, sara)).state === "mine"
    );
    // reused: another account can't use it
    check(
      "reused link: shows as used to someone else",
      (await A.inviteState(t1, other)).state === "used"
    );
    check("reused link: someone else can't claim it", !(await A.claimInvite(t1, other)));
    check("the other account is not a helper", !(await A.activeHelperByUserId(other)));
    // guessed
    const guess = newToken();
    check("guessed link: unknown", (await A.inviteState(guess, other)).state === "unknown");
    check("guessed link: can't be claimed", !(await A.claimInvite(guess, other)));
    // removed: access ends at once, link dead
    check("remove", await A.removeHelper(h1.id));
    check("removed: Sara is no longer a helper", !(await A.activeHelperByUserId(sara)));
    check("removed: link says removed", (await A.inviteState(t1, sara)).state === "removed");
    // removed before use
    const t2 = newToken();
    const h2 = await A.createInvite(admin, "Sara", t2);
    await A.removeHelper(h2.id);
    check("removed before use: can't be claimed", !(await A.claimInvite(t2, other)));
    // made by somebody who is not an admin any more
    const t0 = newToken();
    const h0 = await A.createInvite(other, "Sara", t0);
    check(
      "its maker is no admin: link says removed",
      (await A.inviteState(t0, sara)).state === "removed"
    );
    // expired before use, and expired after use
    const t3 = newToken();
    const h3 = await A.createInvite(admin, "Sara", t3);
    await db
      .from("page_studio_helpers")
      .update({ expires_at: new Date(Date.now() - 1000).toISOString() })
      .eq("id", h3.id);
    check("expired link: says expired", (await A.inviteState(t3, other)).state === "expired");
    check("expired link: can't be claimed", !(await A.claimInvite(t3, other)));
    const t4 = newToken();
    const h4 = await A.createInvite(admin, "Sara", t4);
    await A.claimInvite(t4, other);
    check("other is a helper while live", Boolean(await A.activeHelperByUserId(other)));
    await db
      .from("page_studio_helpers")
      .update({ expires_at: new Date(Date.now() - 1000).toISOString() })
      .eq("id", h4.id);
    check("after 14 days: no longer a helper", !(await A.activeHelperByUserId(other)));
    check(
      "expires in 14 days",
      Math.abs(Date.parse(h1.expiresAt) - Date.now() - 14 * 864e5) < 60e3
    );
    // two accounts racing for one link: exactly one wins
    const t5 = newToken();
    const h5 = await A.createInvite(admin, "Sara", t5);
    const race = await Promise.all([A.claimInvite(t5, sara), A.claimInvite(t5, other)]);
    check("race: exactly one account gets the link", race.filter(Boolean).length === 1);
    // the founder's list: which account claimed a link, and when; live words of a removed helper
    const t6 = newToken();
    const h6 = await A.createInvite(admin, "Sara", t6);
    await A.claimInvite(t6, sara);
    const { data: word } = await db
      .from("site_word_overrides")
      .insert({
        section: 12,
        label: "headline",
        item: -1,
        part: -1,
        new_text: "Local check words",
        replaced_text: "x",
        code_text: "x",
        page_path: "/",
        author_id: sara,
        status: "live",
      })
      .select("id")
      .single();
    const row = (await A.listHelpers()).find((h) => h.id === h6.id);
    check("list: the claiming account's name", Boolean(row?.account?.name));
    check("list: the claiming account's email", Boolean(row?.account?.email?.includes("@")));
    check("list: when it was claimed", Boolean(row?.claimedAt));
    check("list: her live words", row?.liveWords.some((w) => w.id === word!.id) === true);
    await A.removeHelper(h6.id);
    const after = (await A.listHelpers()).find((h) => h.id === h6.id);
    check("removed with words live: still listed", Boolean(after?.removedAt));
    check("removed: her live words still listed", after?.liveWords.length === 1);
    check(
      "unclaimed link: no account",
      (await A.listHelpers()).find((h) => h.id === h3.id)?.account === null
    );
    await db.from("site_word_overrides").delete().eq("id", word!.id);
    check(
      "removed, no words live: gone from the list",
      !(await A.listHelpers()).some((h) => h.id === h6.id)
    );

    // a sample account linked to a real one is refused; the others are not
    const S = await import("./store");
    const parent = await id("dev_seed_parent");
    check("a sample on its own: viewable", !(await S.linkedToRealAccount(parent)));
    await db
      .from("parent_student_links")
      .insert({ parent_user_id: parent, student_user_id: other });
    check("a sample parent of a real account: refused", await S.linkedToRealAccount(parent));
    await db
      .from("parent_student_links")
      .delete()
      .eq("parent_user_id", parent)
      .eq("student_user_id", other);
    check("unlinked again: viewable", !(await S.linkedToRealAccount(parent)));
    check(
      "notes today counts",
      (await S.notesSince(sara, new Date(Date.now() - 864e5).toISOString())) >= 0
    );

    // "Take them off": one step until she has nothing live; another person's words underneath return
    {
      const L = await import("@/lib/live-words/store");
      const put = async (text: string, was: string, by: string) =>
        (
          await db.rpc("put_site_words_live", {
            p_section: 12,
            p_label: "headline",
            p_item: -1,
            p_part: -1,
            p_new_text: text,
            p_replaced_text: was,
            p_code_text: "Local written words",
            p_note_id: null,
            p_page_path: "/",
            p_author: by,
          })
        ).data as string;
      const mine = await put("Local founder words", "Local written words", admin);
      const s1 = await put("Local Sara one", "Local founder words", sara);
      const s2 = await put("Local Sara two", "Local Sara one", sara);
      check(
        "take off: both of her changes undone",
        (await L.takeOffAuthorWords(sara, admin)) === 2
      );
      const { data: rows } = await db
        .from("site_word_overrides")
        .select("id, status")
        .in("id", [mine, s1, s2]);
      const st = new Map((rows ?? []).map((r) => [r.id as string, r.status as string]));
      check("take off: the founder's words underneath are live again", st.get(mine) === "live");
      check("take off: nothing of hers is live", st.get(s1) !== "live" && st.get(s2) !== "live");
      await db.from("site_word_overrides").delete().in("id", [mine, s1, s2]);
    }

    // tidy: remove what this check made
    await db
      .from("page_studio_helpers")
      .delete()
      .in("id", [h0.id, h1.id, h2.id, h3.id, h4.id, h5.id, h6.id]);

    expect(results.filter(([, ok]) => !ok).map(([n]) => n)).toEqual([]);
    expect(results.length).toBeGreaterThan(15);
  });
});
