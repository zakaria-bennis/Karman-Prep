// ============================================================
// E2E — the admin portal's Leads (/admin/leads) and a contact's card (/admin/crm/[id]).
//
// Runs as dev_seed_admin (playwright.config.ts) against the
// seed:dev personas. Opens Leads at the Enrolled stage,
// opens the Mid Student persona (a live Pro subscription, so the
// card sits in Enrolled) and adds a note, which must still be
// there after a reload. The note is deleted at the end so the
// test can run again on the same database.
// ============================================================

import { expect, test } from "@playwright/test";

test.describe("admin CRM", () => {
  test("leads by stage, contact page and a saved note", async ({ page }) => {
    await page.goto("/admin/leads?stage=enrolled&q=dev-seed-mid");
    await expect(page.getByRole("heading", { name: "Leads", exact: true }).first()).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Stage" })).toBeVisible();
    const enrolled = page.getByRole("list", { name: "Contacts" });

    // ── Open a contact from its card ──────────────────────
    const card = enrolled.getByRole("link", { name: /^Mid Student/ });
    await expect(card).toBeVisible();
    await card.click();
    await expect(page).toHaveURL(/\/admin\/crm\/u-[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: "Mid Student" }).first()).toBeVisible();
    await expect(page.getByRole("group", { name: "Stage" })).toBeVisible();

    // ── Add a note; it is saved, so it survives a reload ──
    const text = `E2E note ${Date.now()}`;
    await page.getByLabel("New note").fill(text);
    await page.getByRole("button", { name: "Save note" }).click();
    // the card's timeline tells of it too; the note itself is the one that can be deleted
    const note = page
      .getByRole("listitem")
      .filter({ hasText: text, has: page.getByRole("button") });
    await expect(note).toBeVisible();
    await expect(page.getByLabel("New note")).toHaveValue("");

    await page.reload();
    await expect(note).toBeVisible();

    // ── Clean up ──────────────────────────────────────────
    await note.getByRole("button", { name: "Delete" }).click();
    // a second press at once is taken for a double press and does nothing, so it is pressed again
    await expect(async () => {
      await note.getByRole("button", { name: "Delete it?" }).click({ timeout: 1000 });
      await expect(note).toHaveCount(0, { timeout: 2000 });
    }).toPass();
  });
});
