// A MacBook Pro seen straight on from desk height (audience.css, "mac"): the lid and the thin edge of its
// base, with no keyboard, so the screen has the room. It is a picture of a real 3D model, clear where its
// screen is and laid over whatever is on the screen, so its own bezel cuts the corners. It is
// silver by day and black by night, and its screen is a ByMode, so that follows too. Whose model it is:
// public/site/tutors/CREDITS.md, and the Credits line on the Terms page, which its licence asks for.
import type { ReactNode } from "react";
import ByMode from "./ByMode";

export default function MacFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mac">
      <div className="mac-screen">{children}</div>
      <ByMode className="mac-body" src="/site/tutors/macbook" alt="" width={2000} height={1355} />
    </div>
  );
}
