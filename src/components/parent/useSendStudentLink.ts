"use client";
/*
 * A link one family member sends another: a parent's invite to their student, and a student's link for a
 * parent to pay. The server makes it, then the phone's share sheet opens (Messages, mail), or, where there is none,
 * the link is copied. Some browsers refuse to share or copy after waiting on the server, because
 * the tap is no longer "fresh"; then the link is shown with a button that sends it on a new tap.
 */
import { useState } from "react";
import { makeStudentInviteAction } from "@/app/dashboard/parent/invite-actions";

export type SendState =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "sent" }
  | { kind: "copied" }
  /** Made, but not yet sent: show the link and a button that sends it. */
  | { kind: "ready"; url: string }
  | { kind: "error"; text: string };

async function shareOrCopy(message: string, url: string): Promise<"sent" | "copied"> {
  if (typeof navigator.share === "function") {
    await navigator.share({ text: message, url });
    return "sent";
  }
  await navigator.clipboard.writeText(`${message} ${url}`);
  return "copied";
}

/** `name`: who a parent says it is for, for the links that ask. */
type Make = (name: string) => Promise<{ ok: true; path: string } | { ok: false; error: string }>;

/** A parent's invite to their student. */
export const useSendStudentLink = (message: string) =>
  useSendLink(makeStudentInviteAction, message);

export function useSendLink(make: Make, message: string) {
  const [state, setState] = useState<SendState>({ kind: "idle" });

  /** True once it was shared or copied. */
  async function send(name = ""): Promise<boolean> {
    if (state.kind === "busy") return false;
    if (state.kind === "ready") return sendAgain(state.url);
    setState({ kind: "busy" });
    const made = await make(name).catch(() => null);
    if (!made || !made.ok) {
      setState({ kind: "error", text: made?.error ?? "The link didn't save. Try again." });
      return false;
    }
    const url = `${window.location.origin}${made.path}`;
    return sendAgain(url);
  }

  async function sendAgain(url: string): Promise<boolean> {
    try {
      setState({ kind: await shareOrCopy(message, url) });
      return true;
    } catch {
      // the share sheet was closed, or this browser wants a fresh tap: the link is kept on screen
      setState({ kind: "ready", url });
      return false;
    }
  }

  return { state, send };
}
