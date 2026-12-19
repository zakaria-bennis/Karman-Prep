// The Exams page's small line icons, drawn in code (no icon font, no images).
import type { ReactNode } from "react";

const Icon = ({ children, size = 18 }: { children: ReactNode; size?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const ClockIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.500V12l3 2" />
  </Icon>
);
export const ListIcon = () => (
  <Icon>
    <path d="M9 7h10M9 12h10M9 17h10M5 7h.01M5 12h.01M5 17h.01" />
  </Icon>
);
export const CupIcon = () => (
  <Icon>
    <path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.500a2.500 2.500 0 0 1 0 5H16M8 4v2M12 4v2" />
  </Icon>
);
export const LockIcon = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <rect x="5.500" y="10.500" width="13" height="9" rx="2.500" />
    <path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500" />
  </Icon>
);
export const CalendarIcon = () => (
  <Icon size={20}>
    <rect x="4" y="5.500" width="16" height="14" rx="3" />
    <path d="M4 10h16M8.500 3.500v4M15.500 3.500v4" />
  </Icon>
);
export const MoonIcon = () => (
  <Icon size={20}>
    <path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z" />
  </Icon>
);
export const PassIcon = () => (
  <Icon size={20}>
    <path d="M4 8.500A1.500 1.500 0 0 1 5.500 7h13A1.500 1.500 0 0 1 20 8.500v1.700a1.900 1.900 0 0 0 0 3.600v1.700a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 15.500v-1.700a1.900 1.900 0 0 0 0-3.600zM14 7v10" />
  </Icon>
);
