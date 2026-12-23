// The reverse card on "Try one like it": a playing card with two arrows that chase each other round.
export function AgainCard() {
  return (
    <svg viewBox="0 0 40 48" width={36} height={43} aria-hidden="true">
      <rect x="4" y="3" width="32" height="42" rx="6" fill="var(--card)" />
      <rect
        x="4"
        y="3"
        width="32"
        height="42"
        rx="6"
        fill="none"
        stroke="var(--card-line)"
        strokeWidth="1.5"
      />
      <g
        fill="none"
        stroke="var(--card-ink)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 26V20a5 5 0 0 1 5-5h9M21.500 9.500 27 15l-5.500 5.500" />
        <path d="M28 22v6a5 5 0 0 1-5 5h-9M18.500 38.500 13 33l5.500-5.500" />
      </g>
    </svg>
  );
}
