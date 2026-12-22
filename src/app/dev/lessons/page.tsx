// /dev/lessons: every lesson in its player, with a switch for light and dark, for checking them by eye.
// ?open=grammar-1 (or a skill's id) picks one; &step=g1-two:0 shows one step alone; ?night=0 is light;
// ?gallery=all (or m, rw) shows every lesson's picture. Production builds return 404.
import { notFound } from "next/navigation";
import LessonsLab from "./LessonsLab";

export default async function LessonsDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const one = (key: string) => (typeof q[key] === "string" ? (q[key] as string) : null);
  return (
    <LessonsLab
      first={one("open") ?? "grammar-1"}
      step={one("step")}
      night={q.night !== "0"}
      gallery={one("gallery")}
    />
  );
}
