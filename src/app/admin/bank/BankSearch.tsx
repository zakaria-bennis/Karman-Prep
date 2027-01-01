"use client";

// Find a question: what he types is looked up from the page itself, and kept in the address (?q=) so a search can be
// kept or come back to. When it does not go through the page stays, the words stay, and it says so.
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import MathText from "@/components/learn/MathText";
import type { SearchFound } from "@/lib/admin/bank";
import { spoken } from "@/lib/school/say-math";
import { SearchGlyph } from "../_portal/AdminPortal";
import { Chip, Empty, Row, Rows, ui } from "../_portal/ui";
import { findQuestions } from "./search-actions";
import t from "./bank.module.css";

const STEP = 50;

export default function BankSearch({
  q: asked,
  found: first,
  most,
}: {
  q: string;
  /** What the page read for the address it was opened at. */
  found: SearchFound | "failed" | null;
  /** The most one search lists. */
  most: number;
}) {
  const path = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? asked);
  const [search, setSearch] = useState(first);
  const [wait, setWait] = useState(false);
  /** The words on show, and the newest thing asked for: an answer to an older one is not drawn. */
  const shown = useRef(asked);
  const latest = useRef(0);

  async function look(words: string, n: number) {
    const mine = ++latest.current;
    setWait(true);
    const got = await findQuestions({ q: words, first: n }).catch(() => null);
    if (mine !== latest.current) return;
    setWait(false);
    shown.current = words;
    setSearch(got ?? "failed");
  }

  useEffect(() => {
    const words = q.trim();
    if (words === shown.current) {
      // typed back to what is on show: an answer still on its way is not wanted
      latest.current++;
      setWait(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      if (words) next.set("q", words);
      else next.delete("q");
      window.history.replaceState(null, "", `${path}${next.size ? `?${next}` : ""}`);
      if (words) return void look(words, STEP);
      latest.current++;
      shown.current = "";
      setWait(false);
      setSearch(null);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [q, path]);

  const hits = search && search !== "failed" ? search.hits : [];
  return (
    <>
      <label className={ui.search}>
        <SearchGlyph />
        <input
          className={ui.input}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Words from the question, in any order, or its id"
          aria-label="Search questions"
          aria-busy={wait}
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <div role="status">
        {search === "failed" ? (
          <Empty title="The search did not go through">
            <button
              type="button"
              className={ui.btn}
              data-kind="small"
              disabled={wait}
              onClick={() => void look(q.trim(), STEP)}
            >
              Try again
            </button>
          </Empty>
        ) : search?.short ? (
          <Empty title="Type at least two letters" />
        ) : search && !hits.length ? (
          <Empty title="No question matches">
            Try fewer words, or the first characters of its id.
          </Empty>
        ) : search ? (
          <p className={ui.note}>
            {search.more
              ? `The first ${hits.length}. More words find fewer.`
              : `${hits.length} found`}
          </p>
        ) : null}
      </div>
      {hits.length > 0 && (
        <Rows label="Questions found">
          {hits.map((h) => (
            <Row
              key={h.id}
              href={`/admin/bank/${h.id}`}
              say={h.stem ? spoken(h.stem) : undefined}
              title={
                h.stem ? (
                  <span className={t.stem}>
                    <MathText text={h.stem} />
                  </span>
                ) : (
                  "No text"
                )
              }
              detail={[h.skill, h.level ? `Level ${h.level}` : null].filter(Boolean).join(", ")}
              end={h.archived ? <Chip>Archived</Chip> : undefined}
            />
          ))}
        </Rows>
      )}
      {search !== "failed" && search?.more && hits.length < most && (
        <div className={ui.actions}>
          <button
            type="button"
            className={ui.btn}
            data-kind="small"
            disabled={wait}
            onClick={() => void look(q.trim(), Math.min(most, hits.length + STEP))}
          >
            {wait ? "Reading…" : `Show ${STEP} more`}
          </button>
        </div>
      )}
    </>
  );
}
