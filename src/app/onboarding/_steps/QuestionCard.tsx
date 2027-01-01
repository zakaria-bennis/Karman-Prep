import type { CSSProperties, ReactNode, Ref } from "react";
import { NEEDS_CODE } from "@/lib/perf/early-forms";

/** What holds a question: a form, so Enter goes on. The last screen is none: the free call opens over it with a form
 *  of its own, and a browser swallows what a form inside a form sends ("Schedule my call" did nothing, 2027-01-01). */
export function QuestionCard({
  last,
  onSend,
  ref,
  style,
  children,
}: {
  last: boolean;
  onSend: () => void;
  ref: Ref<HTMLElement>;
  style: CSSProperties;
  children: ReactNode;
}) {
  const same = { className: "rs-start", style, children };
  return last ? (
    <div {...same} ref={ref as Ref<HTMLDivElement>} />
  ) : (
    <form
      {...same}
      {...NEEDS_CODE}
      ref={ref as Ref<HTMLFormElement>}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    />
  );
}
