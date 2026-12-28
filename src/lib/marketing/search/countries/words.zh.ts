// words.ts in Simplified Chinese, name for name: the words China's page shares with every other country's. Nobody
// who speaks Chinese has read them (docs/search/README.md). A space stands between Chinese characters and a number
// or a Latin word, and the punctuation is full width.
import { nextGoal, pointsTo, reachOf, whoIs } from "../programs";
import { FEE_ABROAD, FEES_ABROAD } from "../sat-tests";
import type { CountryWords } from "./words";

/** "9,500 美元": the amount as the mainland writes it, with the currency after the number. */
const dollars = (n: number) => `${n.toLocaleString("en-US")} 美元`;

export const ZH: CountryWords = {
  yours: "你的 SAT 分数",
  wrong: "SAT 总分在 400 到 1600 之间。",
  noScore: "我还没有 SAT 成绩",
  plan: "获取你的学习计划",
  portal: "进入我的学习主页",
  planFor: (goal) => (goal ? `获取冲刺 ${goal} 分的学习计划` : "获取你的学习计划"),
  test: "免费做一套模拟考试",
  colleges: "查看 168 所美国大学的平均分",

  study: "你想学什么专业？",
  fields: {
    computing: "计算机",
    engineering: "工程",
    business: "商科",
    science: "理科",
    nursing: "护理与药学",
    aid: "全额助学金",
  },
  comma: "，",
  lands: { lebanon: "黎巴嫩", italy: "意大利", saudi: "沙特阿拉伯", hongkong: "香港" },
  programNames: {
    "Information Sciences": "信息科学",
    "Computer Science": "计算机科学",
    "Computing and Information": "计算与信息",
    "Computing and Data Science": "计算与数据科学",
    "SAT admission": "凭 SAT 录取",
    "Grainger Engineering": "工程（Grainger）",
    Engineering: "工程",
    "Science and Engineering": "理学与工程",
    "Swanson Engineering": "工程（Swanson）",
    "Gies Business": "商科（Gies）",
    Business: "商科",
    "Carlson Business": "商科（Carlson）",
    "Farmer Business": "商科（Farmer）",
    "Daniels Business": "商科（Daniels）",
    "Economics and business": "经济与商科",
    "Liberal Arts and Sciences": "文理学院",
    "Biological Sciences": "生物科学",
    "Environmental and Biological Sciences": "环境与生物科学",
    Science: "理科",
    Biology: "生物",
    Pharmacy: "药学",
    Nursing: "护理",
    "Every major": "所有专业",
  },
  number: (p) =>
    p.range
      ? `${p.range[0]}–${p.range[1]}`
      : p.least
        ? `${p.least} 及以上`
        : p.cut
          ? `录取分数线 ${p.cut}`
          : `平均 ${p.average}`,
  also: {
    aub: "这是提前择优录取的最低分：10 月 31 日前申请，最晚用 10 月的 SAT 成绩。常规录取没有公布最低分。如果你持美式高中文凭，就申请大一（freshman），那里提前录取的最低分是 1100。学校接受拼分：各部分取你不同考试日中的最高分。",
    bocconi: "每个部分至少 520 分，且来自同一次考试。数学与人工智能专业要求 Math 部分 600 分。",
    kfupm: "1350 分必须来自同一次考试。你还要通过学校自己的数学考试，而且 1350 分并不保证有名额。",
    ap3: "这适用于以 AP 考试成绩申请的学生：这个分数，再加三门 5 分的 AP。学校把它称为预期下限。",
  },
  alsoNow: {
    kfupm: {
      text: "2027 年的申请只在 2 月 1 日至 11 日开放，所以你需要在 3 月的 SAT 之前拿到成绩。",
      until: "2027-02-11",
    },
  },
  // a space beside a Latin name, none beside a Chinese one or its bracket
  readAt: (at) =>
    `查看${/^[\w.&'-]/.test(at) ? " " : ""}${at}${/[\w.&'-]$/.test(at) ? " " : ""}的官方页面`,
  aim: (p, score) => {
    const goal = nextGoal(p, score);
    const who = whoIs(p, ZH.programNames[p.name] ?? p.name, ZH.comma);
    if (score < reachOf(p)) {
      const gap = pointsTo(reachOf(p), score);
      return p.range ? `${who}：距离区间下限还差 ${gap} 分。` : `${who}：还差 ${gap} 分。`;
    }
    if (goal) return `${who}：你已在区间内。再提高 ${goal - score} 分就到区间上限。`;
    return p.range ? `${who}：你已高于这个区间。` : `${who}：你的总分已达到 ${reachOf(p)}。`;
  },
  reached: (n, all, gap) =>
    n
      ? `你的分数已达到这 ${all} 项中的 ${n} 项。${gap ? `下一项还差 ${gap} 分。` : ""}点选一项，把它设为你的目标。`
      : `最接近的一项还差 ${gap} 分。点选一项，把它设为你的目标。`,
  how: "每个横条是一个专业所录取学生中分数居中的那一半：四分之一的学生低于它，四分之一高于它。大学只统计提交了成绩的学生。没有右端的横条，从大学公布的最低分开始。点选一项，看它适用于谁。",
  howAid:
    "这些大学表示，无论学生来自哪个国家，都会满足每位被录取学生的全部经济需求。每个横条是提交了成绩的学生中分数居中的那一半。每所大学自行核算你的需求，截止日期也各不相同。Brown 只资助在申请入学时就同时申请资助的学生。",

  worth: "你的分数值多少奖学金",
  worthText:
    "这两所美国大学公布了 SAT 分数对应的国际学生奖学金金额。提交入学申请就会自动参评，不用另填表格。",
  year: (n) => (n ? `每年 ${dollars(n)}` : "暂时没有"),
  yearShort: dollars,
  step: (gap, n) => `再提高 ${gap} 分：每年 ${dollars(n)}`,
  topped: "已是表中最高一档",
  base: "只凭 GPA",
  tier: (from) => `${from}+`,
  awardColumns: ["SAT", "每年"],
  mississippi:
    "适用于按美国算法 GPA 在 3.5 至 3.74 之间的学生，2026-27 学年，最多四年。这个 GPA 不交 SAT 成绩也有 9,500 美元，两项中取较高的一项。GPA 达到 3.75，只凭 GPA 就有 12,000 美元或更多。",
  alabama:
    "适用于按美国算法 GPA 在 3.5 或以上的学生，成绩须来自同一次考试。正式成绩必须由 College Board 寄送。这是 2027 年秋季入学的金额。优先截止日期是 2026 年 12 月 4 日，之后要看剩余的资金。",
  money: "其他值得了解的资助",

  where: "考点",
  cost: "费用与付款",
  costText: `在这里考 SAT 的费用是 ${FEE_ABROAD} 美元：报名费 ${FEES_ABROAD.register} 美元，加上在美国境外考试的 ${FEES_ABROAD.abroad} 美元。逾期报名另加 ${FEES_ABROAD.late} 美元。College Board 公布的这些费用适用到 2027 年 6 月。`,
  id: "要带什么",
  testDay: "SAT",
  registerBy: (city) => `报名截止（${city}时间）`,
  clash: "同一时期还有什么",
  noCenter: "没有列出考点",
  late: (when) => `逾期报名，另加 ${FEES_ABROAD.late} 美元：${when}`,
  closed: "报名已截止",
  questions: "常见问题",
  start: {
    headline: "找到你的起点分数",
    text: "免费在线做一套完整的模拟考试，和 SAT 一样用英语作答。你会看到自己在 1600 分制下的成绩，以及让你丢分最多的技能。",
  },
  checked: "核对日期：2026 年 12 月 24 日。",
  find: "搜索考点",
};
