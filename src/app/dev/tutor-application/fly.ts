// A piece leaves where it was pressed and settles on the page: a copy travels, the real one waits until it lands.
const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  !!document.getElementById("ks")?.classList.contains("still-motion");

export function fly(from: HTMLElement, to: string) {
  if (still()) return;
  const a = from.getBoundingClientRect();
  const look = getComputedStyle(from);
  const text = from.textContent;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const land = [...document.querySelectorAll<HTMLElement>(to)].find((el) => el.offsetWidth);
      if (!land) return;
      const b = land.getBoundingClientRect();
      const ghost = document.createElement("div");
      ghost.textContent = text;
      ghost.setAttribute("aria-hidden", "true");
      const end = getComputedStyle(land);
      Object.assign(ghost.style, {
        position: "fixed",
        zIndex: "60",
        left: `${b.left}px`,
        top: `${b.top}px`,
        width: `${b.width}px`,
        height: `${b.height}px`,
        display: "grid",
        placeItems: "center",
        whiteSpace: "nowrap",
        borderRadius: end.borderRadius,
        background: end.background,
        color: look.color,
        font: end.font,
        pointerEvents: "none",
      });
      document.getElementById("ks")?.append(ghost);
      const x = a.left + a.width / 2 - (b.left + b.width / 2);
      const y = a.top + a.height / 2 - (b.top + b.height / 2);
      const lift = Math.min(90, 30 + Math.abs(x) * 0.09);
      const how = { duration: 720, easing: "cubic-bezier(0.3, 0, 0.12, 1)" };
      land.animate([{ opacity: 0 }, { opacity: 0, offset: 0.96 }, { opacity: 1 }], how);
      ghost.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(1.5)`, opacity: 0.2 },
          {
            transform: `translate(${x * 0.62}px, ${y * 0.62 - lift}px) scale(1.42)`,
            opacity: 1,
            offset: 0.38,
          },
          { transform: "none", opacity: 1 },
        ],
        how
      ).onfinish = () => {
        ghost.remove();
        land.animate([{ transform: "scale(1.09)" }, { transform: "none" }], {
          duration: 380,
          easing: "cubic-bezier(0.3, 1.5, 0.45, 1)",
        });
      };
    })
  );
}
