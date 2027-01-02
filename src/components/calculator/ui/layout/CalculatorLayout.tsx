// The calculator region: the list, graph and keypad regions in that DOM order in both
// layouts, with the settings popover after them. L-1 and L-2 differ only in CSS
// grid areas keyed on data-kc-layout, so a layout switch never remounts a MathField (AR-26).
// rootRef lands on section.kc-app, where the shell installs its keyboard handling. A ResizeObserver
// on the list region and on the row in hand keeps that row and the next one in view (L-14), and focus
// entering the list closes the settings popover. A mousedown in the keypad region
// while a row has focus is cancelled, so focus and caret stay in the row (K-12). On a phone the
// open keypad keeps the graph in view, and upright the graph grows while the keypad is a bar
// (phone-keypad.ts). A touch that is about to focus a row's field turns that field's system
// keyboard off first (calmTouchKeyboard), since the touch opens the keypad (K-2).

import {
  useEffect,
  useRef,
  type CSSProperties,
  type JSX,
  type PointerEvent,
  type Ref,
} from "react";
import { GraphPanel } from "../graph/GraphPanel";
import { useEngine } from "../hooks/use-engine";
import { Keypad } from "../keypad/Keypad";
import { ExpressionPanel } from "../list/ExpressionPanel";
import { SettingsPopover } from "../settings/SettingsPopover";
import { ListResizer, useListWidth } from "./ListResizer";
import { phoneKeyHeight, phoneKeypadState, tabletKeyHeight, usePhoneKeypad } from "./phone-keypad";
import { revealRow, stopGlide } from "./reveal-row";

export interface CalculatorLayoutProps {
  layout: "desktop" | "stacked";
  containerWidth: number;
  containerHeight?: number;
  pointer: "fine" | "coarse";
  collapsed: boolean;
  keypadOpen: boolean;
  host: Element;
  themeRevision: number;
  reducedMotion: boolean;
  settingsAnchor: HTMLElement | null;
  revealRowId: string | null; // focusedRowId ?? activeRowId; Task 6 keeps it in view (L-14)
  rootRef: Ref<HTMLElement>; // on section.kc-app; Task 9 installs the keyboard handler on it
  onOpenSettings(anchor: HTMLElement): void;
  onCloseSettings(): void;
  onToggleKeypad(): void;
  onKeypadChange(open: boolean, by: "student" | "system"): void;
  onTouchFocusRow(rowId: string): void;
}

/**
 * K-2, T-11, owner report 2026-10-22 (a white flash where the keypad covers the rows on a phone): a
 * touch focus of a row opens the keypad, but the field's textarea only switches to
 * `inputmode="none"` once the keypad state has committed. Focused while still "text", a phone
 * starts to raise its own keyboard (white in a light system appearance) and drops it a frame
 * later when the keypad arrives. A touch pointerdown on a row whose field does not hold focus
 * therefore sets "none" before the focus happens; the row's own effect keeps it in step with the
 * keypad from then on. A field that already has focus is left alone, so a tap there never hides a
 * keyboard the student is using, and so is a touch on one of the row's buttons, which focuses no
 * field.
 */
function calmTouchKeyboard(event: PointerEvent<HTMLElement>): void {
  if (event.pointerType !== "touch" || !(event.target instanceof Element)) return;
  const row = event.target.closest("[data-row-id]");
  if (row === null || event.target.closest("button, input, [role='button']") !== null) return;
  const field =
    event.target.closest(".mq-editable-field") ?? row.querySelector(".mq-editable-field");
  const textarea = field?.querySelector("textarea");
  if (textarea === null || textarea === undefined) return;
  const root = textarea.getRootNode() as Document | ShadowRoot;
  if (root.activeElement === textarea) return;
  textarea.setAttribute("inputmode", "none");
}

export function CalculatorLayout(props: CalculatorLayoutProps): JSX.Element {
  const listRegion = useRef<HTMLDivElement>(null);
  const latestRevealRowId = useRef(props.revealRowId);
  latestRevealRowId.current = props.revealRowId;

  const still = useRef(props.reducedMotion);
  still.current = props.reducedMotion;
  // A list that changes size (the keypad, the window) is followed at once. A row taken in hand, or
  // one that grows as it is filled, moves the list gently, and never while it is being pressed: a
  // line sliding away under the pointer would select its math.
  const watchRow = useRef<(rowId: string | null) => void>(() => {});
  useEffect(() => {
    const region = listRegion.current;
    if (region === null) return;
    let pressed = false;
    let waiting = false;
    let pressedRow: string | undefined;
    const reveal = (smooth: boolean) => {
      if (pressed) waiting = true;
      else revealRow(region, latestRevealRowId.current, smooth && !still.current);
    };
    const size = new ResizeObserver(() => reveal(false));
    const row = new ResizeObserver(() => reveal(true));
    const stop = () => stopGlide(region.querySelector(".kc-list-body"));
    const press = (e: Event) => {
      pressed = true;
      stop();
      pressedRow = (e.target as Element).closest<HTMLElement>("[data-row-id]")?.dataset.rowId;
    };
    // A second quick press stops a gentle scroll halfway, so a press on the row in hand ends it.
    const release = () => {
      pressed = false;
      if (waiting || (pressedRow && pressedRow === latestRevealRowId.current)) reveal(true);
      waiting = false;
    };
    // The finger went on to scroll the list: it goes where the finger puts it.
    const cancel = () => {
      pressed = false;
      waiting = false;
    };
    size.observe(region);
    region.addEventListener("pointerdown", press, true);
    region.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", cancel);
    watchRow.current = (rowId) => {
      row.disconnect();
      const taken = [...region.querySelectorAll<HTMLElement>("[data-row-id]")].find(
        (el) => el.dataset.rowId === rowId
      );
      if (taken) row.observe(taken);
    };
    return () => {
      stop();
      size.disconnect();
      row.disconnect();
      region.removeEventListener("pointerdown", press, true);
      region.removeEventListener("wheel", stop);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", cancel);
    };
  }, []);
  useEffect(() => watchRow.current(props.revealRowId), [props.revealRowId]);

  // K-12: the keys prevent mousedown (K-10); the region extends that to its other controls, such
  // as Show keypad. A touch tap's compatibility mousedown takes the same path.
  const listWidth = useListWidth(props.containerWidth, props.containerHeight ?? Infinity);
  const resizable = props.layout === "desktop" && !props.collapsed;

  // RS (responsive.md): a touch calculator under 450 by 495 px is a phone; it drops the zoom buttons.
  const phone =
    props.pointer === "coarse" &&
    (props.containerWidth < 450 || (props.containerHeight ?? Infinity) < 495);
  // Founder, 2026-12-09 and 2026-12-16: taller keys for a finger, where they fit (phone-keypad.ts).
  const tablet = props.pointer === "coarse" && !phone;
  const keyHeight =
    phone && props.layout === "stacked"
      ? phoneKeyHeight(props.containerHeight)
      : tablet
        ? tabletKeyHeight(props.containerHeight)
        : null;
  const engine = useEngine();
  const graphRegion = useRef<HTMLDivElement>(null);
  const keypadRegion = useRef<HTMLDivElement>(null);
  const phoneKeypad = usePhoneKeypad({
    phone,
    keypadOpen: props.keypadOpen,
    engine,
    graph: graphRegion,
    keypad: keypadRegion,
    sizeKey: `${props.layout} ${props.containerWidth} ${props.containerHeight}`,
  });

  const rowFocused = () => props.host.shadowRoot!.activeElement?.closest("[data-row-id]") != null;

  return (
    <section
      ref={props.rootRef}
      className="kc-app"
      role="region"
      aria-label="Graphing calculator"
      data-kc-layout={props.layout}
      data-collapsed={String(props.collapsed)}
      data-keypad={String(props.keypadOpen)}
      data-compact-touch={phone ? "true" : undefined}
      data-tall-keys={keyHeight ?? undefined}
      data-phone-keypad={phoneKeypadState({
        phone,
        layout: props.layout,
        keypadOpen: props.keypadOpen,
        minimized: phoneKeypad.minimized,
      })}
      style={
        {
          ...(props.layout === "desktop" ? listWidth.style : undefined),
          ...(keyHeight === null ? undefined : { "--kc-key-h": `${keyHeight}px` }),
        } as CSSProperties
      }
    >
      <div
        ref={listRegion}
        className="kc-list-region"
        onPointerDownCapture={calmTouchKeyboard}
        onFocus={() => {
          if (props.settingsAnchor !== null) props.onCloseSettings();
        }}
      >
        <ExpressionPanel
          layout={props.layout}
          pointer={props.pointer}
          keypadOpen={props.keypadOpen}
          onToggleKeypad={props.onToggleKeypad}
          onTouchFocusRow={props.onTouchFocusRow}
        />
      </div>
      {resizable && (
        <ListResizer
          width={listWidth.width}
          containerWidth={props.containerWidth}
          onResize={listWidth.setWidth}
        />
      )}
      <div
        ref={graphRegion}
        className="kc-graph-region"
        onPointerDownCapture={phoneKeypad.onGraphPointerDown}
      >
        <GraphPanel
          host={props.host}
          themeRevision={props.themeRevision}
          reducedMotion={props.reducedMotion}
          settingsOpen={props.settingsAnchor !== null}
          onOpenSettings={props.onOpenSettings}
          pointer={props.pointer}
          keypadInset={phoneKeypad.keypadInset}
        />
      </div>
      <div
        ref={keypadRegion}
        className="kc-keypad-region"
        onMouseDownCapture={(e) => {
          if (rowFocused()) e.preventDefault(); // K-12: focus and caret stay in the row
        }}
      >
        <Keypad
          containerWidth={props.containerWidth}
          layout={props.layout}
          pointer={props.pointer}
          open={props.keypadOpen}
          minimized={phoneKeypad.minimized}
          onRestore={phoneKeypad.restore}
          onOpenChange={props.onKeypadChange}
        />
      </div>
      <SettingsPopover
        anchor={props.settingsAnchor}
        open={props.settingsAnchor !== null}
        onClose={props.onCloseSettings}
      />
    </section>
  );
}
