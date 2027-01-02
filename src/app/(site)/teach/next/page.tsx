// The page behind the button in an applicant's emails. Without the key in its address it says nothing of anybody.
import type { Metadata } from "next";
import NextPage from "@/components/site/teach/NextPage";
import Frame from "../Frame";

export const metadata: Metadata = {
  title: "Your application | Karman Prep",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function TeachNextPage() {
  return (
    <Frame>
      <NextPage />
    </Frame>
  );
}
