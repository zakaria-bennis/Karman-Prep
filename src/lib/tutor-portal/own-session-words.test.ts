// Who the tutor still has to tell, for each way the emails can be switched.
import { expect, it } from "vitest";
import { hearsLine } from "./own-session-words";

it("says who gets the email, and who the tutor has to tell", () => {
  const say = (student: boolean, parents: "sent" | "none" | "off") =>
    hearsLine({ student, parents }, "Leo");
  expect(say(true, "sent")).toBe("Leo and the parents get an email about it.");
  expect(say(false, "off")).toBe(
    "We don't email Leo or the parents about it, so tell them yourself."
  );
  expect(say(false, "none")).toBe(say(false, "off"));
  expect(say(false, "sent")).toContain("so tell Leo yourself.");
  expect(say(true, "none")).toContain("No parents' email is saved, so tell the parents yourself.");
  expect(say(true, "off")).toContain("The parents don't, so tell the parents yourself.");
});
