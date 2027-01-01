// The ground every Learn page stands on. A page's way out is its own (LearnBar.tsx, a quiz's top bar, a stage's).
export { LEARN_HEADER_CLEARANCE } from "./learn-header";

export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-night">
      <main className="relative z-0 min-h-screen">{children}</main>
    </div>
  );
}
