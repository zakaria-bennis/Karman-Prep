// /dev/school/class: three designs for one class seen as numbers, on made-up classes (sample.ts).
//   ?look=line | list | groups   &class=full | six | fresh
// Nothing here reads or writes data. Production builds return 404.
import { notFound } from "next/navigation";
import Frame from "@/app/school/_portal/Frame";
import { ClassLook } from "./ClassLook";
import { LOOKS, type Look } from "./looks";
import { CLASSES, type ClassName } from "./sample";

export const dynamic = "force-dynamic";

export default async function ClassDevPage({
  searchParams,
}: {
  searchParams: Promise<{ look?: string; class?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { look = "", class: name = "" } = await searchParams;
  return (
    <Frame admin={false} name="Tom" school="Riverton High School">
      <ClassLook
        look={LOOKS.includes(look as Look) ? (look as Look) : "line"}
        of={name in CLASSES ? (name as ClassName) : "full"}
      />
    </Frame>
  );
}
