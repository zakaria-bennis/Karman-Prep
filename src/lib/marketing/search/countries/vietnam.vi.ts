// Vietnam's page in Vietnamese (vietnam.ts, line for line: same links, same last days, same numbers). Written by
// one reader, who went over it a second time against the English. A second reader then compared it line by line (2026-12-27). Nobody who
// speaks Vietnamese has read it (docs/search/README.md). SAT, TSA, HSA, the universities' short names and the
// admission codes stay as a student meets them on a form. Numbers are written the Vietnamese way: 9.500 and 17,50.
import type { CountryPage } from "./types";

const HUST =
  "https://hust.edu.vn/uploads/sys/tuyen-sinh/2026_12/phuong-an-tuyen-sinh-dhbk-ha-noi-2027-final.pdf";
const NEU =
  "https://neu.edu.vn/tuyen-sinh-2027-dai-hoc-kinh-te-quoc-dan-du-kien-giam-chi-tieu-tuyen-sinh-bo-xet-diem-thi-danh-gia-tu-duy/";
const FTU = "https://thongtintuyensinh.ftu.edu.vn/admissions-methods";
const VNU_IS =
  "https://www.is.vnu.edu.vn/truong-quoc-te-thong-bao-thong-tin-du-kien-tuyen-sinh-dhcq-nam-2026/";

export const VIETNAM_VI: CountryPage = {
  title: "Điểm SAT xét tuyển NEU, FTU và HUST | Karman Prep",
  description:
    "Dành cho học sinh ở Việt Nam: mức SAT tối thiểu của NEU, FTU và VNU-IS, phương thức xét tuyển bằng điểm SAT năm 2027 của HUST, điểm cao hơn được cộng bao nhiêu, và ngày thi trước kỳ thi tốt nghiệp.",
  headline: "Luyện thi SAT ở Việt Nam",
  lede: "Các trường đại học công lập ở Việt Nam xét tuyển học sinh Việt Nam bằng điểm SAT, và hai trường vừa đổi quy định cho năm 2027. Xem mức tối thiểu của từng trường, điểm cao hơn mang lại gì, và ngày thi nào hợp với lịch thi tốt nghiệp.",
  home: {
    label: "Ở Việt Nam",
    how: "Mỗi con số là mức tối thiểu để nộp hồ sơ bằng điểm SAT, cho năm ghi bên cạnh. Đó là điểm sàn, không phải điểm chuẩn: trên mức đó, thí sinh được xếp hạng theo điểm quy đổi. Chúng tôi không tìm thấy điểm chuẩn SAT theo ngành trên trang chính thức của trường nào.",
    programs: [
      {
        at: "FTU",
        name: "Trường Đại học Ngoại thương, tuyển sinh 2026",
        least: 1380,
        note: "Đây là quy định của năm 2026: khi chúng tôi kiểm tra, trang của FTU chưa có phương án cho năm 2027. Điểm SAT chỉ được xét khi kèm chứng chỉ ngoại ngữ quốc tế. FTU quy đổi điểm SAT sang thang điểm 20: 1380 đến 1390 được 17,50; 1400 đến 1420 được 18,00; 1430 đến 1470 được 18,50; 1480 đến 1490 được 19,00; 1500 đến 1520 được 19,50; 1530 đến 1540 được 19,75; 1550 đến 1570 được 19,90 và 1580 đến 1600 được 20,00.",
        url: FTU,
      },
      {
        at: "NEU",
        name: "Đại học Kinh tế Quốc dân, tuyển sinh 2027",
        least: 1300,
        note: "Phương án tuyển sinh năm 2027 của NEU, công bố ngày 1 tháng 12 năm 2026, đặt điểm sàn SAT là 1300/1600. Năm 2026 điểm sàn là 1200. Phương án được ghi là dự kiến, và chưa nói điểm được quy đổi thế nào hay khi nào nộp hồ sơ.",
        url: NEU,
      },
      {
        at: "VNU-IS",
        name: "Trường Quốc tế, ĐHQG Hà Nội, tuyển sinh 2026, một chương trình",
        least: 1100,
        note: "Mức 1100/1600 chỉ dùng để xét vào một chương trình: Quản lý, liên kết với Keuka College (mã QHQ80). Thí sinh còn phải đạt 15/30 điểm phỏng vấn. Với các chương trình khác, thí sinh có điểm SAT được cộng điểm thưởng: 1,0 từ 1376; 1,25 từ 1440 và 1,5 từ 1520. Đây là quy định của năm 2026.",
        url: VNU_IS,
      },
    ],
  },
  use: {
    headline: "Các trường dùng điểm của bạn như thế nào",
    list: [
      {
        name: "Đại học Bách khoa Hà Nội (HUST)",
        rule: "Phương án năm 2027, đề ngày 1 tháng 12 năm 2026, có ba phương thức cho mọi mã xét tuyển: bài thi Đánh giá tư duy (TSA) của trường, điểm thi tốt nghiệp THPT, và điểm SAT. Bạn cần chứng chỉ SAT còn hiệu lực, gửi về HUST theo mã 7740. Phương án không nêu mức SAT tối thiểu và chưa nói điểm được quy đổi thế nào. Chứng chỉ ngoại ngữ được công nhận sẽ được cộng điểm thưởng ở phương thức SAT. Trường dự kiến tuyển 9.500 sinh viên.",
        url: HUST,
      },
      {
        name: "Đại học Kinh tế Quốc dân (NEU)",
        rule: "Năm 2027 trường nêu bốn phương thức: xét tuyển thẳng thí sinh đoạt giải trong các kỳ thi quốc gia và quốc tế, điểm thi HSA của Đại học Quốc gia Hà Nội với điểm sàn 85/150, điểm SAT với điểm sàn 1300/1600, và điểm thi tốt nghiệp THPT năm 2027. Trường dự kiến tuyển 8.000 chỉ tiêu, giảm gần 1.000 so với năm 2026, cho 104 chương trình, trong đó 34 chương trình dạy bằng tiếng Anh.",
        url: NEU,
      },
      {
        name: "Trường Đại học Ngoại thương (FTU)",
        rule: "Năm 2026 trường cộng điểm quy đổi SAT với điểm quy đổi chứng chỉ ngoại ngữ. Với các chương trình tích hợp Khoa học máy tính, Trí tuệ nhân tạo và Khoa học dữ liệu, tổng đó được nhân với 4/3; với các chương trình tích hợp Ngôn ngữ thương mại, điểm ngoại ngữ được nhân đôi. Cổng thông tin của trường nhận điểm SAT từ ngày 25 tháng 5 đến 17 giờ ngày 23 tháng 6.",
        url: FTU,
      },
    ],
    ask: "Khi chúng tôi kiểm tra, các phương án năm 2027 vẫn còn sơ lược: cả NEU lẫn HUST đều chưa công bố bảng quy đổi hay mốc thời gian. Hãy đọc lại thông báo của từng trường trước khi đăng ký thi.",
  },
  money: [],
  school: {
    headline: "Gửi điểm: mã trường và quy định",
    items: [
      ["HUST", "Mã 7740. Phương án năm 2027 yêu cầu chứng chỉ SAT còn hiệu lực."],
      [
        "FTU",
        "Mã 9055. Năm 2026, điểm phải được gửi về trường trước khi bạn đăng ký trên cổng thông tin của FTU, và kết quả thi không được quá 3 năm.",
      ],
      [
        "Trường Quốc tế, ĐHQG Hà Nội",
        "Mã 7853, là mã của Đại học Quốc gia Hà Nội. Năm 2026, kết quả thi không được quá 2 năm tính đến ngày bạn đăng ký xét tuyển.",
      ],
      [
        "NEU",
        "Khi chúng tôi kiểm tra, phương án năm 2027 chưa nêu mã gửi điểm hay quy định về thời hạn hiệu lực của điểm.",
      ],
    ],
  },
  taking: {
    headline: "Thi SAT ở Việt Nam",
    clash: {
      "2027-03-06":
        "Sau học kỳ 1, kết thúc trước ngày 18 tháng 1, và khoảng ba tháng trước kỳ thi tốt nghiệp THPT.",
      "2027-05-01": "Gần sáu tuần trước kỳ thi tốt nghiệp THPT, dự kiến vào ngày 11 và 12 tháng 6.",
      "2027-06-05":
        "Sáu ngày trước kỳ thi tốt nghiệp THPT, dự kiến vào ngày 11 và 12 tháng 6. Năm 2026, FTU ngừng nhận điểm SAT vào ngày 23 tháng 6.",
    },
    best: {
      text: "Lớp 12 nên lấy ngày 6 tháng 3 làm mốc: còn khoảng ba tháng trước kỳ thi tốt nghiệp THPT, dự kiến vào ngày 11 và 12 tháng 6. Lớp 11 có thể thi ngày 1 tháng 5 hoặc 5 tháng 6 để có điểm lần đầu, và kỳ thi tháng 8, dự kiến vào ngày 28 tháng 8, là lần thi thứ hai.",
      until: "2027-03-06",
    },
    centers:
      "College Board công bố 39 địa điểm thi ở Việt Nam cho kỳ tháng 3 năm 2027, 24 cho tháng 5 và 27 cho tháng 6. Hầu hết ở Hà Nội và Thành phố Hồ Chí Minh: 18 và 12 địa điểm trong tháng 3. Không có địa điểm nào được công bố ở Huế, Cần Thơ, Nha Trang hay Vinh. Ngày 27 tháng 12, có 10 trong 18 địa điểm thi tháng 3 ở Hà Nội báo hết chỗ, nên hãy đăng ký sớm nếu thi ở đó.",
    cities: [
      "Hà Nội",
      "Thành phố Hồ Chí Minh",
      "Hải Phòng",
      "Đà Nẵng",
      "Hưng Yên (tháng 3 và tháng 6)",
      "Biên Hòa (tháng 3)",
    ],
    pay: "Lệ phí được tính bằng đô la Mỹ, nên ngân hàng của bạn quyết định số tiền quy ra tiền đồng. Không địa điểm thi nào ở Việt Nam nằm trong danh sách các địa điểm thu thêm 24\u00a0USD của College Board.",
    id: "Mang thẻ căn cước hoặc hộ chiếu. Việt Nam là một trong những nước mà College Board không chấp nhận giấy tờ nào khác, nên thẻ học sinh sẽ không được chấp nhận. Giấy tờ phải là bản gốc, còn hạn, và tên phải khớp với phiếu dự thi của bạn.",
  },
  questions: [
    [
      "1300 có đủ để vào NEU không?",
      "Đủ để nộp hồ sơ bằng điểm SAT năm 2027, và hiện phương án mới chỉ nói đến thế. NEU gọi 1300 là điểm sàn. Năm 2026 trường quy đổi điểm SAT sang thang điểm 30, và cách quy đổi cho năm 2027 chưa được công bố, nên hãy đặt mục tiêu cao hơn điểm sàn.",
    ],
    [
      "Điểm cao hơn được thêm bao nhiêu?",
      "Bảng quy đổi năm 2026 của FTU cho thấy điều đó trên thang điểm 20. 1390 được 17,50 và 1400 được 18,00, nghĩa là thêm mười điểm SAT có thể được thêm nửa điểm. Càng gần mức cao nhất, mỗi bậc càng nhỏ: 1540 được 19,75 và 1600 được 20,00.",
    ],
    [
      "Tôi có dùng cùng một điểm SAT cho cả Việt Nam và nước ngoài được không?",
      "Được. Đó là cùng một bài thi và cùng một điểm. Bạn gửi điểm đến từng trường theo mã College Board của trường đó: 7740 cho HUST, 9055 cho FTU và 7853 cho Đại học Quốc gia Hà Nội.",
    ],
    [
      "Tôi có phải mang máy tính của mình không?",
      "Có: máy tính xách tay Windows hoặc Mac, hoặc iPad, đã cài ứng dụng Bluebook. Máy cần Windows 11 (24H2), macOS 15 hoặc iPadOS 18 trở lên. Điện thoại hoặc Chromebook cá nhân không dùng được. Nếu không có máy, bạn có thể xin College Board cho mượn: đăng ký thi trước, rồi gửi yêu cầu ít nhất 30 ngày trước ngày thi. Một người lớn không thuộc gia đình bạn phải xác nhận yêu cầu, và không chắc sẽ được duyệt.",
    ],
  ],
  help: {
    text: "EducationUSA tư vấn miễn phí cho học sinh muốn du học Mỹ. Tổ chức này có một trung tâm tư vấn ở Hà Nội.",
    link: ["EducationUSA tại Hà Nội", "https://educationusa.state.gov/centers/pas-hanoi"],
  },
  checked: "Đã kiểm tra ngày 27 tháng 12 năm 2026.",
};
