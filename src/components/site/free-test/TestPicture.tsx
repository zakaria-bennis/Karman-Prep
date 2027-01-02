// The picture on a test's card. The full test's shows a laptop, which is light on a light page and dark on a dark one
// (ByMode.tsx); the level check's stopwatch is one picture.
import ByMode from "@/components/site/ByMode";
import { TEST_PICTURE, type Test } from "./paths";

const SIZE = { width: 1080, height: 675 };

export default function TestPicture({ test }: { test: Test }) {
  return test === "full" ? (
    // on the first screen: fetched ahead of the page's code, which held it back to 2.8 seconds on a slow phone
    <ByMode src={TEST_PICTURE.full} alt="" fetchPriority="high" {...SIZE} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={TEST_PICTURE.short} alt="" {...SIZE} />
  );
}
