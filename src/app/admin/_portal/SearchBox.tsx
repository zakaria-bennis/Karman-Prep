"use client";

// A search field that filters the page as he types: it writes ?q= into the address (so a view can be
// kept or shared) a moment after typing stops.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SearchGlyph } from "./AdminPortal";
import ui from "./admin.module.css";

export default function SearchBox({ placeholder, label }: { placeholder: string; label: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  useEffect(() => {
    const t = window.setTimeout(() => {
      if ((params.get("q") ?? "") === q.trim()) return;
      const next = new URLSearchParams(params.toString());
      if (q.trim()) next.set("q", q.trim());
      else next.delete("q");
      // another list: it starts from its first ones again
      next.delete("show");
      router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
    }, 220);
    return () => window.clearTimeout(t);
  }, [q, params, path, router]);
  return (
    <label className={ui.search}>
      <SearchGlyph />
      <input
        className={ui.input}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        spellCheck={false}
      />
    </label>
  );
}
