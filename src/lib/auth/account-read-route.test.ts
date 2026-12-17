// A route whose account could not be read answers 503 with its screen's own failure body.
import { expect, it } from "vitest";
import { AccountReadError } from "./account-read";
import { unlessAccountUnread } from "./account-read-route";

it("the route's own answer when the account is read", async () => {
  const res = await unlessAccountUnread(async () => new Response("ok"), { error: "Not sent." });
  expect(await res.text()).toBe("ok");
});

it("503 with the screen's failure body when it could not be read", async () => {
  const res = await unlessAccountUnread(
    async () => {
      throw new AccountReadError({ message: "fetch failed" });
    },
    { error: "Not sent." }
  );
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ error: "Not sent." });
});

it("any other failure is left as it was", async () => {
  await expect(
    unlessAccountUnread(async () => {
      throw new Error("other");
    }, {})
  ).rejects.toThrow("other");
});
