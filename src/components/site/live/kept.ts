/** What someone types into a form, kept in this tab until it is sent, so a reload does not empty it. Where the
 *  browser refuses storage the answers simply aren't kept. */
export function keptForm<T extends object>(key: string) {
  const read = (): Partial<T> => {
    try {
      return (JSON.parse(sessionStorage.getItem(key) ?? "null") as Partial<T> | null) ?? {};
    } catch {
      return {};
    }
  };
  return {
    read,
    /** Adds to what is kept. */
    keep(more: Partial<T>) {
      try {
        sessionStorage.setItem(key, JSON.stringify({ ...read(), ...more }));
      } catch {
        /* storage refused */
      }
    },
    forget() {
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* nothing was kept */
      }
    },
  };
}
