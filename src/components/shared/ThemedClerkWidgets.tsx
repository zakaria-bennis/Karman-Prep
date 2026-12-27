"use client";

import type { ComponentProps } from "react";
import { SignIn, SignUp } from "@clerk/nextjs";
import { useTheme } from "./ThemeProvider";
import { clerkAppearanceForTheme } from "@/lib/clerkAppearance";

export function ThemedSignIn(props: ComponentProps<typeof SignIn>) {
  const { palette } = useTheme();
  return <SignIn {...props} appearance={clerkAppearanceForTheme(palette)} />;
}
export function ThemedSignUp(props: ComponentProps<typeof SignUp>) {
  const { palette } = useTheme();
  return <SignUp {...props} appearance={clerkAppearanceForTheme(palette)} />;
}
