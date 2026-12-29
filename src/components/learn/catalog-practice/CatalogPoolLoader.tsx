"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { actionCatalogPracticePreview } from "@/app/learn/catalog-actions";
import { PREVIEW_PAGE, placePage, type CatalogPreviewPage } from "@/lib/catalog-practice/preview";
import CatalogPoolPreview from "./CatalogPoolPreview";

type Props = {
  skillId: string;
  /** The page's first slice, streamed from the server (it is not awaited before the page shows). */
  preview: Promise<CatalogPreviewPage>;
  onReload: () => void;
  navigation: { index: number; onChange: (index: number) => void };
  /** Told once the first slice is here (the count, or why the pool could not be read). */
  onLoaded: (page: CatalogPreviewPage) => void;
};

// each first slice (a new one comes with every refresh) starts its browser afresh
const slices = new WeakMap<CatalogPreviewPage, number>();
let sliceCount = 0;
function sliceKey(page: CatalogPreviewPage): number {
  let key = slices.get(page);
  if (key === undefined) {
    key = ++sliceCount;
    slices.set(page, key);
  }
  return key;
}

/** The practice page's preview: waits for the streamed first slice, then fetches the rest a page at
 *  a time as the student browses to it (src/lib/catalog-practice/preview.ts). */
export default function CatalogPoolLoader({ preview, ...rest }: Props) {
  const first = use(preview);
  return <PoolBrowser key={sliceKey(first)} first={first} {...rest} />;
}

function PoolBrowser({
  skillId,
  first,
  onReload,
  navigation,
  onLoaded,
}: Omit<Props, "preview"> & { first: CatalogPreviewPage }) {
  const [questions, setQuestions] = useState(() => placePage([], first));
  const [total, setTotal] = useState(first.total);
  const [failed, setFailed] = useState(false);
  // positions already asked for, as [from, to) ranges, so a position is fetched once
  const asked = useRef<[number, number][]>([]);
  useEffect(() => onLoaded(first), [first, onLoaded]);
  const need = useCallback(
    (index: number) => {
      if (asked.current.some(([from, to]) => index >= from && index < to)) return;
      const range: [number, number] = [index, index + PREVIEW_PAGE];
      asked.current.push(range);
      actionCatalogPracticePreview({ skillId }, index).then(
        (page) => {
          setQuestions((known) => placePage(known, page));
          setTotal(page.total);
        },
        () => {
          asked.current = asked.current.filter((asking) => asking !== range);
          setFailed(true);
        }
      );
    },
    [skillId]
  );
  return (
    <CatalogPoolPreview
      questions={questions}
      total={total}
      open={first.open}
      onReload={onReload}
      navigation={navigation}
      onNeed={need}
      loadFailed={failed}
    />
  );
}
