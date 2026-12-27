"use client";
// What stands in a sentence's blank while an explanation reads it with a choice put in (MathText draws the
// blank; the quiz's panes say what goes there).
import { createContext } from "react";

export type BlankFill = { text: string; tone: "good" | "bad" } | null;
export const BlankFillContext = createContext<BlankFill>(null);
