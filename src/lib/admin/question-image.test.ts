import { describe, expect, it } from "vitest";
import { assertQuestionImage } from "./question-image";

/** The one check both admin image uploads use (a new question image and the Inspector's
 *  replacement): only plain image types, 10 MB at most, and a missing type is not taken as PNG. */
describe("a question image an admin uploads", () => {
  it.each(["image/png", "image/jpeg", "image/gif", "image/webp"])("takes %s", (type) => {
    expect(() => assertQuestionImage({ type, size: 1024 })).not.toThrow();
  });

  it.each(["image/svg+xml", "text/html", "application/pdf", ""])("refuses %j", (type) => {
    expect(() => assertQuestionImage({ type, size: 1024 })).toThrow(
      "Use a PNG, JPEG, GIF or WebP image"
    );
  });

  it("refuses a file over 10 MB, and takes one of exactly 10 MB", () => {
    const tenMb = 10 * 1024 * 1024;
    expect(() => assertQuestionImage({ type: "image/png", size: tenMb })).not.toThrow();
    expect(() => assertQuestionImage({ type: "image/png", size: tenMb + 1 })).toThrow(
      "Images must be 10 MB or smaller"
    );
  });
});
