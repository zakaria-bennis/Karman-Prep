// /dev/sounds: every sound Karman makes, with a play button and when it fires, and two other takes
// of the five heard most, for the founder to choose between. Production builds return 404.
import { notFound } from "next/navigation";
import { Audition } from "./Audition";

export const metadata = { title: "Sounds" };

export default function SoundsDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Audition />;
}
