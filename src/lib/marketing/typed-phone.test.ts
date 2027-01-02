// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { dialPhone, formatPhone, okPhone } from "./lead-rules";
import { tidyPhone } from "./typed-phone";

let field: HTMLInputElement;
beforeEach(() => {
  document.body.innerHTML = '<input type="tel" />';
  field = document.querySelector("input")!;
  field.focus();
});

/** One press as a browser makes it: it changes the text at the cursor, then the field is tidied. */
function press(key: string) {
  const { value } = field;
  let [from, to] = [field.selectionStart!, field.selectionEnd!];
  const inputType =
    key === "Backspace"
      ? "deleteContentBackward"
      : key === "Delete"
        ? "deleteContentForward"
        : key.length > 1
          ? "insertFromPaste"
          : "insertText";
  if (from === to && key === "Backspace") from = Math.max(0, from - 1);
  if (from === to && key === "Delete") to++;
  const put = inputType.startsWith("delete") ? "" : key;
  field.value = value.slice(0, from) + put + value.slice(to);
  field.setSelectionRange(from + put.length, from + put.length);
  tidyPhone(field, new InputEvent("input", { inputType }));
}
const type = (text: string) => [...text].forEach(press);
const cursor = (at: number) => field.setSelectionRange(at, at);
/** What the field shows, with | where the cursor is. */
const shown = () =>
  `${field.value.slice(0, field.selectionStart!)}|${field.value.slice(field.selectionStart!)}`;

describe("a phone number as it is typed", () => {
  it("is set out digit by digit, and an eleventh digit changes nothing", () => {
    type("512");
    expect(shown()).toBe("512|");
    type("5");
    expect(shown()).toBe("(512) 5|");
    type("550142");
    expect(shown()).toBe("(512) 555-0142|");
    type("9");
    expect(shown()).toBe("(512) 555-0142|");
  });

  it("is deleted from the end to nothing, one digit a press", () => {
    type("5125550142");
    for (let left = 9; left >= 0; left--) {
      press("Backspace");
      expect(field.value.replace(/\D/g, "")).toHaveLength(left);
    }
    expect(field.value).toBe("");
  });

  it("is deleted over its marks from any place, both ways", () => {
    type("5125550142");
    cursor(10); // behind the dash
    press("Backspace");
    expect(shown()).toBe("(512) 55|0-142");
    cursor(6); // behind the space
    press("Backspace");
    expect(shown()).toBe("(51|5) 501-42");
    cursor(4); // before the bracket
    press("Delete");
    expect(shown()).toBe("(515|) 014-2");
    cursor(0);
    press("Delete");
    expect(field.value).toBe("(150) 142");
  });

  it("keeps the cursor where a digit is changed", () => {
    type("5125550142");
    cursor(3);
    press("Backspace");
    expect(shown()).toBe("(5|25) 550-142");
    press("7");
    expect(shown()).toBe("(57|2) 555-0142");
  });

  it("takes a number pasted or filled in by the phone, with or without the American 1", () => {
    for (const given of [
      "+1 512 555 0142",
      "+1 (512) 555-0142",
      "15125550142",
      "1-512-555-0142",
      "512.555.0142",
      " 512 555 0142 ",
    ]) {
      field.value = "";
      press(given);
      expect(shown(), given).toBe("(512) 555-0142|");
    }
    field.value = "";
    type("+15125550142");
    expect(shown()).toBe("(512) 555-0142|");
  });

  it("leaves a number abroad its + and all its digits", () => {
    type("+442079460958");
    expect(shown()).toBe("+442079460958|");
    cursor(3);
    press("Backspace");
    expect(shown()).toBe("+4|2079460958");
  });

  it("is a number the server takes and dials", () => {
    expect(okPhone(formatPhone("+1 512 555 0142"))).toBe(true);
    for (const real of ["+44 20 7946 0958", "+1 (512) 555-0142", "(512) 555-0142"])
      expect(okPhone(real), real).toBe(true);
    for (const made of [
      "0000000000",
      "1111111111",
      "(123) 456-7890",
      "012 345 6789",
      "+10000000000",
    ])
      expect(okPhone(made), made).toBe(false);
    expect(dialPhone(formatPhone("+1 512 555 0142"))).toBe("+15125550142");
    expect(dialPhone(formatPhone("+44 20 7946 0958"))).toBe("+442079460958");
  });
});
