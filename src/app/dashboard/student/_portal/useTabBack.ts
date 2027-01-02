// The student comes back to this tab from another: what may have changed there is read again.
import { useEffect, useRef } from "react";

export function useTabBack(read: () => void) {
  const latest = useRef(read);
  latest.current = read;
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && latest.current();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
}
