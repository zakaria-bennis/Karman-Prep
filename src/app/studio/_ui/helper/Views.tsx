// The four screens the page can be seen on: phone, tablet, laptop and desktop. A sunk tray with a
// lens on the choice. In the bar the names show when there is room; under More they always show.
import type { Viewport } from "@/lib/page-studio/schemas";
import { Desktop, Laptop, Phone, Tablet } from "./icons";
import styles from "./helper.module.css";

const VIEWS: { id: Viewport; name: string; icon: () => React.JSX.Element }[] = [
  { id: "phone", name: "Phone", icon: Phone },
  { id: "tablet", name: "Tablet", icon: Tablet },
  { id: "laptop", name: "Laptop", icon: Laptop },
  { id: "desktop", name: "Desktop", icon: Desktop },
];

interface Props {
  viewport: Viewport;
  onViewport: (v: Viewport) => void;
  /** "bar": in the top bar, wide screens only. "panel": under More, two by two. */
  place: "bar" | "panel";
}

export default function Views({ viewport, onViewport, place }: Props) {
  return (
    <div
      className={`${styles.views} ${place === "bar" ? styles.viewsBar : styles.viewsPanel}`}
      role="group"
      aria-label="See the page on"
    >
      {VIEWS.map(({ id, name, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={styles.view}
          aria-pressed={viewport === id}
          aria-label={name}
          title={name}
          onClick={() => onViewport(id)}
        >
          <Icon />
          <span className={styles.viewName}>{name}</span>
        </button>
      ))}
    </div>
  );
}
