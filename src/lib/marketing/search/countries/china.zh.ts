// China's page in Simplified Chinese (china.ts, line for line: same links, same last days, same numbers). Written by
// one reader, who went over it a second time against the English. Nobody who speaks Chinese has read it
// (docs/search/README.md). SAT, AP, ACT, College Board, HKEAA, the universities' short names and the test centers'
// names stay in Latin letters, as a student meets them on a form. The mainland is 内地, as it is called beside
// Hong Kong and Macau; a space stands between Chinese characters and a number or a Latin word.
import type { CountryPage } from "./types";

const HKU =
  "https://admissions.hku.hk/sites/default/files/2026-09/HKU-International-Admissions-Information-2027.pdf";
const HKUST =
  "https://join.hkust.edu.hk/admissions/international-qualifications?general_requirement=All";
const CUHK =
  "https://admission.cuhk.edu.hk/application/overseas-other-qualifications-non-local-international-team/requirements/";
const DKU = "https://admissions.dukekunshan.edu.cn/en/test-optional-policy/";
const NYU_SHANGHAI = "https://shanghai.nyu.edu/page/how-apply";
const POLICIES =
  "https://satsuite.collegeboard.org/sat/registration/international-testing/policies";

const BOUNDARY = "HKU 把它称为 2027 年入学的“预期下限”，并说明高于这个分数并不保证录取。";

export const CHINA_ZH: CountryPage = {
  title: "从中国内地考 SAT：香港、澳门考点一览 | Karman Prep",
  description:
    "写给中国内地的学生：香港和澳门哪里还有 SAT 考位，哪些考点加收 24 美元，以及 HKU、HKUST、CUHK 为 2027 年入学公布的 SAT 分数。",
  headline: "在中国备考 SAT",
  lede: "College Board 的名单上，内地没有 SAT 考点，所以内地学生要去香港或澳门这两个中国的特别行政区参加考试。在这里可以看到每个考试日哪里有考位、哪些考点加收 24 美元，以及一个分数能申请附近的哪些大学。",
  trip: {
    headline: "考位在哪里",
    text: "选一个考试日，就能看到 College Board 在香港和澳门列出的每一个考点：哪些加收 24 美元的考点费，哪些在我们查看名单那天已显示没有考位。",
    pick: "考试日期",
    places: { hongkong: "香港", macau: "澳门" },
    venues: "考点",
    rooms: "考场",
    full: "无考位的考场",
    seats: "显示有考位",
    noSeat: "显示无考位",
    someSeats: "{rooms} 个考场中 {full} 个无考位",
    roomsAt: "{rooms} 个考场",
    fee: "加收 24 美元",
    noFee: "不在 24 美元名单上",
    feeAll:
      "这里的每个考点都在 College Board 加收 24 美元的考点名单上，所以考一次 SAT 要 135 美元。",
    feeSome:
      "标有“加收 24 美元”的考点，考一次 SAT 要 135 美元。其余考点在我们查看时不在 College Board 的加收名单上；College Board 说，最新情况请联系考点。",
    feeNone:
      "我们查看时，这里没有考点在 College Board 加收 24 美元的名单上。College Board 说，最新情况请联系考点。",
    read: "来自 College Board 的考点搜索，查看日期：{day}。",
    after: "考位可能一天之内就没了，也可能又放出来。这些标记只能作参考，订行程之前请再搜索一次。",
    act: "第一次考就专程跑一趟，花费不小。先在家测出自己的分数：",
  },
  home: {
    label: "香港与内地",
    how: "HKU 的数字是它 2027 年招生手册里所说的“预期下限”（expected lower boundary）：一个 SAT 分数，和一组 AP 考试成绩列在一起，针对持美式高中文凭的学生。它们不是录取分数线。左右两端都有的横条，是一届学生中分数居中的那一半，HKUST 和 Duke Kunshan 各有一条。两个 1190 是申请的最低分。参加高考的学生申请这些大学走的是另一条途径，这里的数字都不适用于那条途径。",
    programs: [
      {
        at: "香港大学（HKU）",
        name: "国际商业及环球管理",
        least: 1560,
        note: `HKU 列出的组合是：4 门 AP 达到 5 分并加 SAT 1560，或 7 门 AP 达到 5 分。${BOUNDARY}`,
        url: HKU,
      },
      {
        at: "香港大学（HKU）",
        name: "计量金融；BBA（法学）及 LLB",
        least: 1520,
        note: `HKU 列出的组合是：4 门 AP 达到 5 分并加 SAT 1520，或 6 门 AP 达到 5 分。${BOUNDARY}`,
        url: HKU,
      },
      {
        at: "香港大学（HKU）",
        name: "内外全科医学士（MBBS）",
        least: 1500,
        note: `HKU 列出的组合是：6 门 AP 达到 5 分并加 SAT 1500，这个专业没有列第二种组合。${BOUNDARY}`,
        url: HKU,
      },
      {
        at: "香港大学（HKU）",
        name: "工商管理（BBA）；经济金融",
        least: 1500,
        note: `HKU 列出的组合是：4 门 AP 达到 5 分并加 SAT 1500，或 6 门 AP 达到 5 分。${BOUNDARY}`,
        url: HKU,
      },
      {
        at: "香港大学（HKU）",
        name: "法学士（LLB）；心理学",
        least: 1500,
        note: `HKU 列出的组合是：3 门 AP 达到 5 分并加 SAT 1500，或 5 门 AP 达到 5 分。${BOUNDARY}`,
        url: HKU,
      },
      {
        at: "香港大学（HKU）",
        name: "工程：土木、机械、计算机、电机",
        least: 1500,
        note: `HKU 列出的组合是：3 门 AP 达到 4 分并加 SAT 1500，或 3 门 AP 达到 4 分、另加 2 门达到 3 分。${BOUNDARY}`,
        url: HKU,
      },
      {
        at: "香港大学（HKU）",
        name: "社会科学",
        least: 1460,
        note: `HKU 列出的组合是：3 门 AP 达到 4 分并加 SAT 1460，或 5 门 AP 达到 4 分。${BOUNDARY}`,
        url: HKU,
      },
      {
        at: "香港大学（HKU）",
        name: "理学；计算与数据科学",
        least: 1400,
        note: `HKU 列出的组合是：3 门 AP 达到 5 分并加 SAT 1400，或 3 门 AP 达到 5 分、另加 2 门达到 4 分。${BOUNDARY}`,
        url: HKU,
      },
      {
        at: "香港大学（HKU）",
        name: "文学；建筑学；护理学",
        least: 1380,
        note: `HKU 列出的组合是：3 门 AP 达到 3 分并加 SAT 1380，或 5 门 AP 达到 3 分。${BOUNDARY}`,
        url: HKU,
      },
      {
        at: "昆山杜克大学（Duke Kunshan）",
        name: "录取的国际学生，2029 届",
        range: [1510, 1540],
        note: "Duke Kunshan 给出的是它录取的 2029 届国际学生中 SAT 分数居中的那一半。它的国际招生页面没有说明内地申请者如何评审，所以请向 Duke Kunshan 问清哪些规定适用于你。",
        url: DKU,
      },
      {
        at: "香港科技大学（HKUST）",
        name: "2026 年入学新生中居中的一半",
        range: [1480, 1540],
        note: "HKUST 把它列为 2026 年入学新生的中间 50% 分数区间，是全校的数字，不分专业。页面没有说明这些学生是被录取的还是实际入学的。",
        url: HKUST,
      },
      {
        at: "香港科技大学（HKUST）",
        name: "申请最低分",
        least: 1190,
        note: "另须高中毕业，并有 2 门 AP 达到 3 分或以上。这是 HKUST 接受申请的最低分，远低于它实际招收的学生的分数。它没有公布单科最低分。",
        url: HKUST,
      },
      {
        at: "香港中文大学（CUHK）",
        name: "申请最低分",
        least: 1190,
        note: "另须有高中文凭，并有 2 门 AP 各达到 3 分。阅读与写作部分达到 590 分，即满足 CUHK 的英语要求。这是最低分，CUHK 在这个页面上没有按专业公布 SAT 分数。",
        url: CUHK,
      },
    ],
  },
  use: {
    headline: "附近的大学怎样看你的分数",
    list: [
      {
        name: "香港大学（HKU）",
        rule: "对 2027 年入学、以 AP 成绩申请的学生，它的规定是至少 3 门 AP，再加 SAT 或另外 2 门 AP。AP English Language and Composition、Research 和 Seminar 不计入。它为每个专业公布了一个预期下限，称这些分数对入学具有竞争力，并说明高于它并不保证录取。往年录取的学生中，SAT 最高分是 1600。",
        url: HKU,
      },
      {
        name: "香港科技大学（HKUST）",
        rule: "持美式高中文凭申请的一种方式：高中毕业，SAT 总分 1190 或以上，并有 2 门 AP 各达到 3 分或以上。它公布的 2026 年入学新生居中一半的分数是 1480 至 1540。",
        now: { text: "2027 年入学的申请到 2027 年 6 月 30 日结束。", until: "2027-06-30" },
        url: HKUST,
      },
      {
        name: "香港中文大学（CUHK）",
        rule: "持美国高中文凭的最低要求是 SAT 总分 1190（满分 1600），并有 2 门 AP 各达到 3 分。阅读与写作部分达到 590 分，即满足它的英语要求。它不通过这个计划接受应届高考生，并说明他们必须通过全国普通高校统一招生计划申请。",
        url: CUHK,
      },
      {
        name: "昆山杜克大学（Duke Kunshan University）",
        rule: "在它录取的 2029 届国际学生中，SAT 分数居中的一半是 1510 至 1540。申请时可以自行填报分数，录取则以考试机构寄送的核实成绩为准。",
        url: DKU,
      },
      {
        name: "上海纽约大学（NYU Shanghai）",
        rule: "它要求提交五类成绩中的一类，SAT 排在名单的第一位。其余是 ACT、三门 AP 考试成绩、IB 文凭，或经认可的全国性考试成绩。它的 SAT 代码是 2562。截止日期是：Early Decision I 为 11 月 1 日，Early Decision II 为 1 月 1 日，Regular Decision 为 1 月 5 日，页面上没有写年份。",
        url: NYU_SHANGHAI,
      },
    ],
    ask: "这些规定针对持美式高中文凭并有 AP 成绩的学生。参加高考的学生申请香港的大学走的是另一条途径，那部分我们没有查阅。",
  },
  money: [],
  school: {
    headline: "AP 还是高考：你走哪条路",
    items: [
      [
        "如果你读的是 AP 课程",
        "HKU、HKUST 和 CUHK 都为持美式高中文凭、有 AP 和 SAT 成绩的学生列出了规定。HKU 要求在 SAT 之外至少有 3 门 AP。HKUST 和 CUHK 要求 2 门，达到 3 分或以上。CUHK 请就读非高考课程的内地学生参照其学历所属国家的要求。",
      ],
      [
        "如果你要参加高考",
        "CUHK 不通过它的国际招生计划接受应届高考生：它说明他们必须通过全国普通高校统一招生计划申请。HKUST 为内地高考生另设了一个页面。本页的 SAT 数字不适用于那条途径。",
      ],
      [
        "HKU 不计入的科目",
        "AP English Language and Composition、AP Research 和 AP Seminar 不计入它要求的 AP 门数。提交 ACT 成绩的学生，学校可以参照同等水平的成绩来考虑。",
      ],
    ],
  },
  taking: {
    headline: "从中国内地去考 SAT",
    clash: {
      "2027-03-06": "离高考大约三个月，高考预计 6 月 7 日开始。",
      "2027-05-01": "离高考大约五周，高考预计 6 月 7 日开始。",
      "2027-06-05": "高考前两天，高考预计 6 月 7 日开始。HKUST 的申请到 6 月 30 日结束。",
    },
    best: {
      text: "3 月 6 日的考场最多：香港 11 个考场，澳门 7 个考点。12 月 26 日那天，香港 11 个考场中有 7 个显示无考位，澳门 7 个考点中还有 6 个显示有考位。如果你要参加高考，就别选 6 月 5 日：它在高考预计开考的前两天。",
      until: "2027-03-06",
    },
    centers:
      "College Board 的考点搜索在 2027 年 3 月 6 日、5 月 1 日和 6 月 5 日这三个考试日，都没有列出内地的考点。3 月的名单我们是在 2026 年 10 月 3 日查看的，另外两个是在 12 月 27 日。我们没有找到 College Board 说明原因的页面，所以本页也不作解释。考位在香港和澳门，本页顶部的名单列出了每个考试日的每一个考点。",
    cities: [
      "香港：3 月 6 日 11 个考场，5 月 1 日 6 个，6 月 5 日 2 个",
      "澳门：3 月 6 日 7 个考点，5 月 1 日 2 个，6 月 5 日 8 个",
    ],
    pay: "College Board 名单上的每个香港考点，以及澳门的大多数考点，都加收 24 美元的考点费，合计 135 美元。City University of Macau、Macau Fong Chong School of Taipa 和 Pui Ching Middle School 在我们查看时不在加收名单上。College Board 说，最新情况请联系考点。费用以美元收取。我们没有找到说明如何从内地刷卡支付这笔费用的官方页面，所以报名前请先向你的银行确认。",
    id: "College Board 有两条规定，却没有说明从内地来的学生适用哪一条。到本国以外考试的学生，必须出示有效护照。在香港的 HKEAA 考点，只接受有效的、由政府签发的带照片证件，学生证不行。它的证件页面没有专门针对澳门的规定。订行程之前，请向 HKEAA 或 College Board 问清他们接受你的哪种证件：护照，还是港澳通行证。",
  },
  questions: [
    [
      "在中国内地能考 SAT 吗？",
      "我们查看时，College Board 的考点搜索在 2027 年 3 月 6 日、5 月 1 日和 6 月 5 日都没有列出那里的考点。它的页面没有说明原因，我们也没有找到成文的规定，所以做计划之前请自己再搜索一次。学生会去香港或澳门考试，College Board 在那里为 3 月 6 日列出了 11 个考场和 7 个考点。",
    ],
    [
      "去香港还是去澳门？",
      "香港在 3 月 6 日的考场最多，有 11 个，之后变少：5 月 1 日 6 个，6 月 5 日 2 个。它们全都加收 24 美元，而且显示无考位的考场大多是 HKEAA 的。澳门在 3 月 6 日有 7 个考点，5 月 1 日 2 个，6 月 5 日 8 个；我们查看名单时，除一个之外都显示有考位。College Board 请在香港考试的学生不要联系考点。",
    ],
    [
      "1500 分够上 HKU 吗？",
      "1500 是 HKU 为 2027 年入学在医学、法学和 BBA 等专业旁边列出的数字，每个都配有一组 AP 考试成绩。HKU 把它称为预期下限，也就是它认为有竞争力的分数，并说明高于它并不保证录取。往年录取的学生中，SAT 最高分是 1600。",
    ],
    [
      "我要参加高考，这些数字适用于我吗？",
      "不适用。它们针对持美式高中文凭并有 AP 成绩的申请者。CUHK 不通过那个计划接受应届高考生，HKUST 为高考生另设了一个页面。SAT 成绩在美国的大学仍然有用：本页顶部按专业分类的名单，列出了这些大学所录取学生的分数。",
    ],
    [
      "要自己带电脑吗？",
      "要。带一台 Windows 或 Mac 笔记本电脑，或者一台 iPad，并装好 Bluebook 应用。系统需要 Windows 11（24H2）、macOS 15 或 iPadOS 18，或更新的版本。手机和自己的 Chromebook 都不能用。如果没有设备，可以向 College Board 申请借用：先报名，再在考试前至少 30 天提出申请。需要一位非家庭成员的成年人确认你的申请，而且不一定获批。",
    ],
  ],
  help: {
    text: "College Board 请在香港考试的学生不要联系考点，并请他们查阅香港考试及评核局（HKEAA）的信息。",
    link: ["College Board 关于在美国境外考试的规定", POLICIES],
  },
  checked: "核对日期：2026 年 12 月 27 日。",
};
