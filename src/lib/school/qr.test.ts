import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { qr, qrPath } from "./qr";

const LINK = "https://karmanprep.com/join/class?code=RVP2KM";
const said = (text: string) =>
  createHash("sha256")
    .update(
      qr(text)!
        .map((row) => row.map(Number).join(""))
        .join("\n")
    )
    .digest("hex")
    .slice(0, 16);

describe("the join link as a QR code", () => {
  it("has its three corners and is the smallest size that holds the link", () => {
    const code = qr(LINK)!;
    expect(code).toHaveLength(33); // version 4
    const corner = [0, 1, 2, 3, 4, 5, 6].map((r) => code[r].slice(0, 7).map(Number).join(""));
    expect(corner).toEqual([
      "1111111",
      "1000001",
      "1011101",
      "1011101",
      "1011101",
      "1000001",
      "1111111",
    ]);
    expect(qrPath(code).startsWith("M0 0h1v1h-1z")).toBe(true);
  });

  // read back by a QR reader (jsQR) in every size from 3 to 98 letters when it was written; the exact
  // squares are kept, so a change to the encoder cannot pass unread
  it("draws the same squares a reader read", () => {
    expect(said(LINK)).toBe("3e29328831180666");
    expect(said("HI")).toBe("c5eab2c2fe1a4e59");
  });

  it("is nothing for a text too long for it", () => {
    expect(qr("x".repeat(107))).toBeNull();
  });
});
