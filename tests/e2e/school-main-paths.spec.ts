// The school portal's main paths, on a laptop, an iPad and a phone: a class is made, a student joins it with its code,
// gets homework and is taken out again, and the class closes only once it is asked. It makes its own school with its
// own people and deletes them at the end, and runs only against a local database.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(URL);

const SIZES = [
  ["laptop", { viewport: { width: 1440, height: 900 } }],
  ["iPad", { viewport: { width: 820, height: 1180 }, hasTouch: true }],
  ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
] as const;

/** A route's first compile under `next dev`. */
const FIRST = { timeout: 75_000 };
const PEOPLE = {
  e2e_school_teacher: ["tutor", "Paula", "Stone"],
  e2e_school_other: ["tutor", "Omar", "Reed"],
  e2e_school_student: ["student", "Kai", "Moreno"],
} as const;
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const LAST_DAY = inDays(30);

test.describe("school main paths", () => {
  test.skip(!LOCAL || !SERVICE, "runs only on the E2E job's local Supabase stack");
  const db = () => createClient(URL, SERVICE, { auth: { persistSession: false } });
  let schoolId = "";

  const clean = async () => {
    await db().from("schools").delete().eq("name", "E2E Main Paths High");
    // Pro is kept by sign-in id: an earlier run's would outlive the account
    await db().from("plan_grants").delete().in("user_id", Object.keys(PEOPLE));
    await db().from("users").delete().in("clerk_id", Object.keys(PEOPLE));
  };
  test.beforeAll(async () => {
    await clean();
    const { data: users, error } = await db()
      .from("users")
      .insert(
        Object.entries(PEOPLE).map(([clerk_id, [role, first_name, last_name]]) => ({
          clerk_id,
          role,
          first_name,
          last_name,
          email: `${clerk_id}@karman.local`,
        }))
      )
      .select("id, clerk_id");
    expect(error).toBeNull();
    const id = (clerk: string) => users!.find((u) => u.clerk_id === clerk)!.id as string;
    const school = await db()
      .from("schools")
      .insert({ name: "E2E Main Paths High", free_until: LAST_DAY })
      .select("id")
      .single();
    expect(school.error).toBeNull();
    schoolId = school.data!.id as string;
    const members = await db()
      .from("school_members")
      .insert(
        ["e2e_school_teacher", "e2e_school_other"].map((who) => ({
          school_id: schoolId,
          user_id: id(who),
          role: "teacher",
        }))
      );
    expect(members.error).toBeNull();
    // past the portal's welcome, which covers Today
    const settings = await db()
      .from("student_settings")
      .insert({ user_id: id("e2e_school_student"), welcomed_at: new Date().toISOString() });
    expect(settings.error).toBeNull();
  });
  test.afterAll(clean);

  const as = async (browser: Browser, who: string, use: object, baseURL: string): Promise<Page> => {
    const context = await browser.newContext({ ...use, baseURL, reducedMotion: "reduce" });
    await context.addCookies([{ name: "kp-dev-as", value: who, url: baseURL }]);
    return context.newPage();
  };
  const sideways = (page: Page) =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  for (const [size, use] of SIZES) {
    test(`a class from its first student to its close, ${size}`, async ({ browser, baseURL }) => {
      const at = baseURL!;
      const name = `E2E ${size}`;
      const teacher = await as(browser, "e2e_school_teacher", use, at);
      await teacher.goto("/school/classes");
      await teacher.getByRole("button", { name: "New class" }).first().click(FIRST);
      const making = teacher.getByRole("dialog");
      await making.getByRole("textbox").first().fill(name);
      await making.getByRole("button", { name: /^(Make|Create)/ }).click();
      await expect(teacher.getByText(name).first()).toBeVisible(FIRST);
      const { data: cls } = await db()
        .from("school_classes")
        .select("id, join_code")
        .eq("school_id", schoolId)
        .eq("name", name)
        .single();
      const address = `/school/classes/${cls!.id}`;

      await test.step("a student joins with the code", async () => {
        const student = await as(browser, "e2e_school_student", use, at);
        await student.goto(`/join/class?code=${cls!.join_code}`);
        const code = student.getByLabel("Class code");
        await expect(code).toHaveValue(cls!.join_code, FIRST);
        await code.press("Enter");
        await expect(student.getByText(`You joined ${name}`)).toBeVisible(FIRST);
        await student.context().close();
      });

      await test.step("the Assign box keeps its size, and a day after the license says so", async () => {
        await teacher.goto(address);
        const opener = teacher.getByRole("button", { name: /^Assign/ }).first();
        await expect(opener).toBeVisible(FIRST);
        await opener.focus();
        await teacher.keyboard.press("Enter");
        const box = teacher.getByRole("dialog", { name: "Assign" });
        await expect(box).toBeVisible();
        const top = async () => Math.round((await box.boundingBox())!.y);
        const before = await top();
        for (const kind of ["Area quiz", "Test", "Skill"]) {
          await box.getByRole("button", { name: kind, exact: true }).click();
          if (size !== "phone") expect(await top()).toBe(before);
        }
        await box.getByLabel("Another day").fill(inDays(40));
        await expect(box.getByText(/after your school's last day, \w/)).toBeVisible();
        await box.getByLabel("Another day").fill(inDays(5));
        await expect(box.getByText(/after your school's last day/)).toHaveCount(0);
        // a skill the seed has questions in: with none, the box rightly stays open and says so
        await box.getByText("Linear functions", { exact: true }).first().click();
        await box.getByRole("button", { name: /^Assign to 1, due/ }).click();
        await expect(box).toBeHidden(FIRST);
        expect(await sideways(teacher)).toBe(0);
      });

      await test.step("another teacher's class is not to be seen", async () => {
        const other = await as(browser, "e2e_school_other", use, at);
        for (const path of [address, `/school/report/${cls!.id}`, `/school/board/${cls!.id}`]) {
          await other.goto(path);
          await expect(other.getByText("Kai Moreno")).toHaveCount(0);
          await expect(other.getByText(name)).toHaveCount(0);
        }
        await other.context().close();
      });

      await test.step("the printed report fits", async () => {
        await teacher.goto(`/school/report/${cls!.id}`);
        await expect(teacher.getByRole("heading", { name })).toBeVisible(FIRST);
        expect(await sideways(teacher)).toBe(0);
      });

      await test.step("taken out, the class has a new code, and the student is told the truth", async () => {
        await teacher.goto(address);
        await teacher
          .getByRole("button", { name: /Kai Moreno/ })
          .first()
          .click(FIRST);
        await teacher
          .getByRole("button", { name: /^Remove/ })
          .first()
          .click();
        await teacher.getByRole("button", { name: "Remove", exact: true }).last().click();
        await expect(
          teacher.getByText(new RegExp(`Kai Moreno is out of ${name}\\. The class's new code is`))
        ).toBeVisible(FIRST);
        const student = await as(browser, "e2e_school_student", use, at);
        await student.goto("/dashboard/student");
        await expect(
          student.getByRole("heading", { name: "You are no longer in a class at your school" })
        ).toBeVisible(FIRST);
        await student.context().close();
      });

      await test.step("closing asks first", async () => {
        await teacher.goto(address);
        await teacher.getByRole("button", { name: "Settings" }).click(FIRST);
        await teacher.getByRole("button", { name: /^Close the class|^Close class/ }).dblclick();
        const still = async () =>
          (await db().from("school_classes").select("archived_at").eq("id", cls!.id).single()).data!
            .archived_at;
        expect(await still()).toBeNull();
      });
      await teacher.context().close();
    });
  }
});
