import Link from "next/link";

/** An ID that opens nothing: a rejected question left the bank, and says so, with the way to it. */
export function NoQuestion({ rejected }: { rejected: boolean }) {
  if (!rejected) return "No question has that ID.";
  return (
    <p>
      You rejected this question, so it is not in the bank.{" "}
      <Link href="/admin/questions/rejected" className="underline">
        Open Rejected questions
      </Link>{" "}
      to put it back.
    </p>
  );
}
