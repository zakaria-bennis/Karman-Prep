// A stand-in portal screen for /dev/footage, so the portal's resting frame can be judged with something on
// top. Everything on it is invented: the repo is public, so no real bank question appears here.
export default function PortalSample() {
  return (
    <main className="ft-portal">
      <nav className="ft-rail" aria-label="Sample menu">
        {["Today", "Library", "Progress", "Chat"].map((t, i) => (
          <span key={t} className="ft-dot" data-on={i === 0 ? "" : undefined} title={t} />
        ))}
      </nav>
      <section className="ft-pane">
        <h1>Today</h1>
        <div className="ft-row">
          <article className="ft-card">
            <h2>Daily 10</h2>
            <p>Ten questions, about twelve minutes.</p>
            <button type="button">Start</button>
          </article>
          <article className="ft-card">
            <h2>Sample question</h2>
            <p>
              A bakery sells muffins for $3 each. Maya buys some muffins and pays $21. How many does
              she buy?
            </p>
            <ul>
              <li>5</li>
              <li>6</li>
              <li>7</li>
              <li>8</li>
            </ul>
          </article>
        </div>
      </section>
    </main>
  );
}
