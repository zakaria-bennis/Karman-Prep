// The four pages of Questions, on each of them.
import PageTabs from "../_portal/PageTabs";

const PAGES = [
  ["/admin/bank", "Bank"],
  ["/admin/bank/review", "Review"],
  ["/admin/bank/reports", "Reports"],
  ["/admin/bank/remixes", "Remixes"],
] as const;

export default function BankTabs({ here }: { here: (typeof PAGES)[number][0] }) {
  return <PageTabs label="Questions" here={here} tabs={PAGES} />;
}
