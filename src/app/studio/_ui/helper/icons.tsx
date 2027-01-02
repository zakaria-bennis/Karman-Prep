// The helper screen's icons: drawn here, one 1.75px round stroke on a 24 grid, in the text color.
import type { SVGProps } from "react";

function Icon({ children, ...rest }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const Back = () => (
  <Icon>
    <path d="M14.5 6 8.5 12l6 6" />
  </Icon>
);

/** Out of the studio. */
export const Leave = () => (
  <Icon>
    <path d="M13 5h4.5A1.5 1.5 0 0 1 19 6.5v11a1.5 1.5 0 0 1-1.5 1.5H13M8.5 8l-4 4 4 4M4.5 12H14" />
  </Icon>
);

export const Next = () => (
  <Icon>
    <path d="M9.5 6l6 6-6 6" />
  </Icon>
);

/** A speech bubble: leave a note. */
export const Note = () => (
  <Icon>
    <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-7.5L7 20.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z" />
    <path d="M8 10h8M8 13h5" />
  </Icon>
);

/** A pencil over a line of writing: change words. */
export const Words = () => (
  <Icon>
    <path d="M4 19.5h7" />
    <path d="M15.6 4.9a2 2 0 0 1 2.8 2.8L9.5 16.6 6 17.5l.9-3.5 8.7-9.1Z" />
  </Icon>
);

export const Undo = () => (
  <Icon>
    <path d="M9 7.5 5 11.5l4 4" />
    <path d="M5 11.5h9.5a4.5 4.5 0 0 1 0 9H12" />
  </Icon>
);

export const List = () => (
  <Icon>
    <path d="M9 7h11M9 12h11M9 17h11" />
    <path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" strokeWidth="2.5" />
  </Icon>
);

export const More = () => (
  <Icon>
    <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3" />
  </Icon>
);

export const Close = () => (
  <Icon>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </Icon>
);

export const Check = () => (
  <Icon>
    <path d="M5 12.5 10 17.5 19 7" />
  </Icon>
);

export const Phone = () => (
  <Icon>
    <rect x="7" y="3" width="10" height="18" rx="2.5" />
    <path d="M11 18h2" />
  </Icon>
);

export const Tablet = () => (
  <Icon>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M11 18h2" />
  </Icon>
);

export const Laptop = () => (
  <Icon>
    <rect x="4.5" y="5" width="15" height="10.5" rx="1.5" />
    <path d="M2.5 19h19" />
  </Icon>
);

export const Desktop = () => (
  <Icon>
    <rect x="3" y="4" width="18" height="12" rx="1.5" />
    <path d="M12 16v4M8 20h8" />
  </Icon>
);

export const Cloud = () => (
  <Icon>
    <path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.2 9.1 4.75 4.75 0 0 0 7 18.5Z" />
    <path d="M4 4l16 16" />
  </Icon>
);

export const Chevron = () => (
  <Icon width="18" height="18">
    <path d="M8 10l4 4 4-4" />
  </Icon>
);
