// The panels of a page that is on its way, on every screen wider than a phone (loadingShapes.ts): an iPad's, an iPad's
// on its side and a laptop's are all drawn, and the screen's own width shows one, so they stand right in the first
// paint and when the iPad is turned. No hooks: the server draws it too. Its rules are in src/app/loading-wide.css.
import type { CSSProperties } from "react";
import type { Row, Shape, Tall, Wide } from "./loadingShapes";

const px = (n?: number) => (n === undefined ? undefined : `${n}px`);
const FORMS = ["pad", "side", "desk"] as const;

/** `glass`: the class of one panel, the page's own glass. */
export function LoadingWide({ shape, glass }: { shape: Shape; glass: string }) {
  const panel = (tall: Tall, i: number) => (
    <i
      key={i}
      className={`${glass} wait-panel`}
      data-rest={tall === "rest" || undefined}
      style={tall === "rest" ? undefined : { height: tall }}
    />
  );
  const row = (at: Row, i: number) => {
    if (typeof at !== "object") return panel(at, i);
    const [cols, ...stacks] = at;
    return (
      <div
        key={i}
        className="wait-row"
        data-rest={stacks.some((stack) => stack.includes("rest")) || undefined}
        style={{ gridTemplateColumns: cols }}
      >
        {stacks.map((stack, k) => (
          <div key={k} className="wait-stack">
            {stack.map(panel)}
          </div>
        ))}
      </div>
    );
  };
  const form = (name: (typeof FORMS)[number], { rows, max, space, apart }: Wide) => (
    <div
      key={name}
      className="wait-wide"
      data-form={name}
      data-both={(name === "pad" && !shape.side) || undefined}
      style={{ maxWidth: max, "--space": px(space), "--apart": px(apart) } as CSSProperties}
    >
      {rows.map(row)}
    </div>
  );
  return <>{FORMS.map((name) => shape[name] && form(name, shape[name]))}</>;
}

/** The place of the page's name, for the frame's own title: on a phone, an iPad and beside the rail. */
export function nameVars({ name, gap, line, pad, desk }: Shape): CSSProperties {
  const at = { name, gap, line };
  const wide = { ...at, ...pad };
  const rail = { ...at, ...desk };
  return {
    "--name": px(name),
    "--gap": px(gap),
    "--line": px(line),
    "--name-pad": px(wide.name),
    "--gap-pad": px(wide.gap),
    "--line-pad": px(wide.line),
    "--name-desk": px(rail.name),
    "--gap-desk": px(rail.gap),
    "--line-desk": px(rail.line),
    "--max-desk": px(desk?.max),
  } as CSSProperties;
}
