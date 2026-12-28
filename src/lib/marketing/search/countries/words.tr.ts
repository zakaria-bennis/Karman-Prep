// words.ts in Turkish, name for name: the words Turkey's page shares with every other country's. Nobody who
// speaks Turkish has read them (docs/search/README.md). A minimum is "asgari puan": in Turkey "taban puan" is
// the score of the last student placed, which is a cutoff, so it stands only where the English says cutoff.
import { nextGoal, pointsTo, reachOf, whoIs } from "../programs";
import { FEE_ABROAD, FEES_ABROAD } from "../sat-tests";
import type { CountryWords } from "./words";

/** "9.500 dolar": Turkish puts a point between thousands and the currency after the number. */
const dollars = (n: number) => `${n.toLocaleString("tr-TR")}\u00a0dolar`;

export const TR: CountryWords = {
  yours: "SAT puanın",
  wrong: "SAT puanları 400 ile 1600 arasındadır.",
  noScore: "Henüz bir puanım yok",
  plan: "Çalışma planını oluştur",
  portal: "Portalıma git",
  planFor: (goal) =>
    goal ? `${goal} hedefi için çalışma planı oluştur` : "Çalışma planını oluştur",
  test: "Ücretsiz deneme sınavına gir",
  colleges: "168 ABD üniversitesinin ortalama puanını gör",

  study: "Ne okumak istiyorsun?",
  fields: {
    computing: "Bilgisayar",
    engineering: "Mühendislik",
    business: "İşletme",
    science: "Fen bilimleri",
    nursing: "Hemşirelik ve eczacılık",
    aid: "Tam mali destek",
  },
  comma: ", ",
  lands: { lebanon: "Lübnan", italy: "İtalya", saudi: "Suudi Arabistan", hongkong: "Hong Kong" },
  programNames: {
    "Information Sciences": "Bilişim Bilimleri",
    "Computer Science": "Bilgisayar Bilimleri",
    "Computing and Information": "Bilgisayar ve Bilişim",
    "Computing and Data Science": "Bilgisayar ve Veri Bilimi",
    "SAT admission": "SAT ile kabul",
    "Grainger Engineering": "Mühendislik (Grainger)",
    Engineering: "Mühendislik",
    "Science and Engineering": "Fen ve Mühendislik",
    "Swanson Engineering": "Mühendislik (Swanson)",
    "Gies Business": "İşletme (Gies)",
    Business: "İşletme",
    "Carlson Business": "İşletme (Carlson)",
    "Farmer Business": "İşletme (Farmer)",
    "Daniels Business": "İşletme (Daniels)",
    "Economics and business": "Ekonomi ve işletme",
    "Liberal Arts and Sciences": "Fen ve Edebiyat",
    "Biological Sciences": "Biyolojik Bilimler",
    "Environmental and Biological Sciences": "Çevre ve Biyolojik Bilimler",
    Science: "Fen Bilimleri",
    Biology: "Biyoloji",
    Pharmacy: "Eczacılık",
    Nursing: "Hemşirelik",
    "Every major": "Tüm bölümler",
  },
  number: (p) =>
    p.range
      ? `${p.range[0]}–${p.range[1]}`
      : p.least
        ? `en az ${p.least}`
        : p.cut
          ? `taban puan ${p.cut}`
          : `ortalama ${p.average}`,
  also: {
    aub: "Bu, başarıya dayalı erken kabulün asgari puanıdır: 31 Ekim'e kadar başvurman ve en geç ekim ayındaki SAT sınavına girmiş olman gerekir. Normal kabul için yayımlanmış bir asgari puan yok. Amerikan tipi bir diploman varsa bunun yerine birinci sınıfa (freshman) başvurursun; orada erken kabulün asgari puanı 1100'dür. Üniversite, farklı sınav tarihlerindeki en yüksek bölüm puanlarını birlikte sayar.",
    bocconi:
      "Aynı sınav tarihinde her bölümden en az 520 gerekir. Matematik ve yapay zekâ programı Math bölümünden 600 ister.",
    kfupm:
      "1350 puan tek bir sınav tarihinden gelmelidir. Ayrıca üniversitenin kendi matematik sınavını geçmen gerekir; 1350 yer garantisi vermez.",
    ap3: "Bu, AP sınavlarıyla başvuran öğrenciler içindir: bu puan ve 5 alınmış üç AP sınavı. Üniversite bunu beklenen alt sınır olarak tanımlıyor.",
  },
  alsoNow: {
    kfupm: {
      text: "2027 başvuruları yalnızca 1-11 Şubat arasında alınıyor; bu yüzden puanın mart ayındaki SAT sınavından önce elinde olmalı.",
      until: "2027-02-11",
    },
  },
  readAt: (at) => `Bunu ${at} sayfasında oku`,
  aim: (p, score) => {
    const goal = nextGoal(p, score);
    const who = whoIs(p, TR.programNames[p.name] ?? p.name, TR.comma);
    if (score < reachOf(p)) {
      const gap = pointsTo(reachOf(p), score);
      return p.range ? `${who}: aralığın başına ${gap} puan kaldı.` : `${who}: ${gap} puan kaldı.`;
    }
    if (goal)
      return `${who}: aralığın içindesin. ${goal - score} puan daha alırsan üst sınırına ulaşırsın.`;
    return p.range
      ? `${who}: aralığın üstündesin.`
      : `${who}: toplam puanın ${reachOf(p)} sınırına ulaşıyor.`;
  },
  reached: (n, all, gap) =>
    n
      ? `Puanın bu ${all} programın ${n} tanesine yetiyor. ${gap ? `Sıradaki ${gap} puan uzakta. ` : ""}Hedefin yapmak için birine dokun.`
      : `En yakını ${gap} puan uzakta. Hedefin yapmak için birine dokun.`,
  how: "Her çubuk, bir programa kabul edilen öğrencilerin ortadaki yarısını gösterir: dörtte biri bunun altında, dörtte biri üstünde puan almıştır. Üniversiteler yalnızca puan gönderen öğrencileri sayar. Ucu açık bir çubuk, üniversitenin yayımladığı asgari puandan başlar. Neyi kapsadığını görmek için çubuğa dokun.",
  howAid:
    "Bu üniversiteler, hangi ülkeden olursa olsun kabul ettikleri her öğrencinin mali ihtiyacının tamamını karşıladıklarını söylüyor. Her çubuk, puan gönderen öğrencilerin ortadaki yarısını gösterir. İhtiyacını her üniversite kendisi hesaplar ve her birinin kendi son başvuru tarihi vardır. Brown yalnızca başvururken mali destek isteyen öğrencilere destek verir.",

  worth: "Puanın ne kadar burs eder?",
  worthText:
    "Bu iki ABD üniversitesi, bir SAT puanının uluslararası bir öğrenciye ne kadar burs kazandırdığını yayımlıyor. Başvurduğunda otomatik olarak değerlendirilirsin; ek bir form gerekmez.",
  // the amount stays whole and so does "yılda": on a narrow phone the line breaks between the two
  year: (n) => (n ? `yılda ${dollars(n)}` : "Henüz yok"),
  yearShort: dollars,
  step: (gap, n) => `${gap} puan daha: yılda ${dollars(n)}`,
  topped: "Tablonun en üst basamağı",
  base: "Yalnızca notlarla",
  tier: (from) => `${from}+`,
  awardColumns: ["SAT", "Yıllık"],
  mississippi:
    "ABD not sistemine göre 3,5 ile 3,74 arasındaki not ortalaması için, 2026-27 yılında, en çok dört yıl boyunca. Bu ortalama, SAT puanı olmadan da 9.500\u00a0dolar kazandırır; hangisi yüksekse onu alırsın. 3,75 ve üzerinde, not ortalaması tek başına 12.000\u00a0dolar veya daha fazlasını getirir.",
  alabama:
    "ABD not sistemine göre 3,5 ve üzeri not ortalaması ve tek bir sınav tarihinin puanı için. Resmî puanını College Board'un göndermesi gerekir. Bunlar 2027 güz dönemi tutarlarıdır. Öncelikli son başvuru tarihi 4 Aralık 2026'ydı; sonrası kalan bütçeye bağlı.",
  money: "Bilmen gereken diğer burslar",

  where: "Sınav merkezleri",
  cost: "Ücret ve ödeme",
  costText: `SAT burada ${FEE_ABROAD}\u00a0dolar tutar: ${FEES_ABROAD.register}\u00a0dolar kayıt ücreti ve ${FEES_ABROAD.abroad}\u00a0dolar ABD dışında sınava girme ücreti. Geç kayıt ${FEES_ABROAD.late}\u00a0dolar daha ekler. College Board bu ücretleri Haziran 2027'ye kadar geçerli olarak yayımlıyor.`,
  id: "Yanında ne getirmelisin?",
  testDay: "SAT",
  registerBy: (city) => `Son kayıt (${city} saatiyle)`,
  clash: "Aynı günlerde başka ne var?",
  noCenter: "Listelenen merkez yok",
  late: (when) => `Geç kayıt, ${FEES_ABROAD.late}\u00a0dolar daha: ${when}`,
  closed: "Kayıt kapandı",
  questions: "Sık sorulan sorular",
  start: {
    headline: "Başlangıç puanını öğren",
    text: "Tam uzunlukta bir deneme sınavına ücretsiz, çevrim içi ve SAT sınavındaki gibi İngilizce olarak gir. 1600 üzerinden puanını ve sana en çok puan kaybettiren becerileri görürsün.",
  },
  checked: "24 Aralık 2026'da kontrol edildi.",
  find: "Sınav merkezi ara",
};
