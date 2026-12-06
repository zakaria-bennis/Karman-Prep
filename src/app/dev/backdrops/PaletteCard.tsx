// One direction's palette as a card: the 60/30/10 split for dark and light mode, the accent on a real
// button shape, and the sentence a stranger would remember. Dev only (/dev/backdrops?screen=palette).
import { byKind, type Kind, type Palette } from "./directions";
import styles from "./palette.module.css";

function Side({ p, label }: { p: Palette; label: string }) {
  return (
    <section className={styles.side} style={{ background: p.ground, color: p.text }}>
      <h2 className={styles.label}>{label}</h2>
      <div className={styles.split} aria-label="60, 30 and 10">
        <span style={{ flex: 60, background: p.card }}>60 surfaces</span>
        <span style={{ flex: 30, background: p.text, color: p.ground }}>30 words</span>
        <span style={{ flex: 10, background: p.accent, color: p.onAccent }}>10</span>
      </div>
      <div className={styles.sample} style={{ background: p.glass, borderColor: p.line }}>
        <p className={styles.head}>Daily 10</p>
        <p style={{ color: p.muted }}>Ten questions you missed, back for another try.</p>
        <span className={styles.btn} style={{ background: p.accent, color: p.onAccent }}>
          Start
        </span>
      </div>
      <dl className={styles.codes}>
        {(
          [
            ["Surface", p.card],
            ["Glass", p.glass],
            ["Words", p.text],
            ["Quiet words", p.muted],
            ["Accent", p.accent],
            ["On accent", p.onAccent],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt style={{ color: p.muted }}>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function PaletteCard({ kind }: { kind: Kind }) {
  const d = byKind(kind);
  if (!d) return null;
  return (
    <main className={styles.card}>
      <header className={styles.top}>
        <p className={styles.letter}>{d.letter}</p>
        <h1 className={styles.name}>{d.name}</h1>
        <p className={styles.remember}>{d.remember}</p>
      </header>
      <div className={styles.sides}>
        <Side p={d.dark} label="Dark (default)" />
        <Side p={d.light} label="Light" />
      </div>
    </main>
  );
}
