"use client";

export function DoneSummary({
  tier,
  placement,
}: {
  tier: string;
  placement: Record<string, unknown>;
}) {
  // a Cohort student waits for the founder to place them in a class (admin, Classes, "To place")
  if (tier === "small_group") {
    return <p className="text-sm text-ivory">Matching you with a tutor</p>;
  }
  if (tier === "private" || tier === "elite") {
    const matched = placement.matchedAvailability as boolean | undefined;
    return (
      <p className="text-sm text-ivory">
        You&apos;ve been paired with a tutor.{" "}
        {matched
          ? "Their availability matches yours."
          : "We'll fine-tune the match once your tutor reviews your schedule."}
      </p>
    );
  }
  return <p className="text-sm text-ivory">You&apos;re all set.</p>;
}
