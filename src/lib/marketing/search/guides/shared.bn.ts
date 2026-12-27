// shared.ts in Bangla, name for name: what is true for every country's students. Links and dates are the
// English ones; guides.test.ts fails when the two disagree.
import {
  COMMON_APP,
  CSS_PROFILE as CSS_PROFILE_EN,
  GRID,
  LATE as LATE_EN,
  NEXT_TEST as NEXT_TEST_EN,
} from "./shared";
import type { Block } from "./types";

type Points = Extract<Block, { points: unknown }>["points"][number];
type List = Extract<Block, { list: unknown }>["list"][number];
type Calendar = Extract<Block, { calendar: unknown }>["calendar"][number];

const untilOf = (x: Block | List) => (typeof x === "object" && "until" in x ? x.until! : "");

/* ---------- chances ---------- */

export const UC =
  "[University of California](https://www.universityofcalifornia.edu/about-uc/information-center/admissions-source-school)";
export const UC_COST =
  "Davis ক্যাম্পাসে এক বছরের খরচ [প্রায় $77,000 থেকে $97,000](https://www.ucdavis.edu/admissions/cost), আর আন্তর্জাতিক শিক্ষার্থীদের জন্য আর্থিক সহায়তা খুবই কম।";
export const UC_NO_SAT =
  "University of California এখন SAT স্কোর দেখে না। এই নিয়ম বদলাবে কি না, সে [সিদ্ধান্ত হবে 2027 সালের মাঝামাঝির মধ্যে](https://www.universityofcalifornia.edu/academic-senate-review-admissions)।";

export const CHANCES_TABLE: readonly Block[] = [
  {
    p: "যুক্তরাষ্ট্রের ক্ষেত্রে সবচেয়ে ভালো ধারণা পাওয়া যায় একটি হিসাব থেকে: প্রতিটি বিশ্ববিদ্যালয় কতজন আন্তর্জাতিক শিক্ষার্থী ভর্তি করে। সংখ্যাগুলো এসেছে বিশ্ববিদ্যালয়গুলোর নিজেদের বার্ষিক প্রতিবেদন থেকে।",
  },
  {
    chances:
      "যুক্তরাষ্ট্রের বাইরে থাকা প্রথম বর্ষের আবেদনকারীদের হিসাব, Fall 2025-এর জন্য (Harvard: Fall 2024)। প্রথম বর্ষে ভর্তি হওয়া শিক্ষার্থীদের অর্ধেকের স্কোর ছিল SAT কলামের দুটি সংখ্যার মধ্যে; এখানে শুধু আন্তর্জাতিক নয়, স্কোর পাঠানো সব শিক্ষার্থীকেই ধরা হয়েছে। আর্থিক সহায়তার হিসাব স্নাতক পর্যায়ের সব আন্তর্জাতিক শিক্ষার্থীর।",
  },
  {
    p: "তালিকার ওপর থেকে নিচে কতটা তফাত, খেয়াল করুন। Bowdoin প্রতি 80 জন আন্তর্জাতিক আবেদনকারীর মধ্যে প্রায় 1 জনকে ভর্তি করেছে। Michigan State করেছে প্রতি 10 জনে প্রায় 9 জনকে। শুরু করুন টাকার হিসাব দিয়ে: আপনার পরিবার বছরে কত দিতে পারবে, ঠিক করুন। তারপর এমন বিশ্ববিদ্যালয় খুঁজুন, যারা বাকিটা দিতে পারে। সেখান থেকে বেছে নিন কয়েকটি যেখানে সুযোগ পাওয়া কঠিন, কয়েকটি মাঝামাঝি, আর অন্তত দুটি যেখানে আপনার সুযোগ পাওয়ার সম্ভাবনা বেশি।",
  },
  {
    p: "শেষ কলামটিও দেখুন। যেসব বিশ্ববিদ্যালয়ে সুযোগ পাওয়া সবচেয়ে কঠিন, অনেক সময় তারাই সবচেয়ে বেশি টাকা দেয়। আবার কিছু বড় সরকারি বিশ্ববিদ্যালয় সহজেই ভর্তি নেয়, কিন্তু প্রায় পুরো খরচটাই আপনাকে দিতে বলে।",
  },
];

/* ---------- the SAT ---------- */

export const SAT_REQUIRED: Block = {
  p: "কিছু বিশ্ববিদ্যালয় স্কোর ছাড়া আপনার আবেদন পড়বেই না। [Harvard](https://college.harvard.edu/admissions/apply/application-requirements), [Yale](https://admissions.yale.edu/standardized-testing), Brown ও Cornell-এ এখন SAT বা ACT বাধ্যতামূলক। যারা Fall 2028-এ শুরু করবে, তাদের জন্য [Princeton](https://admission.princeton.edu/apply/standardized-testing)-এও বাধ্যতামূলক হবে।",
};
export const WASHINGTON_AND_LEE =
  "[Washington and Lee](https://www.wlu.edu/admissions/apply/test-optional-policy) যে আন্তর্জাতিক শিক্ষার্থীদের ভর্তি করে, তাদের পুরো আর্থিক প্রয়োজন মেটায়। অন্য দেশের জাতীয় শিক্ষাব্যবস্থায় পড়া শিক্ষার্থীদের তারা বলে, পরীক্ষাটি দেওয়ার সুযোগ থাকলে স্কোর জমা দেওয়ার কথা যেন গুরুত্ব দিয়ে ভাবে।";
export const HARVARD_GRADES =
  "[Harvard](https://college.harvard.edu/admissions/apply/application-requirements) বলে, একেক দেশের স্কুল একেকভাবে নম্বর দেয়, তাই শুধু রেজাল্ট দেখে তুলনা করা কঠিন।";
export const CORNELL_STUDY: Block = {
  p: "যে বছরগুলোতে স্কোর পাঠানো শিক্ষার্থীর ইচ্ছার ওপর ছিল, [Cornell](https://irp.dpb.cornell.edu/wp-content/uploads/2024/04/Test-Score-Task-Force-update-release.pdf) সেই বছরগুলো নিয়ে গবেষণা করেছে। ইঞ্জিনিয়ারিংয়ে 30% আবেদনকারী স্কোর পাঠিয়েছিল, কিন্তু যারা সুযোগ পেয়েছে, তাদের 61%-ই স্কোর পাঠিয়েছিল। যারা স্কোর পাঠায়, তারা অনেক সময় অন্য দিক থেকেও ভালো হয়। তবু রেজাল্ট ও অন্যান্য বিষয় হিসাবে নেওয়ার পরও Cornell দেখেছে, স্কোর পাঠালে সুযোগ পাওয়ার সম্ভাবনা বাড়ে। গবেষণাটি সব আবেদনকারীকে নিয়ে, শুধু আন্তর্জাতিকদের নিয়ে নয়।",
};
export const NEXT_TEST: Block = {
  p: "এখনই আবেদন করলে, আপনার সামনে পরের পরীক্ষা 6 মার্চ 2027, আর রেজিস্ট্রেশন করতে হবে 19 ফেব্রুয়ারির মধ্যে। জানুয়ারি ও ফেব্রুয়ারির ডেডলাইন ধরতে হলে তত দিনে দেরি হয়ে যাবে। তবে যেসব বিশ্ববিদ্যালয় পরে সিদ্ধান্ত নেয়, সেখানে কাজে লাগতে পারে, তাই প্রতিটিকে জিজ্ঞেস করুন।",
  until: untilOf(NEXT_TEST_EN),
};
export const KARMAN_TEST =
  "Karman-এর ফ্রি প্র্যাকটিস টেস্ট SAT-এর মতোই ইংরেজিতে। এতে 1600-এর মধ্যে আপনার স্কোর জানা যায়, আর দেখা যায় কোন দক্ষতাগুলোতে সবচেয়ে বেশি পয়েন্ট হারাচ্ছেন। ফলে কোনটা দিয়ে শুরু করবেন, তা বুঝতে পারবেন।";

/* ---------- money ---------- */

export const NEED: Block = {
  p: "বিশ্ববিদ্যালয়ের ওয়েবসাইটে যে খরচ লেখা থাকে, সেটা আর্থিক সহায়তার আগের হিসাব। এর কতটা আপনাকে দিতে হতে পারে, তা ঠিক করে দুটি শব্দ। “Need-blind” বিশ্ববিদ্যালয়ে আর্থিক সহায়তা চাইলে আপনার ভর্তির সুযোগে কোনো প্রভাব পড়ে না। “Need-aware” বিশ্ববিদ্যালয়ে পড়তে পারে।",
};
export const NEED_LISTS: readonly Points[] = [
  [
    "Need-blind, আর আপনার পুরো প্রয়োজন মেটায়",
    "এর মধ্যে আছে Harvard, [Yale](https://admissions.yale.edu/international), [Princeton](https://admission.princeton.edu/apply/international-students), [Brown](https://finaid.brown.edu/apply/first-year-international), [Bowdoin](https://www.bowdoin.edu/admissions/apply/international-students/index.html) ও [Washington and Lee](https://www.wlu.edu/admissions/financial-aid/types-of-aid/international-student-aid)।",
  ],
  [
    "Need-aware, তবে ভর্তি করলে আপনার পুরো প্রয়োজন মেটায়",
    "এর মধ্যে আছে Cornell, [Northwestern](https://undergradaid.northwestern.edu/help-support/international-students/), [Lafayette](https://admissions.lafayette.edu/apply/international-students/), [Bates](https://www.bates.edu/admission/apply/international-students/), [Grinnell](https://www.grinnell.edu/admission/apply/international), [Vassar](https://www.vassar.edu/admission/apply/international) ও [Oberlin](https://www.oberlin.edu/admissions-and-aid/financial-aid/applying-aid-international-students)।",
  ],
];
export const scoreAwards = (slug: string): Points => [
  "স্কোর দেখে ঠিক করা বৃত্তি",
  `কোন SAT স্কোরে কত ডলার, University of Alabama ও University of Mississippi তার তালিকা প্রকাশ করে। [আপনার স্কোরে কত পাওয়া যায়, দেখুন](/sat-prep/${slug}/bn#spw-worth)।`,
];
export const FULL_NEED: Block = {
  p: "“পুরো প্রয়োজন” মানে বিশ্ববিদ্যালয়ের হিসাবে আপনার পরিবার যতটা দিতে পারবে না, ততটা। আপনার পরিবার নিজে যতটা পারবে না বলে মনে করে, সেটা নয়। তাই বাড়িতে আগেভাগেই আসল অঙ্ক নিয়ে কথা বলুন।",
};
export const ASK_FOR_AID =
  "**আবেদনের সময়ই সহায়তা চেয়ে নিন।** Cornell, Washington and Lee, Vassar, Bates, Grinnell, Northwestern-সহ অনেক জায়গায় তখন না চাইলে পরে আর চাওয়া যায় না।";
export const FREE_TO_APPLY = `**আবেদন ফ্রি হতে পারে।** Common App-এর [650টিরও বেশি বিশ্ববিদ্যালয়](${COMMON_APP}) আন্তর্জাতিক শিক্ষার্থীদের কাছ থেকে কোনো আবেদন ফি নেয় না। Bates, Grinnell, Macalester, Oberlin ও Wooster তার মধ্যে পাঁচটি।`;
export const FEE_WAIVER = `**ফি থাকলে মওকুফ চেয়ে দেখুন।** একে বলে “fee waiver”, এটা পেলে আপনাকে ফি দিতে হয় না। আন্তর্জাতিক শিক্ষার্থীদের এই সুযোগ দেবে কি না, প্রতিটি বিশ্ববিদ্যালয় নিজে ঠিক করে, আর কারা দেয় তা [এই তালিকায়](${GRID}) আছে। Harvard বলে, মওকুফ চাইলে তা আপনার বিপক্ষে যাবে না।`;
export const AID_PAPERS =
  "**কাগজপত্র গুছিয়ে রাখুন।** পরিবারের কাছে সাধারণত চাওয়া হয় আয়কর রিটার্ন, অথবা তাঁরা যে রিটার্ন দেন না, সে কথা জানিয়ে একটি লিখিত বিবৃতি, চাকরিদাতার চিঠি আর ব্যাংক স্টেটমেন্ট। বাবা-মা কৃষিকাজ বা ছোট ব্যবসা করলে, এর বদলে কী দেওয়া যাবে তা বিশ্ববিদ্যালয়কে জিজ্ঞেস করুন।";
export const CSS_PROFILE: List = {
  text: "**এই মৌসুমে CSS Profile ফ্রি।** অনেক বিশ্ববিদ্যালয় আর্থিক সহায়তার জন্য College Board-এর এই ফর্মটি ব্যবহার করে। ফর্মটি এখন অনলাইনে নেই, [15 জানুয়ারি ফেরার কথা](https://newsroom.collegeboard.org/securityupdate), আর এ বছরের আবেদনে কোনো ফি লাগবে না। 22 নভেম্বরের আগে শুরু করে জমা না দিয়ে থাকলে আবার নতুন করে শুরু করতে হবে। Bates, Grinnell, Macalester ও Wooster-এর নিজস্ব ফ্রি ফর্ম আছে।",
  until: untilOf(CSS_PROFILE_EN),
};

/* ---------- what to send ---------- */

export const NO_GPA =
  "ফর্মে আপনার GPA চাওয়া হবে, মানে যুক্তরাষ্ট্রের স্কেলে গড়। আপনার স্কুল বা কলেজ যুক্তরাষ্ট্রের স্কেলে গড় না দিলে Common App বলে ঘরটি খালি রাখতে। নিজে হিসাব করে বসাবেন না।";
export const ANY_OFFICIAL = `[Common App বলে](${COMMON_APP}), আপনার পড়াশোনার রেকর্ড দেখতে পারেন, স্কুল বা কলেজের এমন যেকোনো কর্মকর্তাকে আপনি আমন্ত্রণ জানাতে পারেন।`;
export const TWO_TEACHERS =
  "অনেক বিশ্ববিদ্যালয় দুটি আলাদা বিষয়ের দুজন শিক্ষকের রেকমেন্ডেশন লেটার চায়। যে দুজন আপনার চিন্তার ধরন জানেন, তাঁদের বেছে নিন; যাঁদের পদ সবচেয়ে বড়, তাঁদের নয়। তাঁদের এক মাস সময় দিন, আর লেখার মতো কোনো প্রজেক্ট বা ক্লাসের কোনো মুহূর্তের কথা মনে করিয়ে দিন।";
export const ACTIVITIES =
  "ক্লাবের তালিকা থাকতেই হবে, এমন নয়। [Common App-এ](https://www.commonapp.org/apply/first-year-students) চাকরি, শখ আর পরিবারের দায়িত্বও ধরা হয়।";
export const ENGLISH_YEARS =
  "ইংরেজিতে পড়ানো হয় এমন স্কুলে তিন বছর পড়লে [Princeton](https://admission.princeton.edu/apply/international-students) ইংরেজি দক্ষতার পরীক্ষা চায় না, আর দুই বছর পড়লে [Yale](https://admissions.yale.edu/standardized-testing) চায় না।";
export const NOT_YOUR_WORK =
  "নকল করা essay জমা দেওয়া বা AI-এর লেখা নিজের বলে চালানোকে [Common App](https://www.commonapp.org/fraud-policy) জালিয়াতি হিসেবে ধরে।";

/* ---------- dates: fall 2028 entry ---------- */

export const PATTERN =
  "আগামী বছরের তারিখ এখনো বের হয়নি, তাই এ বছরের তারিখ দেখে এগুলো অনুমান করা হয়েছে। আগস্টে প্রতিটি মিলিয়ে নিন।";
export const APPLYING: readonly Calendar[] = [
  ["1 আগস্ট 2027", "Common App খোলে। এটি একটিই ফর্ম, শত শত বিশ্ববিদ্যালয় তা গ্রহণ করে।"],
  [
    "আগস্ট থেকে অক্টোবর 2027",
    "দরকার হলে আবার SAT দিন। College Board-এর সম্ভাব্য তারিখ 28 আগস্ট, 18 সেপ্টেম্বর ও 9 অক্টোবর।",
  ],
  [
    "1 থেকে 15 নভেম্বর 2027",
    "আগাম আবেদনের ডেডলাইন। Early Decision বাধ্যতামূলক: সুযোগ পেলে আপনাকে সেখানেই ভর্তি হতে হবে। পরিবার কত টাকা দিতে পারবে তা না জেনে এতে সই করবেন না।",
  ],
  [
    "নভেম্বর 2027 থেকে ফেব্রুয়ারি 2028",
    "আর্থিক সহায়তার ফর্ম জমা দেওয়ার সময়। অনেক বিশ্ববিদ্যালয়ে এর ডেডলাইন আর আবেদনের ডেডলাইন একই দিনে, তাই দুটি তারিখই লিখে রাখুন।",
  ],
  ["1 থেকে 15 জানুয়ারি 2028", "বেশির ভাগ নিয়মিত আবেদনের ডেডলাইন।"],
  ["মার্চ 2028-এর শেষ দিকে", "বেশির ভাগ উত্তর আসে।"],
];
export const AFTER_YES: Calendar = [
  "ভর্তির প্রস্তাব গ্রহণ করার সঙ্গে সঙ্গে",
  "আপনার I-20 চেয়ে নিন, ভিসার জন্য এই ফর্মটি লাগে। ভিসা ইন্টারভিউয়ের তারিখও নিয়ে নিন।",
];
export const YOUR_MIDNIGHT: Block = {
  p: "Common App-এ ডেডলাইন শেষ হয় আপনি যেখানে আছেন সেখানকার সময় রাত 11:59-এ, বিশ্ববিদ্যালয়ের সময়ে নয়। আর্থিক সহায়তার ফর্মের নিয়ম আলাদা হতে পারে, তাই একটি একটি করে দেখে নিন।",
};

/* ---------- dates: still open for fall 2027 ---------- */

export const STILL_OPEN: Block = {
  p: "Fall 2027-এর জন্য এখনো সময় আছে, তবে সব জায়গায় নয়। নিচের বিশ্ববিদ্যালয়গুলো নতুন বছর শুরু হওয়ার পরেও প্রথম বর্ষের আন্তর্জাতিক শিক্ষার্থীদের আবেদন নেয়। শুরু করার আগে বিশ্ববিদ্যালয়ের নিজের পেজে তারিখটি দেখে নিন, কারণ Common App-এর মতো তালিকায় আন্তর্জাতিক শিক্ষার্থীদের তারিখ ভুল থাকতে পারে।",
};
export const LATE: readonly List[] = [
  { text: "Bates: 10 জানুয়ারি, আবেদন ফ্রি।", until: untilOf(LATE_EN[0]) },
  {
    text: "Grinnell, Macalester ও Oberlin: 15 জানুয়ারি, আবেদন ফ্রি। Grinnell ও Oberlin আর্থিক সহায়তার ফর্মও সেদিনই চায়, আর Macalester চায় 22 জানুয়ারির মধ্যে। CSS Profile-এর জন্য অপেক্ষা না করে তাদের নিজস্ব ফ্রি ফর্ম ব্যবহার করুন।",
    until: untilOf(LATE_EN[1]),
  },
  {
    text: "[Wooster](https://wooster.edu/admissions/financial-aid/international-students): 15 ফেব্রুয়ারি, আবেদন ফ্রি। তারা এমন পরিবার খোঁজে, যারা খরচের 40% থেকে 50% দিতে পারবে।",
    until: untilOf(LATE_EN[2]),
  },
  {
    text: "[Michigan State](https://admissions.msu.edu/apply/international): 1 এপ্রিল, আর আগে উত্তর পেতে চাইলে 1 ফেব্রুয়ারি।",
    until: untilOf(LATE_EN[3]),
  },
  {
    text: "[Roanoke College](https://www.roanoke.edu/admissions/international_student_admissions/international_dates_and_deadlines): 15 এপ্রিল, আবেদন ফ্রি।",
    until: untilOf(LATE_EN[4]),
  },
  {
    text: "[University of Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/): 3 মে, আর কাগজপত্র 10 মে-র মধ্যে। ফি $90।",
    until: untilOf(LATE_EN[5]),
  },
  "[Iowa State](https://www.iastate.edu/admission-and-aid/admissions/international-students): নির্দিষ্ট কোনো ডেডলাইন নেই, তবে অন্তত $49,300 আছে এমন ব্যাংক স্টেটমেন্ট চায়।",
];

/* ---------- the visa ---------- */

export const DEPOSIT =
  "সিট ধরে রাখতে ডিপোজিট দেওয়ার আগে জেনে নিন, ভিসা না হলে টাকা ফেরত পাবেন কি না।";
export const VISA_FEES: Block = {
  p: "ভর্তির প্রস্তাব গ্রহণ করার পর বিশ্ববিদ্যালয় দেখে নেয় আপনি খরচ দিতে পারবেন কি না, তারপর I-20 নামের ফর্ম পাঠায়। এরপর যুক্তরাষ্ট্র সরকারের দুটি ফি দিতে হয়: শিক্ষার্থীদের তথ্য রাখার ব্যবস্থা [SEVIS-এর জন্য $350](https://www.ice.gov/sevis/i901), আর [ভিসার জন্য $185](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-C/part-22/section-22.1)। 2025 সালের একটি আইনে ভিসা ইস্যু হওয়ার সময় আরও অন্তত $250 ফি যোগ হয়েছে। কিছু কনস্যুলেট [এটি নেওয়া শুরু করেছে বলে জানা গেছে](https://www.bu.edu/isso/2026/05/19/visa-integrity-fee/), তাই টাকাটা হাতে রাখুন।",
};
export const APPLY_SOON =
  "**I-20 হাতে পেলেই ভিসার আবেদন করুন।** 2026 সালের ডিসেম্বরে সই হওয়া এক আদেশের কারণে [অপেক্ষা আরও লম্বা হতে পারে](https://thepienews.com/us-state-department-warns-of-longer-visa-processing-times/) বলে যুক্তরাষ্ট্রের পররাষ্ট্র দপ্তর সতর্ক করেছে।";
export const SOCIAL_MEDIA =
  "**আপনার সোশ্যাল মিডিয়াও দেখা হয়।** গত পাঁচ বছরে ব্যবহার করা অ্যাকাউন্টগুলোর নাম আবেদনকারীদের দিতে হয়, আর সেগুলো [পাবলিক করে রাখতে বলা হয়](https://iss.washington.edu/screening-and-vetting-for-visa-applicants/)।";
export const FOUR_YEARS =
  "**হয়তো কোথাও পড়েছেন যে শিক্ষার্থীরা মাত্র চার বছর থাকতে পারবে।** নিয়মটি কখনো চালুই হয়নি। [2026 সালের নভেম্বরে আদালত তা বাতিল করেছে](https://www.nafsa.org/legal-defense-DS)। সরকার এখনো আপিল করতে পারে, তাই রওনা হওয়ার আগে বিশ্ববিদ্যালয়কে জিজ্ঞেস করে নিন।";

/* ---------- help ---------- */

export const AGENTS: readonly Block[] = [
  {
    p: "এজেন্টদের ব্যাপারে সাবধান থাকুন। [যুক্তরাষ্ট্র সরকার বলে](https://studyinthestates.dhs.gov/students/get-started/what-is-a-commission-based-recruiter), স্টুডেন্ট ভিসা পেতে এজেন্ট লাগে না। এমন কারও কাছ থেকে সরে আসুন, যে:",
  },
  {
    list: [
      "বলে আপনাকে ভর্তি করিয়ে দিতে পারবে। কোনো এজেন্ট ভর্তির সিদ্ধান্তে প্রভাব ফেলতে পারে না।",
      "আপনার essay লিখে দিতে বা কোনো কাগজ বানিয়ে দিতে চায়। একটি জাল কাগজের জন্য এই ভিসা তো বটেই, পরের ভিসাও হারাতে পারেন।",
      "আপনার I-20 নিজের কাছে রাখতে চায়, বা বিশ্ববিদ্যালয়কে আপনার ইমেইল ঠিকানার জায়গায় নিজেরটা দেয়।",
    ],
  },
];
export const CHECK_THE_COLLEGE: Block = {
  p: "কোনো বিশ্ববিদ্যালয়ে টাকা পাঠানোর আগে দুটি জিনিস দেখে নিন: সেটি [স্বীকৃত (accredited)](https://ope.ed.gov/dapip/) কি না, আর সেটির [আন্তর্জাতিক শিক্ষার্থী ভর্তি করার অনুমতি](https://studyinthestates.dhs.gov/school-search) আছে কি না।",
};
export const FREE_TEST_BUTTON: Block = { test: "ফ্রি প্র্যাকটিস টেস্ট দিন" };
export const CLOSING: readonly Block[] = [
  {
    p: "সব একসঙ্গে করতে হবে না, আর একা একাও করতে হবে না। এখানে কিছু অস্পষ্ট বা পুরোনো মনে হলে [আমাদের জানান](/contact), আমরা ঠিক করে দেব।",
  },
  FREE_TEST_BUTTON,
];
