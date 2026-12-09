// @vitest-environment jsdom
// A pinch that starts on the phone bar or on the Library's split sky never counts as a drag let go
// (review of PR 389, 2026-12-04): a second finger lands, the browser takes over with pointercancel,
// and nothing navigates.
import { act, renderHook } from "@testing-library/react";
import { motionValue } from "framer-motion";
import type { PointerEvent as ReactPointerEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { useLensDrag } from "./useBar";
import { useSeamDrag, type Seam } from "./seamDrag";

let t = 0;
function ev(pointerId: number, clientX: number, clientY = 0, isPrimary = pointerId === 1) {
  t += 16;
  return {
    pointerId,
    isPrimary,
    clientX,
    clientY,
    timeStamp: t,
    currentTarget: { offsetWidth: 400, setPointerCapture: () => {} },
  } as unknown as ReactPointerEvent<HTMLUListElement>;
}

/** A mouse event; `buttons` 0 means no button is held. */
function mouse(clientX: number, buttons: number, clientY = 0) {
  return {
    ...ev(1, clientX, clientY),
    pointerType: "mouse",
    buttons,
  } as ReactPointerEvent<HTMLUListElement>;
}

function lens() {
  const onThrow = vi.fn();
  const onBack = vi.fn();
  const x = motionValue(100);
  const { result } = renderHook(() => useLensDrag(x, true, onThrow, onBack));
  return { h: () => result.current, onThrow, onBack, x };
}

describe("the phone bar's lens", () => {
  it("one finger dragged and let go throws the lens", () => {
    const { h, onThrow, onBack } = lens();
    act(() => {
      h().down(ev(1, 100));
      h().move(ev(1, 130));
      h().move(ev(1, 170));
      h().up(ev(1, 170));
    });
    expect(onThrow).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
  });

  it("a second finger, then the browser's cancel, does not switch the tab", () => {
    const { h, onThrow, onBack, x } = lens();
    act(() => {
      h().down(ev(1, 100));
      h().down(ev(2, 220));
      h().move(ev(1, 70));
      h().move(ev(2, 260));
      h().cancel(ev(1, 70));
      h().cancel(ev(2, 260));
    });
    expect(onThrow).not.toHaveBeenCalled();
    // the second finger came before the first had moved: the lens never left its place
    expect(onBack).not.toHaveBeenCalled();
    expect(x.get()).toBe(100);
  });

  it("a second finger, then the first lifting, puts the lens back without throwing", () => {
    const { h, onThrow, onBack } = lens();
    act(() => {
      h().down(ev(1, 100));
      h().move(ev(1, 140));
      h().down(ev(2, 220));
      h().move(ev(1, 200));
      h().up(ev(2, 220));
      h().up(ev(1, 200));
    });
    expect(onThrow).not.toHaveBeenCalled();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("a plain tap neither throws nor puts back", () => {
    const { h, onThrow, onBack } = lens();
    act(() => {
      h().down(ev(1, 100));
      h().move(ev(1, 104));
      h().up(ev(1, 104));
    });
    expect(onThrow).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("a mouse dragged along the bar and let go throws the lens", () => {
    const { h, onThrow } = lens();
    act(() => {
      h().down(ev(1, 200));
      h().move(ev(1, 150));
      h().move(ev(1, 90));
      h().up(ev(1, 90));
    });
    expect(onThrow).toHaveBeenCalledTimes(1);
  });

  it("a mouse let go outside the bar (no pointerup) does not jam the next drag", () => {
    const { h, onThrow, onBack } = lens();
    act(() => {
      h().down(ev(1, 100));
      h().move(ev(1, 106)); // under 10 px: nothing captured, the release happens elsewhere
      h().down(ev(1, 180));
      h().move(ev(1, 220));
      h().move(ev(1, 260));
      h().up(ev(1, 260));
    });
    expect(onThrow).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
  });

  it("a mouse that comes back with no button held does not pull the lens along", () => {
    const { h, onThrow, onBack, x } = lens();
    act(() => {
      h().down(mouse(100, 1));
      h().move(mouse(104, 1)); // under 10 px, then let go outside the bar: no pointerup here
      h().move(mouse(160, 0));
      h().move(mouse(240, 0));
    });
    expect(x.get()).toBe(100);
    expect(onThrow).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("a mouse drag whose release was lost sends the lens home on the next buttonless move", () => {
    const { h, onThrow, onBack } = lens();
    act(() => {
      h().down(mouse(100, 1));
      h().move(mouse(150, 1));
      h().move(mouse(170, 0));
      h().move(mouse(220, 0));
      h().up(mouse(220, 0));
    });
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onThrow).not.toHaveBeenCalled();
  });

  it("a moved press that was never let go sends the lens home when the next press starts", () => {
    const { h, onThrow, onBack } = lens();
    act(() => {
      h().down(ev(1, 100));
      h().move(ev(1, 150));
      h().down(ev(1, 300));
    });
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onThrow).not.toHaveBeenCalled();
    act(() => {
      h().move(ev(1, 260));
      h().move(ev(1, 220));
      h().up(ev(1, 220));
    });
    expect(onThrow).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("a touch that reports no buttons still drags (only a mouse is judged by its buttons)", () => {
    const { h, onThrow } = lens();
    const touch = (x: number) =>
      ({ ...ev(1, x), pointerType: "touch", buttons: 0 }) as ReactPointerEvent<HTMLUListElement>;
    act(() => {
      h().down(touch(100));
      h().move(touch(140));
      h().move(touch(180));
      h().up(touch(180));
    });
    expect(onThrow).toHaveBeenCalledTimes(1);
  });

  it("a finger that is not the first starts nothing", () => {
    const { h, onThrow, onBack } = lens();
    act(() => {
      h().down(ev(2, 100, 0, false));
      h().move(ev(2, 200, 0, false));
      h().up(ev(2, 200, 0, false));
    });
    expect(onThrow).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
  });
});

function sky(release: 0 | 1 | null) {
  const drag = vi.fn((at: { x: number; y: number } | null, back?: boolean) =>
    at || back ? null : release
  );
  const seam: Seam = { drag, toWorld: (x, y) => ({ x, y }) };
  const choose = vi.fn();
  const { result } = renderHook(() => useSeamDrag(() => seam, choose));
  return {
    h: () => result.current.handlers,
    spent: () => result.current.spentPress(),
    drag,
    choose,
  };
}

describe("the Library's split sky", () => {
  it("one finger dragged far enough over and let go chooses that half", () => {
    const { h, drag, choose } = sky(0);
    act(() => {
      h().onPointerDown(ev(1, 100, 300));
      h().onPointerMove(ev(1, 160, 300));
      h().onPointerUp(ev(1, 160, 300));
    });
    expect(drag).toHaveBeenLastCalledWith(null, false);
    expect(choose).toHaveBeenCalledWith(0);
  });

  it("a second finger, then the browser's cancel, opens no section and puts the seam back", () => {
    const { h, drag, choose, spent } = sky(0);
    act(() => {
      h().onPointerDown(ev(1, 100, 300));
      h().onPointerDown(ev(2, 240, 500));
      h().onPointerMove(ev(1, 60, 260));
      h().onPointerMove(ev(2, 290, 560));
      h().onPointerCancel(ev(1, 60, 260));
      h().onPointerCancel(ev(2, 290, 560));
    });
    expect(choose).not.toHaveBeenCalled();
    expect(drag).not.toHaveBeenCalledWith(null, false);
    expect(spent()).toBe(true);
  });

  it("a moved first finger joined by a second puts the seam back when the browser cancels", () => {
    const { h, drag, choose } = sky(1);
    act(() => {
      h().onPointerDown(ev(1, 100, 300));
      h().onPointerMove(ev(1, 160, 300));
      h().onPointerDown(ev(2, 240, 500));
      h().onPointerCancel(ev(1, 160, 300));
    });
    expect(drag).toHaveBeenLastCalledWith(null, true);
    expect(choose).not.toHaveBeenCalled();
  });

  it("a plain tap leaves the click to the button", () => {
    const { h, choose, spent, drag } = sky(0);
    act(() => {
      h().onPointerDown(ev(1, 100, 300));
      h().onPointerMove(ev(1, 103, 302));
      h().onPointerUp(ev(1, 103, 302));
    });
    expect(drag).not.toHaveBeenCalled();
    expect(choose).not.toHaveBeenCalled();
    expect(spent()).toBe(false);
  });

  it("a mouse let go outside the sky does not leave later clicks ignored", () => {
    const { h, choose, spent } = sky(0);
    act(() => {
      h().onPointerDown(ev(1, 100, 300));
      h().onPointerMove(ev(1, 104, 300)); // released outside: no pointerup reaches the sky
      h().onPointerDown(ev(1, 120, 320));
      h().onPointerUp(ev(1, 120, 320));
    });
    expect(spent()).toBe(false);
    act(() => {
      h().onPointerDown(ev(1, 100, 300));
      h().onPointerMove(ev(1, 170, 300));
      h().onPointerUp(ev(1, 170, 300));
    });
    expect(choose).toHaveBeenCalledWith(0);
  });

  it("a dragged press that was never let go puts the seam back when the next press starts", () => {
    const { h, drag, choose } = sky(0);
    act(() => {
      h().onPointerDown(ev(1, 100, 300));
      h().onPointerMove(ev(1, 170, 300));
      h().onPointerDown(ev(1, 50, 300));
    });
    expect(drag).toHaveBeenLastCalledWith(null, true);
    expect(choose).not.toHaveBeenCalled();
  });

  it("a mouse drag whose release was lost puts the seam back and stops following", () => {
    const { h, drag, choose } = sky(0);
    act(() => {
      h().onPointerDown(mouse(100, 1, 300));
      h().onPointerMove(mouse(170, 1, 300));
      h().onPointerMove(mouse(200, 0, 300));
    });
    expect(drag).toHaveBeenLastCalledWith(null, true);
    const calls = drag.mock.calls.length;
    act(() => {
      h().onPointerMove(mouse(260, 0, 300));
      h().onPointerUp(mouse(260, 0, 300));
    });
    expect(drag).toHaveBeenCalledTimes(calls);
    expect(choose).not.toHaveBeenCalled();
  });

  it("a mouse that comes back with no button held never moves the seam", () => {
    const { h, drag, choose, spent } = sky(0);
    act(() => {
      h().onPointerDown(mouse(100, 1, 300));
      h().onPointerMove(mouse(104, 1, 300)); // let go outside the sky
      h().onPointerMove(mouse(200, 0, 300));
    });
    expect(drag).not.toHaveBeenCalled();
    expect(choose).not.toHaveBeenCalled();
    expect(spent()).toBe(false);
  });

  it("a two-finger touch that never moved still blocks the click that follows", () => {
    const { h, choose, spent } = sky(0);
    act(() => {
      h().onPointerDown(ev(1, 100, 300));
      h().onPointerDown(ev(2, 240, 500));
      h().onPointerUp(ev(2, 240, 500));
      h().onPointerUp(ev(1, 100, 300));
    });
    expect(choose).not.toHaveBeenCalled();
    expect(spent()).toBe(true);
  });
});
