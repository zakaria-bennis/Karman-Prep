// shared.ts in Arabic, name for name: what is true for every country's students, for the guides that have an
// Arabic version. Links and dates are the English ones; guides.test.ts fails when the two disagree.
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
  "[جامعة كاليفورنيا (University of California)](https://www.universityofcalifornia.edu/about-uc/information-center/admissions-source-school)";
export const UC_COST =
  "وتتكلف السنة في فرع Davis [من نحو $77,000 إلى $97,000](https://www.ucdavis.edu/admissions/cost)، والدعم المالي للطلاب الدوليين قليل جدًا.";
export const UC_NO_SAT =
  "ولا تنظر جامعة كاليفورنيا إلى درجات SAT حاليًا، و[ستقرر بحلول منتصف 2027](https://www.universityofcalifornia.edu/academic-senate-review-admissions) إن كانت ستغير ذلك.";

export const CHANCES_TABLE: readonly Block[] = [
  {
    p: "في الولايات المتحدة، أفضل مؤشر هو عدد الطلاب الدوليين الذين تقبلهم كل جامعة. وهذه الأرقام مأخوذة من التقارير السنوية للجامعات نفسها.",
  },
  {
    chances:
      "المتقدمون إلى السنة الأولى من المقيمين خارج الولايات المتحدة، لخريف 2025 (Harvard: خريف 2024). حصل نصف طلاب السنة الأولى الذين أرسلوا درجاتهم على درجة بين رقمي SAT المذكورين، ويشمل ذلك كل من أرسل درجته، وليس الطلاب الدوليين وحدهم. أما أرقام الدعم المالي فتخص الطلاب الدوليين في كل سنوات البكالوريوس، لا السنة الأولى وحدها.",
  },
  {
    p: "لاحظ الفرق الكبير بين أول الجدول وآخره. قبلت Bowdoin نحو 1 من كل 80 متقدمًا دوليًا، وقبلت Michigan State ما يقرب من 9 من كل 10. ابدأ بالمال: احسب ما تستطيع أسرتك دفعه كل سنة، ثم ابحث عن جامعات يمكن أن تغطي الباقي. ومن بينها اختر بعض الجامعات الصعبة، وبعض الجامعات المتوسطة، وجامعتين على الأقل من المرجح أن تقبلاك.",
  },
  {
    p: "انظر أيضًا إلى العمود الأخير. كثيرًا ما تكون الجامعات الأصعب في القبول هي الأكثر دعمًا للطلاب ماليًا. وبعض الجامعات الحكومية الكبيرة تقبلك بسهولة، ثم تطلب منك دفع التكلفة كلها تقريبًا.",
  },
];

/* ---------- the SAT ---------- */

export const SAT_REQUIRED: Block = {
  p: "بعض الجامعات لن تقرأ طلبك دون درجة اختبار. تشترط [Harvard](https://college.harvard.edu/admissions/apply/application-requirements) و[Yale](https://admissions.yale.edu/standardized-testing) وBrown وCornell الآن درجة SAT أو ACT. وستشترطها [Princeton](https://admission.princeton.edu/apply/standardized-testing) أيضًا على من يبدؤون الدراسة في خريف 2028.",
};
export const WASHINGTON_AND_LEE =
  "تغطي [Washington and Lee](https://www.wlu.edu/admissions/apply/test-optional-policy) الاحتياج المالي الكامل للطلاب الدوليين الذين تقبلهم، وتنصح طلاب الأنظمة الدراسية الوطنية خارج أمريكا بأن يفكروا جديًا في إرسال درجة إذا كان بإمكانهم أداء الاختبار.";
export const HARVARD_GRADES =
  "وتقول [Harvard](https://college.harvard.edu/admissions/apply/application-requirements) إن طرق منح الدرجات تختلف كثيرًا بين مدارس العالم، حتى إن المقارنة بالدرجات المدرسية وحدها صعبة.";
export const CORNELL_STUDY: Block = {
  p: "درست [Cornell](https://irp.dpb.cornell.edu/wp-content/uploads/2024/04/Test-Score-Task-Force-update-release.pdf) السنوات التي كان فيها قرار إرسال الدرجة متروكًا للطالب. في الهندسة، أرسل 30% من المتقدمين درجاتهم، لكن نسبة من أرسلوها بين المقبولين كانت 61%. ومن يرسلون درجاتهم يكونون في كثير من الأحيان متفوقين في جوانب أخرى أيضًا. وحتى بعد مراعاة الدرجات المدرسية وعوامل أخرى، وجدت Cornell أن إرسال الدرجة يزيد احتمال القبول. وتشمل الدراسة كل المتقدمين، وليس الطلاب الدوليين وحدهم.",
};
export const NEXT_TEST: Block = {
  p: "إذا كنت تتقدم الآن، فالاختبار القادم في 6 مارس 2027، وآخر موعد للتسجيل 19 فبراير. هذا متأخر عن مواعيد التقديم في يناير وفبراير، لكنه قد يفيدك في جامعة تتخذ قرارها بعد ذلك، فاسأل كل جامعة.",
  until: untilOf(NEXT_TEST_EN),
};
export const KARMAN_TEST =
  "اختبار Karman التجريبي المجاني، وهو بالإنجليزية مثل SAT، يعطيك درجتك الحقيقية ويوضح المهارات التي تُفقدك أكبر عدد من النقاط، فتعرف بماذا تبدأ.";

/* ---------- money ---------- */

export const NEED: Block = {
  p: "السعر المكتوب على موقع الجامعة هو السعر قبل الدعم المالي. وهناك مصطلحان يحددان كم قد تدفع منه. في الجامعات التي تتبع نظام need-blind، لا يؤثر طلب الدعم المالي في قرار قبولك. وفي الجامعات التي تتبع نظام need-aware، قد يؤثر.",
};
export const NEED_LISTS: readonly Points[] = [
  [
    "need-blind، وتغطي احتياجك المالي الكامل",
    "منها Harvard و[Yale](https://admissions.yale.edu/international) و[Princeton](https://admission.princeton.edu/apply/international-students) و[Brown](https://finaid.brown.edu/apply/first-year-international) و[Bowdoin](https://www.bowdoin.edu/admissions/apply/international-students/index.html) و[Washington and Lee](https://www.wlu.edu/admissions/financial-aid/types-of-aid/international-student-aid).",
  ],
  [
    "need-aware، وتغطي احتياجك المالي الكامل إذا قبلتك",
    "منها Cornell و[Northwestern](https://undergradaid.northwestern.edu/help-support/international-students/) و[Lafayette](https://admissions.lafayette.edu/apply/international-students/) و[Bates](https://www.bates.edu/admission/apply/international-students/) و[Grinnell](https://www.grinnell.edu/admission/apply/international) و[Vassar](https://www.vassar.edu/admission/apply/international) و[Oberlin](https://www.oberlin.edu/admissions-and-aid/financial-aid/applying-aid-international-students).",
  ],
];
export const scoreAwards = (slug: string): Points => [
  "منحة تحددها درجتك",
  `تنشر University of Alabama وUniversity of Mississippi جدولًا بدرجات SAT وما يقابلها من مبالغ بالدولار. [اعرف كم تساوي درجتك](/sat-prep/${slug}/ar#spw-worth).`,
];
export const FULL_NEED: Block = {
  p: "«الاحتياج المالي الكامل» هو ما تحسب الجامعة أن أسرتك لا تستطيع دفعه، وليس ما تقول أسرتك إنها لا تستطيع دفعه. لذلك من الأفضل أن تتحدثوا في البيت مبكرًا عن أرقام حقيقية.",
};
export const ASK_FOR_AID =
  "**اطلب الدعم المالي عند التقديم.** في Cornell وWashington and Lee وVassar وBates وGrinnell وNorthwestern وغيرها، إذا لم تطلبه وقتها فلن تستطيع طلبه بعد ذلك.";
export const FREE_TO_APPLY = `**التقديم قد يكون مجانيًا.** [أكثر من 650 جامعة](${COMMON_APP}) على Common App لا تطلب أي رسوم تقديم من الطلاب الدوليين. وBates وGrinnell وMacalester وOberlin وWooster خمس منها.`;
export const FEE_WAIVER = `**إذا كانت هناك رسوم تقديم، فاطلب الإعفاء منها (fee waiver)،** أي ألا تدفعها. كل جامعة تقرر إن كانت تقبل طلب الإعفاء من الطلاب الدوليين، و[هذا الجدول](${GRID}) يوضح الجامعات التي تقبله. وتقول Harvard إن طلب الإعفاء لن يُحسب ضدك.`;
export const AID_PAPERS =
  "**جهّز الأوراق.** يُطلب من الأسر عادةً الإقرارات الضريبية أو إفادة بأنها لا تقدم إقرارات، وخطاب من جهة العمل، وكشوف حساب بنكية. وإذا كان والداك يعملان في الزراعة أو يديران مشروعًا صغيرًا، فاسأل الجامعة عما تقبله بدلًا منها.";
export const CSS_PROFILE: List = {
  text: "**استمارة CSS Profile مجانية هذا الموسم.** تستخدم جامعات كثيرة هذه الاستمارة من College Board لطلب الدعم المالي. وهي غير متاحة على الإنترنت الآن، و[من المتوقع أن تعود في 15 يناير](https://newsroom.collegeboard.org/securityupdate)، دون رسوم لطلبات هذا العام. وإذا كنت قد بدأت استمارة قبل 22 نوفمبر ولم ترسلها، فعليك أن تبدأ من جديد. ولدى Bates وGrinnell وMacalester وWooster استمارات مجانية خاصة بها.",
  until: untilOf(CSS_PROFILE_EN),
};

/* ---------- what to send ---------- */

export const NO_GPA =
  "وستطلب استمارة التقديم معدلك التراكمي (GPA)، وهو متوسط على المقياس الأمريكي. إذا كانت مدرستك لا تصدر هذا المعدل، فتعليمات Common App هي ترك الخانة فارغة. لا تحسبه بنفسك.";
export const ANY_OFFICIAL = `[تقول Common App](${COMMON_APP}) إن بإمكانك دعوة أي مسؤول في المدرسة يستطيع الاطلاع على سجلك الدراسي.`;
export const TWO_TEACHERS =
  "تطلب جامعات كثيرة خطابي توصية من مدرسَين لمادتين مختلفتين. اختر من يعرفان طريقة تفكيرك، وليس من يشغلان أكبر المناصب. امنحهما شهرًا، وذكّرهما بمشروع أو موقف في الفصل يمكنهما الكتابة عنه.";
export const ACTIVITIES =
  "لا تحتاج إلى قائمة من الأندية الطلابية. [تحتسب Common App](https://www.commonapp.org/apply/first-year-students) أيضًا العمل والهوايات والمسؤوليات العائلية.";
export const ENGLISH_YEARS =
  "لا تطلب [Princeton](https://admission.princeton.edu/apply/international-students) اختبار لغة بعد ثلاث سنوات في مدرسة تدرّس بالإنجليزية، ولا تطلبه [Yale](https://admissions.yale.edu/standardized-testing) بعد سنتين.";
export const NOT_YOUR_WORK =
  "[تعتبر Common App](https://www.commonapp.org/fraud-policy) المقال المنقول، أو النص الذي كتبه الذكاء الاصطناعي وقُدّم على أنه من كتابتك، احتيالًا.";

/* ---------- dates: fall 2028 entry ---------- */

export const PATTERN =
  "التواريخ مبنية على مواعيد هذا العام، لأن مواعيد العام القادم لم تُعلن بعد. وفي أغسطس، راجع كل موعد منها.";
export const APPLYING: readonly Calendar[] = [
  ["1 أغسطس 2027", "يفتح التقديم على Common App، وهي استمارة واحدة تقبلها مئات الجامعات."],
  [
    "من أغسطس إلى أكتوبر 2027",
    "أعد اختبار SAT إذا احتجت إلى ذلك. تتوقع College Board عقد اختبارات في 28 أغسطس و18 سبتمبر و9 أكتوبر.",
  ],
  [
    "من 1 إلى 15 نوفمبر 2027",
    "آخر مواعيد التقديم المبكر. نظام Early Decision ملزم: إذا قبلتك الجامعة، فعليك الالتحاق بها. لا توقّع عليه قبل أن تعرف أسرتك كم تستطيع أن تدفع.",
  ],
  [
    "من نوفمبر 2027 إلى فبراير 2028",
    "مواعيد تسليم استمارات الدعم المالي. في جامعات كثيرة يكون هذا هو موعد التقديم نفسه، فاكتب الموعدين عندك.",
  ],
  ["من 1 إلى 15 يناير 2028", "معظم المواعيد النهائية للتقديم العادي."],
  ["أواخر مارس 2028", "تصل معظم الردود."],
];
export const AFTER_YES: Calendar = [
  "بمجرد قبولك العرض",
  "اطلب استمارة I-20، وهي الاستمارة التي تحتاج إليها للتأشيرة، واحجز موعد المقابلة.",
];
export const YOUR_MIDNIGHT: Block = {
  p: "على Common App، ينتهي الموعد النهائي في الساعة 11:59 مساءً بتوقيت المكان الذي أنت فيه، لا بتوقيت الجامعة. وقد يختلف الأمر في استمارات الدعم المالي، فراجعها واحدة واحدة.",
};

/* ---------- dates: still open for fall 2027 ---------- */

export const STILL_OPEN: Block = {
  p: "ما زال هناك وقت للتقديم لخريف 2027، لكن ليس في كل الجامعات. الجامعات التالية تستقبل طلبات الطلاب الدوليين للسنة الأولى بعد رأس السنة. راجع الموعد على صفحة الجامعة نفسها قبل أن تبدأ، لأن قوائم مثل قائمة Common App قد تكون خاطئة بالنسبة إلى الطلاب الدوليين.",
};
export const LATE: readonly List[] = [
  { text: "Bates: 10 يناير، والتقديم مجاني.", until: "2027-01-10" },
  {
    text: "Grinnell وMacalester وOberlin: 15 يناير، والتقديم مجاني. وتطلب Grinnell وOberlin استمارة الدعم المالي في اليوم نفسه، وتطلبها Macalester في موعد أقصاه 22 يناير. استخدم استماراتها المجانية الخاصة، ولا تنتظر CSS Profile.",
    until: "2027-01-15",
  },
  {
    text: "[Wooster](https://wooster.edu/admissions/financial-aid/international-students): 15 فبراير، والتقديم مجاني. وتبحث عن أسر تستطيع دفع 40% إلى 50% من التكلفة.",
    until: "2027-02-15",
  },
  {
    text: "[Michigan State](https://admissions.msu.edu/apply/international): 1 أبريل، أو 1 فبراير للحصول على رد في وقت أبكر.",
    until: "2027-04-01",
  },
  {
    text: "[Roanoke College](https://www.roanoke.edu/admissions/international_student_admissions/international_dates_and_deadlines): 15 أبريل، والتقديم مجاني.",
    until: "2027-04-15",
  },
  {
    text: "[University of Houston](https://www.uh.edu/undergraduate-admissions/apply/international/international-freshman/): 3 مايو، على أن تصل مستنداتك في موعد أقصاه 10 مايو. ورسوم التقديم $90.",
    until: "2027-05-03",
  },
  "[Iowa State](https://www.iastate.edu/admission-and-aid/admissions/international-students): لا يوجد موعد نهائي ثابت، لكنها تطلب كشف حساب بنكي لا يقل رصيده عن $49,300.",
];

/* ---------- the visa ---------- */

export const NORTH_AFRICA_REFUSALS =
  "ويذكر أحد التقارير أن متوسط نسب رفض تأشيرات الدراسة في دول شمال أفريقيا بلغ [64% في 2025](https://shorelight.widen.net/s/gggtjq8lwp/sl_white-paper_beyond-the-interview_26_lr). وقد تكون نسبة بلدك مختلفة كثيرًا.";
export const DEPOSIT =
  "وقبل أن تدفع مبلغ حجز المقعد (deposit)، اسأل إن كنت ستسترده في حالة رفض التأشيرة.";
export const VISA_FEES: Block = {
  p: "بعد أن تقبل عرض الجامعة، تتأكد الجامعة من قدرتك على الدفع وترسل إليك استمارة اسمها I-20. ثم تدفع رسمين للحكومة الأمريكية: [$350 لنظام SEVIS](https://www.ice.gov/sevis/i901)، وهو نظام سجلات الطلاب، و[$185 للتأشيرة](https://www.ecfr.gov/current/title-22/chapter-I/subchapter-C/part-22/section-22.1). ويضيف قانون صدر في 2025 رسمًا آخر لا يقل عن $250 عند إصدار التأشيرة. وتفيد تقارير بأن بعض القنصليات [بدأت تحصيله](https://www.bu.edu/isso/2026/05/19/visa-integrity-fee/)، فاحتفظ بالمبلغ جاهزًا.",
};
export const APPLY_SOON =
  "**قدّم على التأشيرة بمجرد أن تصلك استمارة I-20.** فقد [حذرت وزارة الخارجية الأمريكية من فترات انتظار أطول](https://thepienews.com/us-state-department-warns-of-longer-visa-processing-times/) بسبب أمر تنفيذي وُقّع في ديسمبر 2026.";
export const SAME_MONEY = "**أحضر إثباتات القدرة المالية نفسها** التي قدمتها إلى الجامعة.";
export const SOCIAL_MEDIA =
  "**حساباتك على مواقع التواصل الاجتماعي جزء من الفحص.** يُسأل المتقدمون عن الحسابات التي استخدموها في السنوات الخمس الأخيرة، و[يُطلب منهم جعلها عامة](https://iss.washington.edu/screening-and-vetting-for-visa-applicants/).";
export const FOUR_YEARS =
  "**قد تقرأ أن الطالب لا يستطيع البقاء أكثر من أربع سنوات.** هذه القاعدة لم تُطبَّق قط. فقد [ألغتها محكمة في نوفمبر 2026](https://www.nafsa.org/legal-defense-DS)، وما زال بإمكان الحكومة أن تستأنف الحكم، فاسأل جامعتك قبل السفر.";

/* ---------- help ---------- */

export const AGENTS: readonly Block[] = [
  {
    p: "احذر من الوسطاء ومكاتب التقديم. [تقول الحكومة الأمريكية](https://studyinthestates.dhs.gov/students/get-started/what-is-a-commission-based-recruiter) إنك لا تحتاج إلى وسيط للحصول على تأشيرة دراسة. ابتعد عن أي شخص:",
  },
  {
    list: [
      "يقول إن بإمكانه ترتيب قبولك في الجامعة. لا يستطيع أي وسيط التأثير في ذلك.",
      "يعرض أن يكتب مقالك أو يصنع لك مستندًا. ورقة مزورة واحدة قد تُضيع عليك هذه التأشيرة وما بعدها.",
      "يريد الاحتفاظ باستمارة I-20 الخاصة بك، أو يعطي الجامعة بريده الإلكتروني بدلًا من بريدك.",
    ],
  },
];
export const CHECK_THE_COLLEGE: Block = {
  p: "قبل إرسال أي أموال إلى جامعة، تأكد من أمرين: أنها [معتمدة](https://ope.ed.gov/dapip/)، وأنها [مصرح لها بقبول الطلاب الدوليين](https://studyinthestates.dhs.gov/school-search).",
};
export const CLOSING: readonly Block[] = [
  {
    p: "لست مضطرًا إلى إنجاز كل هذا مرة واحدة، ولا إلى إنجازه وحدك. إذا وجدت هنا شيئًا غير واضح أو معلومة قديمة، [فأخبرنا](/contact) حتى نصححها.",
  },
  { test: "بدء الاختبار التجريبي المجاني" },
];
export const FREE_TEST_BUTTON: Block = { test: "بدء الاختبار التجريبي المجاني" };
