// words.ts in Korean, name for name: the words South Korea's page shares with every other country's, in the same
// polite 해요체 as the page. Nobody who speaks Korean has read them (docs/search/README.md).
import { nextGoal, pointsTo, reachOf, whoIs } from "../programs";
import { FEE_ABROAD, FEES_ABROAD } from "../sat-tests";
import type { CountryWords } from "./words";

/** "9,500달러": Korean keeps the comma between thousands and puts the currency after the number. */
const dollars = (n: number) => `${n.toLocaleString("en-US")}달러`;

export const KO: CountryWords = {
  yours: "내 SAT 점수",
  wrong: "SAT 점수는 400점에서 1600점 사이예요.",
  noScore: "아직 점수가 없어요",
  plan: "내 학습 계획 받기",
  portal: "내 포털로 가기",
  planFor: (goal) => (goal ? `${goal}점을 위한 학습 계획 받기` : "내 학습 계획 받기"),
  test: "무료 모의고사 보기",
  colleges: "미국 대학 168곳의 평균 점수 보기",

  study: "무엇을 공부하고 싶나요?",
  fields: {
    computing: "컴퓨터",
    engineering: "공학",
    business: "경영",
    science: "자연과학",
    nursing: "간호·약학",
    aid: "전액 재정 지원",
  },
  comma: ", ",
  lands: { lebanon: "레바논", italy: "이탈리아", saudi: "사우디아라비아", hongkong: "홍콩" },
  programNames: {
    "Information Sciences": "정보과학",
    "Computer Science": "컴퓨터과학",
    "Computing and Information": "컴퓨팅·정보",
    "Computing and Data Science": "컴퓨팅·데이터과학",
    "SAT admission": "SAT 전형",
    "Grainger Engineering": "공학 (Grainger)",
    Engineering: "공학",
    "Science and Engineering": "이공계",
    "Swanson Engineering": "공학 (Swanson)",
    "Gies Business": "경영 (Gies)",
    Business: "경영",
    "Carlson Business": "경영 (Carlson)",
    "Farmer Business": "경영 (Farmer)",
    "Daniels Business": "경영 (Daniels)",
    "Economics and business": "경제·경영",
    "Liberal Arts and Sciences": "인문·자연과학",
    "Biological Sciences": "생명과학",
    "Environmental and Biological Sciences": "환경·생명과학",
    Science: "자연과학",
    Biology: "생물학",
    Pharmacy: "약학",
    Nursing: "간호학",
    "Every major": "모든 전공",
  },
  number: (p) =>
    p.range
      ? `${p.range[0]}–${p.range[1]}`
      : p.least
        ? `${p.least}점 이상`
        : p.cut
          ? `커트라인 ${p.cut}`
          : `평균 ${p.average}`,
  also: {
    aub: "성적 우수자를 위한 조기 전형의 최저 점수예요. 10월 31일까지 지원해야 하고, 늦어도 10월 SAT 점수가 있어야 해요. 일반 전형은 최저 점수를 공개하지 않아요. 미국식 고등학교 졸업장이 있으면 1학년(freshman) 과정으로 지원하고, 이때 조기 전형 최저 점수는 1100점이에요. 서로 다른 날짜에 받은 영역별 최고 점수를 합쳐서 봐요.",
    bocconi:
      "같은 날 본 시험에서 영역마다 520점 이상이 필요해요. 수학·AI 학위 과정은 Math 600점을 요구해요.",
    kfupm:
      "1350점은 한 번의 시험에서 받은 점수여야 해요. 대학 자체 수학 시험도 통과해야 하고, 1350점이 합격을 보장하지는 않아요.",
    ap3: "AP 시험으로 지원하는 학생을 위한 기준이에요. 이 점수에 더해 AP 세 과목에서 5점이 필요해요. 대학은 이를 예상 최저선이라고 불러요.",
  },
  alsoNow: {
    kfupm: {
      text: "2027년 지원은 2월 1일부터 11일까지만 받으니, 3월 SAT 전에 점수가 있어야 해요.",
      until: "2027-02-11",
    },
  },
  readAt: (at) => `${at} 페이지에서 읽기`,
  aim: (p, score) => {
    const goal = nextGoal(p, score);
    const who = whoIs(p, KO.programNames[p.name] ?? p.name, KO.comma);
    if (score < reachOf(p)) {
      const gap = pointsTo(reachOf(p), score);
      return p.range ? `${who}: 점수대 시작까지 ${gap}점 남았어요.` : `${who}: ${gap}점 남았어요.`;
    }
    if (goal) return `${who}: 점수대 안에 있어요. ${goal - score}점을 더 받으면 맨 위에 닿아요.`;
    return p.range ? `${who}: 점수대보다 높아요.` : `${who}: 내 총점이 ${reachOf(p)}점에 닿았어요.`;
  },
  reached: (n, all, gap) =>
    n
      ? `내 점수는 ${all}곳 가운데 ${n}곳에 닿아요. ${gap ? `다음 곳까지 ${gap}점 남았어요. ` : ""}하나를 눌러 목표로 정해 보세요.`
      : `가장 가까운 곳까지 ${gap}점 남았어요. 하나를 눌러 목표로 정해 보세요.`,
  how: "막대 하나는 한 학과에 합격한 학생들의 가운데 절반이에요. 4분의 1은 그보다 낮았고 4분의 1은 그보다 높았어요. 대학은 점수를 낸 학생만 세요. 끝이 없는 막대는 대학이 공개한 최저 점수에서 시작해요. 눌러 보면 무엇에 적용되는지 볼 수 있어요.",
  howAid:
    "이 대학들은 합격한 모든 학생에게, 어느 나라 출신이든 재정적으로 필요한 금액을 전액 지원한다고 밝혀요. 막대 하나는 점수를 낸 학생들의 가운데 절반이에요. 필요한 금액은 대학이 직접 계산하고, 마감일도 대학마다 달라요. Brown은 지원할 때 재정 지원을 함께 신청한 학생만 도와줘요.",

  worth: "내 점수의 가치",
  worthText:
    "이 두 미국 대학은 SAT 점수에 따라 외국인 학생이 받는 장학금을 공개해요. 입학 지원만 하면 따로 신청서 없이 심사 대상이 돼요.",
  year: (n) => (n ? `1년에 ${dollars(n)}` : "아직 없어요"),
  yearShort: dollars,
  step: (gap, n) => `${gap}점 더: 1년에 ${dollars(n)}`,
  topped: "표의 맨 위",
  base: "평점만으로",
  tier: (from) => `${from}+`,
  awardColumns: ["SAT", "1년에"],
  mississippi:
    "미국식 평점 3.5~3.74 기준이고, 2026-27학년도에 최대 4년 동안 받아요. 이 평점이면 점수 없이도 9,500달러를 받고, 둘 중 더 큰 금액을 받게 돼요. 3.75부터는 평점만으로 12,000달러 이상이에요.",
  alabama:
    "미국식 평점 3.5 이상에, 한 번의 시험에서 받은 점수 기준이에요. College Board가 공식 성적을 보내야 해요. 2027년 가을 학기 금액이에요. 우선 마감일은 2026년 12월 4일이었고, 그 뒤에는 남은 예산에 따라 달라져요.",
  money: "알아 둘 다른 장학금",

  where: "시험장",
  cost: "응시료와 결제",
  costText: `여기서 SAT 응시료는 ${FEE_ABROAD}달러예요. 접수비 ${FEES_ABROAD.register}달러에 미국 외 지역 응시 수수료 ${FEES_ABROAD.abroad}달러를 더한 금액이에요. 늦게 접수하면 ${FEES_ABROAD.late}달러가 더 붙어요. College Board가 2027년 6월까지로 공개한 금액이에요.`,
  id: "가져갈 것",
  testDay: "SAT",
  registerBy: (city) => `접수 마감 (${city} 시간)`,
  clash: "그 무렵의 다른 일정",
  noCenter: "시험장 없음",
  late: (when) => `추가 접수, ${FEES_ABROAD.late}달러 더: ${when}`,
  closed: "접수 마감됨",
  questions: "자주 묻는 질문",
  start: {
    headline: "내 출발 점수 알아보기",
    text: "실제 SAT와 같은 분량의 모의고사를 영어로, 온라인에서 무료로 한 번 볼 수 있어요. 1600점 만점의 내 점수와, 점수를 가장 많이 잃는 유형을 알려 드려요.",
  },
  checked: "2026년 12월 24일에 확인했어요.",
  find: "시험장 검색하기",
};
