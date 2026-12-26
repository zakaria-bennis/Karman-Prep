"use client";

// A page of the admin portal that could not be drawn: the menu stays, and the page says so with a way
// to try again. A page older than the server (a deploy while it was open) reloads itself instead.
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { useSkewReload } from "@/lib/deploy/useSkewReload";

export default function AdminError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return useSkewReload(error, "page") ? null : <DidntLoad onRetry={retry} />;
}
