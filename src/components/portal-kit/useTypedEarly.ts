// A page the server drew can be typed in before its code arrives. React then knows nothing of those words: they stood in
// the box while its button stayed grey, until something was typed again. This hands them over once, as the code arrives.
import { useEffect, useRef, type RefObject } from "react";

export function useTypedEarly(box: RefObject<HTMLInputElement | null>, take: (v: string) => void) {
  const latest = useRef(take);
  latest.current = take;
  useEffect(() => {
    const el = box.current;
    // what the server wrote in it is its default
    if (el && el.value !== el.defaultValue) latest.current(el.value);
  }, [box]);
}
