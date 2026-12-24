// @vitest-environment jsdom
import { PLACE_COUNT, PLACE_NAMES } from "@/lib/places/visit";
import { afterEach, beforeEach, expect, it } from "vitest";
import { themeBootstrapScript } from "./palettes";
import { deviceThemeBootstrapScript } from "./device-mode";
import {
  isAppPath,
  keepMode,
  keptMode,
  MODE_KEY,
  portalModeBootScript,
  savedModeScript,
  SITE_KEY,
} from "./portal-mode";

const original = window.matchMedia;
const root = document.documentElement;
const lightDevice = () => {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("light"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
};
/** the three head scripts, in the order app/layout.tsx runs them, on a page at `path` */
const boot = (path: string) => {
  window.history.replaceState(null, "", path);
  new Function(themeBootstrapScript())();
  new Function(deviceThemeBootstrapScript())();
  new Function(portalModeBootScript())();
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  root.removeAttribute("data-kp-visit");
  root.className = "dark";
  root.dataset.theme = "observatory";
  root.removeAttribute("data-kp-mode");
});
afterEach(() => {
  window.matchMedia = original;
  window.history.replaceState(null, "", "/");
});

it("tells the signed-in screens from the website", () => {
  for (const path of [
    "/dashboard/student",
    "/learn/exam",
    "/learn/exam/3",
    "/onboarding",
    "/tutor",
  ])
    expect(isAppPath(path)).toBe(true);
  for (const path of ["/", "/pricing", "/learning", "/dashboards", "/faq"])
    expect(isAppPath(path)).toBe(false);
});

it("is dark on a signed-in screen when nothing is kept, even on a light device", () => {
  lightDevice();
  boot("/learn/exam");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(root.classList.contains("dark")).toBe(true);
  expect(root.dataset.theme).toBe("observatory");
  expect(keptMode("/learn/exam")).toBe("dark");
});

it("keeps the portal's light choice on every signed-in screen, palette included", () => {
  keepMode(false);
  boot("/learn/exam/2");
  expect(root.getAttribute("data-kp-mode")).toBe("light");
  expect(root.classList.contains("dark")).toBe(false);
  expect(root.dataset.theme).toBe("ivory");
});

it("keeps the portal's dark choice over a light palette the device or the website picked", () => {
  lightDevice();
  localStorage.setItem("karman-theme:active", "ivory");
  keepMode(true);
  boot("/dashboard/student");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(root.classList.contains("dark")).toBe(true);
});

it("leaves the website to the device until a choice is kept, then follows the choice", () => {
  lightDevice();
  boot("/pricing");
  expect(root.hasAttribute("data-kp-mode")).toBe(false);
  expect(root.dataset.theme).toBe("ivory");
  expect(keptMode("/pricing")).toBeNull();

  localStorage.setItem(SITE_KEY, "dark");
  root.className = "dark";
  root.dataset.theme = "observatory";
  boot("/pricing");
  expect(root.hasAttribute("data-kp-mode")).toBe(false);
  expect(root.classList.contains("dark")).toBe(true);
});

it("never lets the website's light switch turn a signed-in screen light", () => {
  localStorage.setItem(SITE_KEY, "light");
  boot("/learn/practice/linear-equations");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(keptMode("/learn/practice/linear-equations")).toBe("dark");

  keepMode(true);
  localStorage.setItem(SITE_KEY, "light");
  boot("/learn/exam/2");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(keptMode("/pricing")).toBe("light");
});

it("copies the portal's choice to the website, which then follows the student", () => {
  keepMode(false);
  expect(localStorage.getItem(MODE_KEY)).toBe("light");
  expect(localStorage.getItem(SITE_KEY)).toBe("light");
  expect(keptMode("/pricing")).toBe("light");
});

it("marks Reduce motion before the first paint on a signed-in screen only", () => {
  localStorage.setItem("karman-motion", "still");
  boot("/learn/daily-ten");
  expect(root.hasAttribute("data-kp-still")).toBe(true);
  root.removeAttribute("data-kp-still");
  boot("/pricing");
  expect(root.hasAttribute("data-kp-still")).toBe(false);
});

// The student portal's own choice lives in the account. The student layout runs savedModeScript after the
// head scripts, so the loading frame (which wears data-kp-mode) and the portal agree from the first paint.
// It sets the page alone and writes nothing to this browser.
const studentPage = (accountDark: boolean, path = "/dashboard/student") => {
  boot(path);
  new Function(savedModeScript(accountDark))();
};
it("a new device: nothing kept in this browser, light in the account, the page is light first", () => {
  studentPage(false);
  expect(root.getAttribute("data-kp-mode")).toBe("light");
  expect(root.classList.contains("dark")).toBe(false);
  expect(localStorage.getItem(MODE_KEY)).toBeNull();
  expect(localStorage.getItem(SITE_KEY)).toBeNull();
});
it("a browser copy left dark by another device: the account's light wins before the first paint", () => {
  localStorage.setItem(MODE_KEY, "dark");
  studentPage(false);
  expect(root.getAttribute("data-kp-mode")).toBe("light");
});
it("a browser copy left light: the account's dark wins, palette included", () => {
  localStorage.setItem(MODE_KEY, "light");
  studentPage(true);
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
  expect(root.classList.contains("dark")).toBe(true);
  expect(root.dataset.theme).toBe("observatory");
});
it("an admin viewing as a light student keeps their own dark, and the website's", () => {
  localStorage.setItem(MODE_KEY, "dark");
  localStorage.setItem(SITE_KEY, "dark");
  studentPage(false);
  expect(localStorage.getItem(MODE_KEY)).toBe("dark");
  expect(localStorage.getItem(SITE_KEY)).toBe("dark");
  root.removeAttribute("data-kp-mode");
  boot("/admin");
  expect(root.getAttribute("data-kp-mode")).toBe("dark");
});
it("a parent after a student on one computer: the parent's portal keeps the parent's choice", () => {
  localStorage.setItem(MODE_KEY, "light");
  studentPage(true);
  root.removeAttribute("data-kp-mode");
  boot("/dashboard/parent");
  expect(root.getAttribute("data-kp-mode")).toBe("light");
});
it("?night=0 asks for light, as the portal does", () => {
  studentPage(true, "/dashboard/student?night=0");
  expect(root.getAttribute("data-kp-mode")).toBe("light");
});
it("a switch made in this tab is kept, so the next screen's head script already agrees", () => {
  studentPage(true);
  keepMode(false); // the portal's switch (useMode keeps it, and saves it to the account)
  root.removeAttribute("data-kp-mode");
  boot("/dashboard/student");
  expect(root.getAttribute("data-kp-mode")).toBe("light");
});

it("puts each visit to a signed-in screen in the next place, and keeps it through a reload", () => {
  lightDevice();
  const at = () => root.getAttribute("data-kp-visit");
  boot("/pricing");
  expect(at()).toBeNull();
  boot("/dashboard/student");
  expect(at()).toBe(String(1 % PLACE_COUNT));
  expect(root.style.getPropertyValue("--still-night-phone")).toContain(
    `/places/${PLACE_NAMES[1 % PLACE_COUNT]}/still-night-phone.webp`
  );
  boot("/learn/exam");
  expect(at()).toBe(String(1 % PLACE_COUNT));
  // a new tab, or the next day
  sessionStorage.clear();
  boot("/dashboard/student");
  expect(at()).toBe(String(2 % PLACE_COUNT));
  localStorage.setItem("karman-place", String(PLACE_COUNT - 1));
  sessionStorage.clear();
  boot("/dashboard/student");
  expect(at()).toBe("0");
});
