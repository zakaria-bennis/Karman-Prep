// words.ts in Vietnamese, name for name: the words Vietnam's page shares with every other country's. Nobody
// who speaks Vietnamese has read them (docs/search/README.md).
import { nextGoal, pointsTo, reachOf, whoIs } from "../programs";
import { FEE_ABROAD, FEES_ABROAD } from "../sat-tests";
import type { CountryWords } from "./words";

/** "9.500 USD": Vietnamese puts a point between thousands and the currency after the number. */
const dollars = (n: number) => `${n.toLocaleString("vi-VN")}\u00a0USD`;

export const VI: CountryWords = {
  yours: "Điểm SAT của bạn",
  wrong: "Điểm SAT nằm trong khoảng từ 400 đến 1600.",
  noScore: "Tôi chưa có điểm SAT",
  plan: "Nhận lộ trình học của bạn",
  portal: "Vào trang cá nhân của tôi",
  planFor: (goal) => (goal ? `Nhận lộ trình học để đạt ${goal}` : "Nhận lộ trình học của bạn"),
  test: "Làm bài thi thử miễn phí",
  colleges: "Xem điểm trung bình tại 168 trường đại học Mỹ",

  study: "Bạn muốn học ngành gì?",
  fields: {
    computing: "Công nghệ thông tin",
    engineering: "Kỹ thuật",
    business: "Kinh doanh",
    science: "Khoa học",
    nursing: "Điều dưỡng và dược",
    aid: "Hỗ trợ tài chính toàn phần",
  },
  comma: ", ",
  lands: { lebanon: "Li-băng", italy: "Ý", saudi: "Ả Rập Xê Út", hongkong: "Hồng Kông" },
  programNames: {
    "Information Sciences": "Khoa học thông tin",
    "Computer Science": "Khoa học máy tính",
    "Computing and Information": "Máy tính và thông tin",
    "Computing and Data Science": "Máy tính và khoa học dữ liệu",
    "SAT admission": "Xét tuyển bằng SAT",
    "Grainger Engineering": "Kỹ thuật (Grainger)",
    Engineering: "Kỹ thuật",
    "Science and Engineering": "Khoa học và kỹ thuật",
    "Swanson Engineering": "Kỹ thuật (Swanson)",
    "Gies Business": "Kinh doanh (Gies)",
    Business: "Kinh doanh",
    "Carlson Business": "Kinh doanh (Carlson)",
    "Farmer Business": "Kinh doanh (Farmer)",
    "Daniels Business": "Kinh doanh (Daniels)",
    "Economics and business": "Kinh tế và kinh doanh",
    "Liberal Arts and Sciences": "Khai phóng và khoa học",
    "Biological Sciences": "Khoa học sinh học",
    "Environmental and Biological Sciences": "Khoa học môi trường và sinh học",
    Science: "Khoa học",
    Biology: "Sinh học",
    Pharmacy: "Dược",
    Nursing: "Điều dưỡng",
    "Every major": "Mọi ngành",
  },
  number: (p) =>
    p.range
      ? `${p.range[0]}–${p.range[1]}`
      : p.least
        ? `từ ${p.least} trở lên`
        : p.cut
          ? `điểm chuẩn ${p.cut}`
          : `trung bình ${p.average}`,
  also: {
    aub: "Đây là mức tối thiểu cho diện xét tuyển sớm theo thành tích: nộp hồ sơ trước ngày 31 tháng 10, với kỳ thi SAT tháng 10 là muộn nhất. Diện xét tuyển thường không công bố mức tối thiểu. Nếu có bằng tốt nghiệp theo chương trình kiểu Mỹ, bạn nộp vào năm nhất (freshman), nơi mức tối thiểu của diện xét tuyển sớm là 1100. Trường tính điểm cao nhất của bạn ở từng phần, kể cả từ các ngày thi khác nhau.",
    bocconi:
      "Cần ít nhất 520 ở mỗi phần, trong cùng một ngày thi. Ngành toán và trí tuệ nhân tạo yêu cầu 600 ở phần Math.",
    kfupm:
      "Mức 1350 phải đến từ một ngày thi duy nhất. Bạn còn phải vượt qua bài thi toán của trường, và 1350 không bảo đảm có chỗ.",
    ap3: "Mức này dành cho thí sinh nộp hồ sơ bằng các bài thi AP: điểm này, cộng với ba môn AP đạt điểm 5. Trường gọi đây là mức thấp nhất dự kiến.",
  },
  alsoNow: {
    kfupm: {
      text: "Trường chỉ nhận hồ sơ cho năm 2027 từ ngày 1 đến ngày 11 tháng 2, nên bạn cần có điểm trước kỳ thi SAT tháng 3.",
      until: "2027-02-11",
    },
  },
  readAt: (at) => `Đọc trên trang của ${at}`,
  aim: (p, score) => {
    const goal = nextGoal(p, score);
    const who = whoIs(p, VI.programNames[p.name] ?? p.name, VI.comma);
    if (score < reachOf(p)) {
      const gap = pointsTo(reachOf(p), score);
      return p.range
        ? `${who}: còn ${gap} điểm nữa là tới mức đầu của khoảng điểm.`
        : `${who}: còn thiếu ${gap} điểm.`;
    }
    if (goal)
      return `${who}: bạn đang nằm trong khoảng điểm. Thêm ${goal - score} điểm nữa là chạm mức cao nhất.`;
    return p.range
      ? `${who}: bạn đã vượt khoảng điểm.`
      : `${who}: tổng điểm của bạn đã đạt mức ${reachOf(p)}.`;
  },
  reached: (n, all, gap) =>
    n
      ? `Điểm của bạn đạt ${n} trong ${all} mục này. ${gap ? `Mục kế tiếp còn cách ${gap} điểm. ` : ""}Chạm vào một mục để đặt làm mục tiêu.`
      : `Mục gần nhất còn cách ${gap} điểm. Chạm vào một mục để đặt làm mục tiêu.`,
  how: "Mỗi thanh là nửa giữa của số sinh viên được một chương trình nhận: một phần tư có điểm thấp hơn và một phần tư có điểm cao hơn. Các trường chỉ tính những sinh viên đã gửi điểm. Thanh không có điểm cuối bắt đầu từ mức tối thiểu do trường công bố. Chạm vào thanh để xem mức đó áp dụng cho ai.",
  howAid:
    "Các trường này cho biết họ đáp ứng toàn bộ nhu cầu tài chính của mọi sinh viên được nhận, từ bất kỳ nước nào. Mỗi thanh là nửa giữa của số sinh viên đã gửi điểm. Mỗi trường tự tính nhu cầu của bạn và có hạn nộp riêng. Brown chỉ hỗ trợ những sinh viên xin hỗ trợ ngay khi nộp hồ sơ.",

  worth: "Điểm của bạn đáng giá bao nhiêu",
  worthText:
    "Hai trường đại học Mỹ này công bố mức học bổng mà một điểm SAT mang lại cho sinh viên quốc tế. Bạn được xét ngay khi nộp hồ sơ nhập học, không cần thêm mẫu đơn nào.",
  // the amount stays whole and so does "mỗi năm": on a narrow phone the line breaks between the two
  year: (n) => (n ? `${dollars(n)} mỗi\u00a0năm` : "Chưa có"),
  yearShort: dollars,
  step: (gap, n) => `Thêm ${gap} điểm: ${dollars(n)} mỗi\u00a0năm`,
  topped: "Mức cao nhất của bảng",
  base: "Chỉ xét học lực",
  tier: (from) => `${from}+`,
  awardColumns: ["SAT", "Mỗi năm"],
  mississippi:
    "Dành cho điểm trung bình từ 3,5 đến 3,74 theo thang điểm Mỹ, năm học 2026-27, tối đa bốn năm. Với học lực này bạn nhận 9.500\u00a0USD dù không có điểm SAT, và bạn được nhận mức cao hơn trong hai mức. Từ 3,75 trở lên, riêng học lực đã được 12.000\u00a0USD hoặc hơn.",
  alabama:
    "Dành cho điểm trung bình từ 3,5 trở lên theo thang điểm Mỹ, với điểm của một ngày thi duy nhất. College Board phải gửi điểm chính thức của bạn. Đây là các mức cho kỳ mùa thu 2027. Hạn ưu tiên là ngày 4 tháng 12 năm 2026; sau ngày đó thì tùy vào số tiền còn lại.",
  money: "Các khoản hỗ trợ khác nên biết",

  where: "Địa điểm thi",
  cost: "Lệ phí và cách trả",
  costText: `Ở đây, thi SAT tốn ${FEE_ABROAD}\u00a0USD: ${FEES_ABROAD.register}\u00a0USD phí đăng ký và ${FEES_ABROAD.abroad}\u00a0USD phí thi ngoài nước Mỹ. Đăng ký muộn tốn thêm ${FEES_ABROAD.late}\u00a0USD. College Board công bố các mức phí này đến hết tháng 6 năm 2027.`,
  id: "Mang theo gì",
  testDay: "SAT",
  registerBy: (city) => `Hạn đăng ký (giờ ${city})`,
  clash: "Cùng thời gian đó có gì",
  noCenter: "Không có địa điểm thi nào",
  late: (when) => `Đăng ký muộn, thêm ${FEES_ABROAD.late}\u00a0USD: ${when}`,
  closed: "Đã hết hạn đăng ký",
  questions: "Câu hỏi thường gặp",
  start: {
    headline: "Tìm điểm xuất phát của bạn",
    text: "Làm miễn phí một bài thi thử đầy đủ, trực tuyến và bằng tiếng Anh như kỳ thi SAT. Bạn sẽ thấy điểm của mình trên thang 1600 và những kỹ năng làm bạn mất nhiều điểm nhất.",
  },
  checked: "Đã kiểm tra ngày 24 tháng 12 năm 2026.",
  find: "Tìm địa điểm thi",
};
