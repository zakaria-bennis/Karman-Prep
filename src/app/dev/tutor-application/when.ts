// The made-up days the mockups name. The seven days to hear from us are not decided yet.
export const SAMPLE_DAYS = { hear: "Thursday, January 7", decide: "Friday, January 22" } as const;
export const DAYS = {
  call: ["Mon, Jan 11", "Tue, Jan 12", "Wed, Jan 13", "Thu, Jan 14"],
  exam: ["Sat, Jan 16", "Sun, Jan 17", "Mon, Jan 18", "Tue, Jan 19"],
} as const;
export const TIMES = {
  call: ["3:30 PM", "4:00 PM", "5:30 PM", "7:00 PM"],
  exam: ["9:00 AM", "10:00 AM", "1:00 PM", "4:00 PM"],
} as const;
