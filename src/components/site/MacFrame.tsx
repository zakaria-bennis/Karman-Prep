// A MacBook Pro (audience.css, "mac"): a picture of a real 3D model of it, clear where its screen is, laid
// over whatever is on the screen, so the notch and the bezel are in front. Whose model it is:
// public/site/tutors/CREDITS.md, and the Credits line on the Terms page, which its licence asks for.
import type { ReactNode } from "react";

export default function MacFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mac">
      <div className="mac-screen">{children}</div>
      <img
        className="mac-body"
        src="/site/tutors/macbook.webp"
        alt=""
        width={1840}
        height={1348}
        decoding="async"
      />
    </div>
  );
}
