// What the application and the page after it stand in: the night of the site's own look, with nothing of its frame.
import { hanken } from "@/components/site/hanken-font";
import { litFonts } from "@/components/site/home/fonts";
import "@/app/onboarding/intake.css";

export default function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div id="ks" className={`ks ${hanken.variable} page-lit lit ${litFonts}`} data-mode="dark">
      <main>{children}</main>
    </div>
  );
}
