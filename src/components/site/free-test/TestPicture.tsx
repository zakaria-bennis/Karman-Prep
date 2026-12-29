// The picture on a test's card. The full test's shows a laptop, which is light on a light page and dark on a dark one
// (ByMode.tsx); the level check's stopwatch is one picture.
import ByMode from "@/components/site/ByMode";
import { TEST_PICTURE, type Test } from "./paths";

const SIZE = { width: 1080, height: 675 };

export default function TestPicture({ test }: { test: Test }) {
  return test === "full" ? (
    <ByMode src={TEST_PICTURE.full} alt="" {...SIZE} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={TEST_PICTURE.short} alt="" {...SIZE} />
  );
}
