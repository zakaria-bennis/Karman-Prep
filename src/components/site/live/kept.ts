/** What someone types into a form, kept in this tab until it is sent, so a reload does not empty it. Where the
 *  browser refuses storage the answers simply aren't kept. "device" keeps them for a later visit too: only for an
 *  answer that says nothing about a person. */
export function keptForm<T extends object>(key: string, where: "tab" | "device" = "tab") {
  const store = () => (where === "tab" ? sessionStorage : localStorage);
  const read = (): Partial<T> => {
    try {
      return (JSON.parse(store().getItem(key) ?? "null") as Partial<T> | null) ?? {};
    } catch {
      return {};
    }
  };
  return {
    read,
    /** Adds to what is kept. */
    keep(more: Partial<T>) {
      try {
        store().setItem(key, JSON.stringify({ ...read(), ...more }));
      } catch {
        /* storage refused */
      }
    },
    forget() {
      try {
        store().removeItem(key);
      } catch {
        /* nothing was kept */
      }
    },
  };
}
