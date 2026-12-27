// shared.ts in Urdu, name for name: what is true for every country's students, for Pakistan's guide. Links and
// dates are the English ones; guides.test.ts fails when the two disagree.
import {
  COMMON_APP,
  CSS_PROFILE as CSS_PROFILE_EN,
  GRID,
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
  "University of California کے Davis کیمپس میں ایک سال کا خرچ [تقریباً $77,000 سے $97,000](https://www.ucdavis.edu/admissions/cost) ہے، اور بین الاقوامی طلبہ کے لیے مالی امداد بہت کم ہے۔";
export const UC_NO_SAT =
  "University of California اس وقت SAT کا اسکور نہیں دیکھتی، اور اسے بدلنا ہے یا نہیں، اس کا [فیصلہ 2027 کے وسط تک](https://www.universityofcalifornia.edu/academic-senate-review-admissions) کرے گی۔";

export const CHANCES_TABLE: readonly Block[] = [
  {
    p: "امریکہ کے لیے سب سے اچھا اندازہ اس سے ہوتا ہے کہ ہر یونیورسٹی کتنے بین الاقوامی طلبہ کو داخلہ دیتی ہے۔ یہ اعداد و شمار یونیورسٹیوں کی اپنی سالانہ رپورٹوں سے لیے گئے ہیں۔",
  },
  {
    chances:
      "یہ اعداد امریکہ سے باہر رہنے والے ان طلبہ کے ہیں جنہوں نے خزاں 2025 سے شروع ہونے والے پہلے سال میں داخلے کے لیے اپلائی کیا (Harvard: خزاں 2024)۔ پہلے سال کی آدھی کلاس کا اسکور SAT کے ان دو نمبروں کے درمیان تھا۔ اس میں اسکور بھیجنے والے تمام طلبہ شامل ہیں، صرف بین الاقوامی نہیں۔ مالی امداد کے اعداد تمام بین الاقوامی انڈرگریجویٹ طلبہ کے ہیں۔",
  },
  {
    p: "دیکھیں کہ ٹیبل میں اوپر سے نیچے تک کتنا فرق ہے۔ Bowdoin نے تقریباً 80 بین الاقوامی امیدواروں میں سے 1 کو داخلہ دیا، اور Michigan State نے 10 میں سے تقریباً 9 کو۔ شروعات پیسوں کے حساب سے کریں: پہلے طے کریں کہ آپ کا گھرانہ ہر سال کتنا دے سکتا ہے، پھر وہ یونیورسٹیاں ڈھونڈیں جو باقی خرچ اٹھا سکیں۔ ان میں سے چند ایسی چنیں جہاں داخلہ مشکل ہے، چند درمیانے درجے کی، اور کم از کم دو ایسی جہاں داخلہ ملنے کا اچھا امکان ہو۔",
  },
  {
    p: "آخری کالم بھی دیکھیں۔ جن یونیورسٹیوں میں داخلہ سب سے مشکل ہے، اکثر وہی سب سے زیادہ مالی مدد دیتی ہیں۔ کچھ بڑی سرکاری یونیورسٹیاں داخلہ آسانی سے دے دیتی ہیں، مگر پھر تقریباً سارا خرچ آپ سے مانگتی ہیں۔",
  },
];

/* ---------- the SAT ---------- */

export const SAT_REQUIRED: Block = {
  p: "کچھ یونیورسٹیاں اسکور کے بغیر آپ کی درخواست پڑھتی ہی نہیں۔ [Harvard](https://college.harvard.edu/admissions/apply/application-requirements)، [Yale](https://admissions.yale.edu/standardized-testing)، Brown اور Cornell میں اب SAT یا ACT لازمی ہے۔ خزاں 2028 میں پڑھائی شروع کرنے والوں کے لیے [Princeton](https://admission.princeton.edu/apply/standardized-testing) میں بھی لازمی ہوگا۔",
};
export const WASHINGTON_AND_LEE =
  "[Washington and Lee](https://www.wlu.edu/admissions/apply/test-optional-policy) جن بین الاقوامی طلبہ کو داخلہ دیتی ہے، ان کی پوری مالی ضرورت پوری کرتی ہے۔ دوسرے ملکوں کے قومی تعلیمی نظام میں پڑھنے والوں سے وہ کہتی ہے کہ اگر ٹیسٹ دے سکیں تو اسکور بھیجنے پر سنجیدگی سے غور کریں۔";
export const HARVARD_GRADES =
  "[Harvard](https://college.harvard.edu/admissions/apply/application-requirements) کا کہنا ہے کہ دنیا بھر کے اسکول اتنے مختلف طریقوں سے نمبر دیتے ہیں کہ صرف گریڈز کا آپس میں موازنہ کرنا مشکل ہے۔";
export const CORNELL_STUDY: Block = {
  p: "[Cornell](https://irp.dpb.cornell.edu/wp-content/uploads/2024/04/Test-Score-Task-Force-update-release.pdf) نے ان سالوں کا جائزہ لیا جب اسکور بھیجنا یا نہ بھیجنا طلبہ کی مرضی پر تھا۔ انجینئرنگ میں اپلائی کرنے والوں میں سے 30% نے اسکور بھیجا تھا، لیکن جنہیں داخلہ ملا، ان میں سے 61% نے بھیجا تھا۔ اسکور بھیجنے والے طلبہ اکثر دوسری چیزوں میں بھی مضبوط ہوتے ہیں۔ پھر بھی، گریڈز اور دوسرے عوامل کو مدِنظر رکھنے کے بعد Cornell نے یہی پایا کہ اسکور بھیجنے سے داخلے کا امکان بڑھا۔ یہ تحقیق تمام امیدواروں کے بارے میں ہے، صرف بین الاقوامی طلبہ کے بارے میں نہیں۔",
};
export const NEXT_TEST: Block = {
  p: "اگر آپ ان دنوں اپلائی کر رہے ہیں تو اگلا ٹیسٹ 6 مارچ 2027 کو ہے، اور رجسٹریشن 19 فروری تک کرانی ہوگی۔ جنوری اور فروری کی آخری تاریخوں کے لیے تب تک دیر ہو چکی ہوگی، لیکن جو یونیورسٹی بعد میں فیصلہ کرتی ہے، وہاں یہ اسکور کام آ سکتا ہے۔ اس لیے ہر یونیورسٹی سے پوچھ لیں۔",
  until: untilOf(NEXT_TEST_EN),
};
export const KARMAN_TEST =
  "Karman کا مفت پریکٹس ٹیسٹ، جو SAT کی طرح انگریزی میں ہے، آپ کو 1600 میں سے اسکور دیتا ہے اور دکھاتا ہے کہ کن مہارتوں (skills) میں سب سے زیادہ پوائنٹس کٹ رہے ہیں۔ یوں پتا چل جاتا ہے کہ پہلے کس چیز کی تیاری کرنی ہے۔";

/* ---------- money ---------- */

export const NEED: Block = {
  p: "یونیورسٹی کی ویب سائٹ پر لکھا خرچ مالی امداد سے پہلے کا ہوتا ہے۔ اس میں سے آپ کو کتنا دینا پڑ سکتا ہے، یہ دو اصطلاحوں پر منحصر ہے۔ need-blind یونیورسٹی میں مالی مدد مانگنے سے داخلے کے فیصلے پر کوئی اثر نہیں پڑتا۔ need-aware یونیورسٹی میں پڑ سکتا ہے۔",
};
export const NEED_LISTS: readonly Points[] = [
  [
    "need-blind، اور آپ کی پوری مالی ضرورت پوری کرتی ہیں",
    "ان میں Harvard، [Yale](https://admissions.yale.edu/international)، [Princeton](https://admission.princeton.edu/apply/international-students)، [Brown](https://finaid.brown.edu/apply/first-year-international)، [Bowdoin](https://www.bowdoin.edu/admissions/apply/international-students/index.html) اور [Washington and Lee](https://www.wlu.edu/admissions/financial-aid/types-of-aid/international-student-aid) شامل ہیں۔",
  ],
  [
    "need-aware، اور داخلہ دے دیں تو آپ کی پوری مالی ضرورت پوری کرتی ہیں",
    "ان میں Cornell، [Northwestern](https://undergradaid.northwestern.edu/help-support/international-students/)، [Lafayette](https://admissions.lafayette.edu/apply/international-students/)، [Bates](https://www.bates.edu/admission/apply/international-students/)، [Grinnell](https://www.grinnell.edu/admission/apply/international)، [Vassar](https://www.vassar.edu/admission/apply/international) اور [Oberlin](https://www.oberlin.edu/admissions-and-aid/financial-aid/applying-aid-international-students) شامل ہیں۔",
  ],
];
export const scoreAwards = (slug: string): Points => [
  "اسکالرشپ جو آپ کے اسکور سے طے ہوتی ہے",
  `University of Alabama اور University of Mississippi ایک ٹیبل شائع کرتی ہیں کہ کس SAT اسکور پر کتنے ڈالر ملتے ہیں۔ [دیکھیں کہ آپ کے اسکور پر کتنے بنتے ہیں](/sat-prep/${slug}/ur#spw-worth)۔`,
];
export const FULL_NEED: Block = {
  p: "“پوری مالی ضرورت” (full need) وہ رقم ہے جو یونیورسٹی کے اپنے حساب سے آپ کا گھرانہ نہیں دے سکتا۔ یہ وہ رقم نہیں جو گھر والے خود کہیں کہ ہم نہیں دے سکتے۔ اس لیے گھر میں اصل رقم پر جلد بات کر لیں۔",
};
export const ASK_FOR_AID =
  "**مالی امداد داخلے کی درخواست کے ساتھ ہی مانگیں۔** Cornell، Washington and Lee، Vassar، Bates، Grinnell، Northwestern اور کچھ دوسری یونیورسٹیوں میں اگر اس وقت امداد نہ مانگی جائے تو بعد میں نہیں مانگی جا سکتی۔";
export const FREE_TO_APPLY = `**اپلائی کرنا مفت بھی ہو سکتا ہے۔** Common App پر [650 سے زیادہ کالج اور یونیورسٹیاں](${COMMON_APP}) بین الاقوامی طلبہ سے درخواست کی کوئی فیس نہیں لیتیں۔ Bates، Grinnell، Macalester، Oberlin اور Wooster ان میں سے پانچ ہیں۔`;
export const FEE_WAIVER = `**اگر فیس ہو تو fee waiver مانگیں،** یعنی فیس کی معافی۔ بین الاقوامی طلبہ کو یہ معافی دینی ہے یا نہیں، ہر یونیورسٹی خود طے کرتی ہے، اور [اس ٹیبل](${GRID}) میں لکھا ہے کہ کون سی دیتی ہے۔ Harvard کہتی ہے کہ معافی مانگنے سے آپ کی درخواست پر برا اثر نہیں پڑتا۔`;
export const AID_PAPERS =
  "**کاغذات تیار رکھیں۔** گھر والوں سے عام طور پر انکم ٹیکس ریٹرن، یا یہ تحریری بیان کہ وہ ریٹرن فائل نہیں کرتے، ملازمت کی جگہ سے خط، اور بینک اسٹیٹمنٹ مانگی جاتی ہیں۔ اگر آپ کے والدین کھیتی باڑی کرتے ہیں یا ان کا چھوٹا کاروبار ہے، تو پوچھیں کہ یونیورسٹی ان کاغذات کی جگہ کیا قبول کرتی ہے۔";
export const CSS_PROFILE: List = {
  text: "**CSS Profile اس سیزن میں مفت ہے۔** بہت سی یونیورسٹیاں مالی امداد کے لیے College Board کا یہ فارم استعمال کرتی ہیں۔ یہ ابھی آف لائن ہے اور [15 جنوری کو اس کے بحال ہونے کی توقع ہے](https://newsroom.collegeboard.org/securityupdate)، اور اس سال کی درخواستوں کے لیے اس کی فیس معاف ہے۔ اگر آپ نے 22 نومبر سے پہلے فارم شروع کیا تھا اور جمع نہیں کرایا، تو دوبارہ شروع کرنا ہوگا۔ Bates، Grinnell، Macalester اور Wooster کے اپنے مفت فارم ہیں۔",
  until: untilOf(CSS_PROFILE_EN),
};

/* ---------- what to send ---------- */

export const NO_GPA =
  "فارم میں آپ کا GPA پوچھا جائے گا، یعنی امریکی اسکیل پر گریڈز کا اوسط۔ اگر آپ کا اسکول یا کالج GPA نہیں دیتا تو Common App کہتی ہے کہ وہ خانہ خالی چھوڑ دیں۔ خود حساب لگا کر نہ لکھیں۔";
export const ANY_OFFICIAL = `[Common App کے مطابق](${COMMON_APP}) آپ اسکول کے کسی بھی ایسے ذمہ دار فرد کو دعوت (invite) بھیج سکتے ہیں جس کی رسائی آپ کے تعلیمی ریکارڈ تک ہو۔`;
export const TWO_TEACHERS =
  "بہت سی یونیورسٹیاں دو مختلف مضامین کے اساتذہ سے سفارشی خط (recommendation letters) مانگتی ہیں۔ وہ دو استاد چنیں جو جانتے ہوں کہ آپ سوچتے کیسے ہیں، وہ نہیں جن کا عہدہ سب سے بڑا ہو۔ انہیں ایک مہینہ دیں، اور کوئی پروجیکٹ یا کلاس کا کوئی واقعہ یاد دلائیں جس کے بارے میں وہ لکھ سکیں۔";
export const ACTIVITIES =
  "کلبوں کی فہرست ہونا ضروری نہیں۔ [Common App میں](https://www.commonapp.org/apply/first-year-students) نوکری، مشغلے اور گھر کی ذمہ داریاں بھی گنی جاتی ہیں۔";
export const ENGLISH_YEARS =
  "انگریزی میں پڑھانے والے اسکول میں تین سال پڑھا ہو تو [Princeton](https://admission.princeton.edu/apply/international-students) انگریزی کا ٹیسٹ نہیں مانگتی، اور [Yale](https://admissions.yale.edu/standardized-testing) دو سال کے بعد نہیں مانگتی۔";
export const NOT_YOUR_WORK =
  "نقل کیا ہوا مضمون، یا AI کی لکھی ہوئی تحریر جو اپنی بنا کر دی جائے، [Common App کے نزدیک](https://www.commonapp.org/fraud-policy) دھوکا دہی (fraud) ہے۔";

/* ---------- dates: fall 2028 entry ---------- */

export const PATTERN =
  "تاریخیں اس سال کے حساب سے لکھی ہیں، کیونکہ اگلے سال کی ابھی نہیں آئیں۔ اگست میں ہر تاریخ دوبارہ چیک کریں۔";
export const APPLYING: readonly Calendar[] = [
  ["1 اگست 2027", "Common App کھلتی ہے۔ یہ ایک ہی فارم ہے جسے سینکڑوں یونیورسٹیاں قبول کرتی ہیں۔"],
  [
    "اگست سے اکتوبر 2027",
    "ضرورت ہو تو SAT دوبارہ دیں۔ College Board کے مطابق ٹیسٹ 28 اگست، 18 ستمبر اور 9 اکتوبر کو متوقع ہیں۔",
  ],
  [
    "1 سے 15 نومبر 2027",
    "جلد اپلائی کرنے والوں کی آخری تاریخیں۔ Early Decision میں آپ پابند ہوتے ہیں: داخلہ مل جائے تو وہیں جانا ہوتا ہے۔ جب تک گھر والوں کو معلوم نہ ہو کہ وہ کتنا دے سکتے ہیں، اس پر دستخط نہ کریں۔",
  ],
  [
    "نومبر 2027 سے فروری 2028",
    "مالی امداد کے فارم جمع کرانے کا وقت۔ بہت سی یونیورسٹیوں میں یہ وہی دن ہوتا ہے جو داخلے کی درخواست کا ہے، اس لیے دونوں تاریخیں لکھ لیں۔",
  ],
  ["1 سے 15 جنوری 2028", "عام داخلوں کی زیادہ تر آخری تاریخیں۔"],
  ["مارچ 2028 کے آخر میں", "زیادہ تر جواب آ جاتے ہیں۔"],
];
export const AFTER_YES: Calendar = [
  "پیشکش قبول کرتے ہی",
  "یونیورسٹی سے I-20 مانگیں، یعنی وہ فارم جو ویزے کے لیے ضروری ہے، اور اپنے ویزا انٹرویو کا وقت لیں۔",
];
export const YOUR_MIDNIGHT: Block = {
  p: "Common App پر آخری تاریخ آپ کے اپنے شہر کے وقت کے مطابق رات 11:59 پر ختم ہوتی ہے، یونیورسٹی کے وقت پر نہیں۔ مالی امداد کے فارموں کا اصول الگ ہو سکتا ہے، اس لیے ہر فارم کو الگ سے چیک کریں۔",
};

/* ---------- dates: still open for fall 2027 ---------- */

export const STILL_OPEN: Block = {
  p: "خزاں 2027 کے لیے ابھی وقت ہے، مگر ہر جگہ نہیں۔ یہ یونیورسٹیاں نئے سال کے بعد بھی پہلے سال کے بین الاقوامی طلبہ کی درخواستیں لیتی ہیں۔ شروع کرنے سے پہلے تاریخ یونیورسٹی کے اپنے پیج پر دیکھ لیں، کیونکہ Common App جیسی فہرستیں بین الاقوامی طلبہ کے معاملے میں غلط ہو سکتی ہیں۔",
};
export const LATE: readonly List[] = [
  { text: "Bates: 10 جنوری، اور اپلائی کرنے کی کوئی فیس نہیں۔", until: "2027-01-10" },
  {
    text: "Grinnell، Macalester اور Oberlin: 15 جنوری، اور اپلائی کرنے کی کوئی فیس نہیں۔ Grinnell اور Oberlin کو مالی امداد کا فارم بھی اسی دن چاہیے، اور Macalester کو 22 جنوری تک۔ ان کے اپنے مفت فارم استعمال کریں اور CSS Profile کا انتظار نہ کریں۔",
    until: "2027-01-15",
  },
  {
    text: "[Wooster](https://wooster.edu/admissions/financial-aid/international-students): 15 فروری، اور اپلائی کرنے کی کوئی فیس نہیں۔ اسے ایسے گھرانوں کی تلاش ہوتی ہے جو خرچ کا 40% سے 50% دے سکیں۔",
    until: "2027-02-15",
  },
  {
    text: "[Michigan State](https://admissions.msu.edu/apply/international): 1 اپریل، یا جلد جواب کے لیے 1 فروری۔",
    until: "2027-04-01",
  },
  {
    text: "[Roanoke College](https://www.roanoke.edu/admissions/international_student_admissions/international_dates_and_deadlines): 15 اپریل، اور اپلائی کرنے کی کوئی فیس نہیں۔",
    until: "2027-04-15",
  },
  {
    text: "[University of Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/): 3 مئی، اور کاغذات 10 مئی تک۔ فیس $90 ہے۔",
    until: "2027-05-03",
  },
  "[Iowa State](https://www.iastate.edu/admission-and-aid/admissions/international-students): کوئی مقررہ آخری تاریخ نہیں، لیکن اسے ایسی بینک اسٹیٹمنٹ چاہیے جس میں کم از کم $49,300 ہوں۔",
];

/* ---------- the visa ---------- */

export const DEPOSIT =
  "اپنی سیٹ پکی کرنے کے لیے ڈپازٹ دینے سے پہلے پوچھ لیں کہ ویزا نہ ملا تو یہ رقم واپس ہوگی یا نہیں۔";
export const VISA_FEES: Block = {
  p: "پیشکش قبول کرنے کے بعد یونیورسٹی دیکھتی ہے کہ آپ خرچ اٹھا سکتے ہیں یا نہیں، اور پھر ایک فارم بھیجتی ہے جسے I-20 کہتے ہیں۔ اس کے بعد امریکی حکومت کی دو فیسیں دینی ہوتی ہیں: [SEVIS کے لیے $350](https://www.ice.gov/sevis/i901)، جو طلبہ کے ریکارڈ کا نظام ہے، اور [ویزے کے لیے $185](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-C/part-22/section-22.1)۔ 2025 کے ایک قانون کے تحت ویزا جاری ہونے پر کم از کم $250 کی ایک اور فیس ہے۔ اطلاعات کے مطابق کچھ قونصل خانوں نے [یہ فیس لینی شروع کر دی ہے](https://www.bu.edu/isso/2026/05/19/visa-integrity-fee/)، اس لیے یہ رقم تیار رکھیں۔",
};
export const APPLY_SOON =
  "**I-20 ملتے ہی ویزے کے لیے اپلائی کریں۔** امریکی محکمۂ خارجہ نے [خبردار کیا ہے کہ انتظار لمبا ہو سکتا ہے](https://thepienews.com/us-state-department-warns-of-longer-visa-processing-times/)۔ اس کی وجہ ایک صدارتی حکم نامہ ہے جس پر دسمبر 2026 میں دستخط ہوئے۔";
export const SAME_MONEY = "**مالی وسائل کے وہی ثبوت ساتھ لے جائیں** جو یونیورسٹی کو دکھائے تھے۔";
export const SOCIAL_MEDIA =
  "**آپ کا سوشل میڈیا بھی دیکھا جاتا ہے۔** درخواست دینے والوں سے پچھلے پانچ سال میں استعمال کیے گئے اکاؤنٹس پوچھے جاتے ہیں، اور [انہیں پبلک کرنے کو کہا جاتا ہے](https://iss.washington.edu/screening-and-vetting-for-visa-applicants/)۔";
export const FOUR_YEARS =
  "**شاید آپ کہیں پڑھیں کہ طلبہ صرف چار سال رہ سکتے ہیں۔** یہ ضابطہ کبھی نافذ نہیں ہوا۔ ایک عدالت نے [نومبر 2026 میں اسے کالعدم کر دیا](https://www.nafsa.org/legal-defense-DS)، لیکن حکومت اب بھی اپیل کر سکتی ہے، اس لیے سفر سے پہلے اپنی یونیورسٹی سے پوچھ لیں۔";

/* ---------- help ---------- */

export const AGENTS: readonly Block[] = [
  {
    p: "ایجنٹوں کے معاملے میں احتیاط کریں۔ [امریکی حکومت کا کہنا ہے](https://studyinthestates.dhs.gov/students/get-started/what-is-a-commission-based-recruiter) کہ اسٹوڈنٹ ویزے کے لیے ایجنٹ کی ضرورت نہیں۔ ایسے ہر شخص سے دور رہیں جو:",
  },
  {
    list: [
      "کہے کہ وہ آپ کو داخلہ دلوا سکتا ہے۔ داخلے کے فیصلے پر کسی ایجنٹ کا اثر نہیں ہوتا۔",
      "آپ کا مضمون (essay) لکھنے یا کوئی کاغذ بنا کر دینے کی بات کرے۔ ایک جعلی کاغذ کی وجہ سے یہ ویزا بھی جا سکتا ہے اور آگے کے ویزے بھی۔",
      "آپ کا I-20 اپنے پاس رکھنا چاہے، یا یونیورسٹی کو آپ کے بجائے اپنا ای میل ایڈریس دے۔",
    ],
  },
];
export const CHECK_THE_COLLEGE: Block = {
  p: "کسی یونیورسٹی کو پیسے بھیجنے سے پہلے دو چیزیں دیکھ لیں: وہ [منظور شدہ (accredited)](https://ope.ed.gov/dapip/) ہو، اور اسے [بین الاقوامی طلبہ کو داخلہ دینے کی اجازت](https://studyinthestates.dhs.gov/school-search) ہو۔",
};
export const CLOSING: readonly Block[] = [
  {
    p: "یہ سب ایک ساتھ کرنا ضروری نہیں، اور اکیلے کرنا بھی ضروری نہیں۔ اگر یہاں کوئی بات واضح نہ ہو یا پرانی ہو چکی ہو، تو [ہمیں بتائیں](/contact) تاکہ ہم اسے ٹھیک کر دیں۔",
  },
  { test: "مفت پریکٹس ٹیسٹ دیں" },
];
export const FREE_TEST_BUTTON: Block = { test: "مفت پریکٹس ٹیسٹ دیں" };
