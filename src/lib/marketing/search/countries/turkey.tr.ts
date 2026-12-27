// Turkey's page in Turkish (turkey.ts, line for line: same links, same last days, same numbers). Written by one
// reader, who went over it a second time against the English. Nobody who speaks Turkish has read it
// (docs/search/README.md). The admission terms are the ones Turkish universities and ÖSYM use: yurt dışından
// öğrenci kabulü for the international route, asgari puan for a minimum, and taban puan only for what it means
// in Turkey, the score of the last student placed. Universities' names, SAT, Math, Reading and Writing and
// superscore stay as a student meets them; METU is ODTÜ, as every student there calls it.
import type { CountryPage } from "./types";

const WHO = "https://www.sabanciuniv.edu/en/undergraduate-admissions/requirements";
const KOC = "https://international.ku.edu.tr/undergraduate-programs/how-to-apply/";
const SABANCI = "https://iro.sabanciuniv.edu/en/required-examdiploma-list";
const SABANCI_AID = "https://www.sabanciuniv.edu/en/undergraduate-admissions/scholarships";
const BILKENT = "https://w3.bilkent.edu.tr/international/how-to-apply";
const BILKENT_AID =
  "https://w3.bilkent.edu.tr/international/scholarships-for-international-students";
const METU = "https://iso.metu.edu.tr/en/system/files/odtu_iso_requirements.pdf";
const BOGAZICI =
  "https://globalstudents.bogazici.edu.tr/en/pages/recognized-examinations-diplomas/3017";

const KOC_NOTE =
  "Yalnızca yurt dışından öğrenci kabulü için. Koç'un asgari puan listesi, okuduğumuzda hâlâ 2024 kabul döneminin tablolarını gösteriyordu; 2027 güz dönemi başvurusu da aynı listeye yönlendiriyor. Bu yüzden başvurmadan önce listeyi yeniden oku. Koç, adayları bütüncül olarak değerlendirdiğini söylüyor: asgari puan yalnızca başvurabilmeni sağlar, fazlasını değil.";

export const TURKEY_TR: CountryPage = {
  title: "Türkiye'de SAT: kimler için, hangi puanlar | Karman Prep",
  description:
    "Türkiye'deki öğrenciler için: Koç, Sabancı, Bilkent, ODTÜ ve Boğaziçi'ne kim SAT ile, kim YKS ile girer; asgari puanlar ve YKS ile çakışmayan SAT tarihleri.",
  headline: "Türkiye'de SAT hazırlığı",
  lede: "Türkiye'de SAT iki ayrı kapıdan birini açar; hangisini açacağını uyruğun ve lisen belirler. Durumunu seç: puanının ne işe yaradığını, her üniversitenin yayımladığı asgari puanı ve YKS ile çakışmayan sınav tarihlerini gör.",
  who: {
    headline: "Türkiye'de üniversiteye hangi sınavla girersin?",
    ask: "Sana uyan seçeneği seç. Alttaki puan listesi cevabına göre açılır.",
    choices: [
      {
        label: "T.C. vatandaşıyım, lisem Türkiye'de",
        answer:
          "Türkiye'deki üniversiteler seni YKS ile, TYT ve AYT sonuçlarınla alır. Koç, Sabancı, Bilkent, ODTÜ ve Boğaziçi'ndeki SAT yolu yurt dışından öğrenci kabulüdür; lise öğreniminin tamamını Türkiye'de veya KKTC'de gören T.C. vatandaşlarına ve ilk uyruğu T.C. olan çift uyruklulara kapalıdır. SAT puanın yurt dışındaki üniversiteler içindir: aşağıdaki listeler ABD'deki programlara kabul edilen öğrencilerin puanlarını gösterir; sayfanın devamında da bir puanın iki ABD üniversitesinde ne kadar burs getirdiğini görebilirsin.",
        opens: "abroad",
      },
      {
        label: "T.C. vatandaşıyım, lisenin tamamı yurt dışında",
        answer:
          "SAT puanınla yurt dışından öğrenci kabulüne başvurabilirsin. Kural, lise öğreniminin tamamını Türkiye ve KKTC dışındaki bir ülkede ve örgün eğitimle tamamlamış olmanı ister: uzaktan eğitimle alınan diploma sayılmaz. Aşağıdaki liste her üniversitenin yayımladığı asgari puanı gösterir.",
        opens: "home",
      },
      {
        label: "Yabancı uyrukluyum, lisem Türkiye dışında",
        answer:
          "Lisenin son sınıfındayken ya da mezun olduktan sonra SAT puanınla yurt dışından öğrenci kabulüne başvurabilirsin. Aşağıdaki liste her üniversitenin yayımladığı asgari puanı gösterir. Her biri bir alt sınırdır ve her üniversite kendi koşullarını da ekler.",
        opens: "home",
      },
      {
        label: "Yabancı uyrukluyum, lisem Türkiye'de",
        answer:
          "Bu, okula ne zaman kaydolduğuna bağlı. 2022-2023 eğitim-öğretim yılından önce kaydolduysan yurt dışından öğrenci kabulüne başvurabilirsin. 2022-2023'te veya daha sonra kaydolduysan yalnızca YKS sonucuyla girebilirsin; büyükelçilik okulunda ya da Millî Eğitim Bakanlığınca uluslararası özel öğretim kurumu sayılan bir okulda okuyorsan veya Bakanlığın bir projesi kapsamında geldiysen bu kural seni kapsamaz.",
        opens: "home",
      },
    ],
    source: {
      text: "Bunlar Yükseköğretim Kurulunun (YÖK) kurallarıdır; Sabancı'nın 2027-2028 için yayımladığı hâliyle aktardık. Mavi Kart sahipleri ve KKTC vatandaşları için aynı sayfada ayrı kurallar var. Her üniversite bu kuralları kendi yönergesiyle uygular; başvuracağın üniversitenin yönergesini oku.",
      link: ["Sabancı'nın 2027-2028 koşulları", WHO],
    },
  },
  home: {
    label: "Türkiye'de",
    how: "Bu liste yalnızca yurt dışından öğrenci kabulü içindir: yabancı uyruklular ve lise öğreniminin tamamını yurt dışında tamamlayan T.C. vatandaşları. Her sayı, üniversitenin kendi sayfasında yayımladığı asgari SAT toplam puanıdır. Bu bir alt sınırdır; YKS'deki taban puan gibi son yerleşen öğrencinin puanı değildir: Bilkent ve ODTÜ, bu puanı sağlamanın kabulü garanti etmediğini söylüyor. Bu üniversitelerden birinin, kabul ettiği öğrencilerin SAT puanlarını yayımladığı bir sayfa bulamadık. Türkiye'de lise okuyan bir T.C. vatandaşı bu üniversitelere YKS ile girer.",
    programs: [
      { at: "Koç", name: "Tıp (2024 listesi)", least: 1450, note: KOC_NOTE, url: KOC },
      { at: "Koç", name: "Hukuk (2024 listesi)", least: 1420, note: KOC_NOTE, url: KOC },
      {
        at: "Boğaziçi",
        name: "Mühendislik: Math bölümünden 700 ile birlikte",
        least: 1350,
        note: "Yalnızca yurt dışından öğrenci kabulü için. Boğaziçi, Mühendislik Fakültesi adaylarından 1600 üzerinden 1350 ve Math bölümünden 800 üzerinden 700 ister; puanın tek bir sınav tarihinden gelmesi gerekir, çünkü superscore kabul etmez. Listesinde yıl belirtilmiyor; 2027 başvuruları duyurulduğunda listeyi yeniden oku.",
        url: BOGAZICI,
      },
      { at: "Koç", name: "Mühendislik (2024 listesi)", least: 1300, note: KOC_NOTE, url: KOC },
      {
        at: "Boğaziçi",
        name: "Fen ve diğer programların çoğu",
        least: 1300,
        note: "Yalnızca yurt dışından öğrenci kabulü için. Fen programları ayrıca Math bölümünden 800 üzerinden 700 ister. Eğitim Fakültesi 1200 ister. Boğaziçi superscore kabul etmez ve listesinde yıl belirtilmiyor.",
        url: BOGAZICI,
      },
      { at: "Koç", name: "Fen (2024 listesi)", least: 1260, note: KOC_NOTE, url: KOC },
      {
        at: "ODTÜ",
        name: "Tüm programlar (2024 listesi)",
        least: 1200,
        note: "Yalnızca yurt dışından öğrenci kabulü için. Mühendislik, Mimarlık ve Fen Edebiyat Fakültesinin fen programları ayrıca Math bölümünden 800 üzerinden 700 ister. ODTÜ bir SAT sonucunu 2 yıl geçerli sayar ve bu koşulları sağlamanın kabulü garanti etmediğini söyler. Listesi en son Ocak 2024'te güncellendi.",
        url: METU,
      },
      {
        at: "Koç",
        name: "Ekonomi, sosyal bilimler, hemşirelik (2024 listesi)",
        least: 1200,
        note: KOC_NOTE,
        url: KOC,
      },
      {
        at: "Sabancı",
        name: "Tüm programlar",
        least: 1100,
        note: "Yalnızca yurt dışından öğrenci kabulü için. 1100 puanın, son 2 yıl içindeki tek bir sınav tarihinden gelmesi gerekir: Sabancı superscore kabul etmez. SAT, listesindeki birçok sınav ve diplomadan biridir. College Board kodu 7100'dür.",
        url: SABANCI,
      },
      {
        at: "Bilkent",
        name: "Tüm programlar",
        least: 1000,
        note: "Yalnızca yurt dışından öğrenci kabulü için. Bilkent, asgari puanları sağlamanın bir programa kabulü garanti etmediğini söylüyor ve tahmini puanları değerlendirmiyor: başvurduğunda sonucun açıklanmış olmalı.",
        url: BILKENT,
      },
    ],
  },
  use: {
    headline: "Yurt dışından öğrenci kabulünde her üniversite ne istiyor?",
    list: [
      {
        name: "Koç Üniversitesi",
        rule: "Her fakülte için ayrı bir asgari puan yayımlıyor: Tıp için 1450, Hukuk için 1420, Mühendislik için 1300, Fen için 1260, diğerleri için 1200. 2 yıldan eski sınav puanlarını kabul etmiyor. Liste, okuduğumuzda hâlâ 2024 kabul döneminin tablolarını gösteriyordu.",
        now: {
          text: "2027 güz dönemi başvurusu bu listeye yönlendiriyor. Açtığımız tek program olan Uluslararası İlişkiler için son başvuru günü 30 Haziran 2027.",
          until: "2027-06-30",
        },
        url: KOC,
      },
      {
        name: "Sabancı Üniversitesi",
        rule: "Tüm programlar için 1600 üzerinden 1100 istiyor; puan, son 2 yıl içindeki tek bir sınav tarihinden gelmeli. Farklı tarihlerdeki en iyi bölüm puanlarını birleştiren superscore'u kabul etmiyor. College Board kodu 7100.",
        now: {
          text: "2027-2028 başvurularını 27 Ağustos 2027, Türkiye saatiyle 16.00'ya kadar alıyor. Bundan önceki son SAT 5 Haziran'da.",
          until: "2027-08-27",
        },
        url: SABANCI,
      },
      {
        name: "Bilkent Üniversitesi",
        rule: "1600 üzerinden 1000 istiyor. Tahmini puanları değerlendirmiyor; bu yüzden başvurduğun gün sonucun açıklanmış olmalı.",
        now: {
          text: "2027-2028 başvurularını 1 Şubat ile 16 Temmuz 2027 arasında alıyor. Bundan önceki son SAT 5 Haziran'da.",
          until: "2027-07-16",
        },
        url: BILKENT,
      },
      {
        name: "Orta Doğu Teknik Üniversitesi (ODTÜ)",
        rule: "1200 istiyor; Mühendislik, Mimarlık ve Fen Edebiyat Fakültesinin fen programlarında ayrıca Math bölümünden 800 üzerinden 700 istiyor. Bir SAT sonucu 2 yıl geçerli. Listesi en son Ocak 2024'te güncellendi. 2026-2027 için başvuruları 1 Haziran ile 12 Temmuz arasında aldı; kontrol ettiğimizde 2027-2028 tarihleri henüz açıklanmamıştı.",
        url: METU,
      },
      {
        name: "Boğaziçi Üniversitesi",
        rule: "Mühendislik için Math bölümünden 700 ile birlikte 1350, fen programları için Math bölümünden 700 ile birlikte 1300, Eğitim için 1200, diğer bütün programlar için 1300 istiyor. Superscore kabul etmiyor. 2026-2027 için başvuruları 6 Nisan ile 5 Haziran arasında aldı; kontrol ettiğimizde 2027-2028 tarihleri henüz açıklanmamıştı.",
        url: BOGAZICI,
      },
    ],
    ask: "Bunların hiçbiri Türkiye'de lise okuyan bir T.C. vatandaşı için değildir; o öğrenci bu üniversitelere YKS ile girer. Bu yol senin yolunsa, sınava kaydolmadan önce üniversitenin kendi sayfasını oku: bu listelerden ikisi 2024'ten kalma.",
  },
  money: [
    {
      name: "Sabancı: her uluslararası aday değerlendiriliyor",
      rule: "Sabancı, başvuru koşullarını sağlayan her uluslararası adayı burs için otomatik olarak değerlendiriyor. Belirli puanların belirli bir burs düzeyini garanti etmediğini, bursların her düzeyde sınırlı olduğunu ve erken başvuranların öncelikli olduğunu söylüyor.",
      url: SABANCI_AID,
    },
    {
      name: "Bilkent: %20'den %100'e kadar öğrenim ücreti bursu",
      rule: "Bilkent, uluslararası öğrencilere %20'den %100'e kadar, %20'lik basamaklarla beş düzeyde öğrenim ücreti bursu veriyor. Lise notlarına ve ulusal ya da uluslararası sınav puanlarına bakıyor; hiçbir düzey için bir puan yayımlamıyor.",
      url: BILKENT_AID,
    },
  ],
  school: {
    headline: "YKS'den SAT sınavına: neler değişiyor?",
    items: [
      [
        "Yanlış cevaplar",
        "YKS'de dört yanlış bir doğruyu götürür; bu yüzden emin olmadığın soruyu boş bırakmaya alışırsın. SAT sınavında College Board'un kendi tavsiyesi bunun tersi: boş bırakmaktansa tahmin etmek daha iyidir.",
      ],
      [
        "Hesap makinesi",
        "ÖSYM, sınav binasına hesap makinesi sokulmasına izin vermez. SAT sınavında Math bölümünün tamamında hesap makinesi kullanabilirsin; sınav uygulamasının içinde bir Desmos grafik hesap makinesi de vardır. Sınav gününden önce kullanmayı öğren.",
      ],
      [
        "Süre",
        "2026'da TYT 165, AYT 180 dakika sürdü; ikisi de kâğıt üzerinde ve aynı hafta sonunda yapıldı. SAT, kendi dizüstü bilgisayarında 2 saat 14 dakika sürer: Reading and Writing bölümünde 54, Math bölümünde 44 soru vardır.",
      ],
      [
        "Sınavın yapısı",
        "SAT sınavının her bölümü iki modülden oluşur; ilk modüldeki başarın ikincisinin zorluğunu belirler. Her şey İngilizcedir, matematik soruları da.",
      ],
      [
        "Yılda kaç kez",
        "YKS yılda bir kez yapılır. SAT yılda birkaç kez yapılır; bu yüzden ikinci bir deneme sana bir yıl kaybettirmez.",
      ],
      [
        "Hangi sınav sayılır",
        "ABD üniversitelerinin her biri kendi kuralını koyar. Türkiye'de yurt dışından öğrenci kabulünde Sabancı ve Boğaziçi superscore kabul etmez: toplam puanın tamamı tek bir sınav tarihinden gelmelidir.",
      ],
    ],
  },
  taking: {
    headline: "Türkiye'de SAT sınavına girmek",
    clash: {
      "2027-03-06":
        "YKS'den on beş hafta önce. YKS'ye de giriyorsan ona en çok zaman bırakan tarih bu.",
      "2027-05-01": "19 Haziran'daki TYT'den ve 20 Haziran'daki AYT'den yedi hafta önce.",
      "2027-06-05":
        "19 Haziran'daki TYT'den ve 20 Haziran'daki AYT'den iki hafta önce. Bilkent başvuruları 16 Temmuz'da, Sabancı başvuruları 27 Ağustos'ta bitmeden önceki son SAT.",
    },
    best: {
      text: "12. sınıftaysan ve önünde YKS varsa SAT sınavına martta veya mayısta gir: 5 Haziran, TYT'den iki hafta önce. 11. sınıftaysan 1 Mayıs veya 5 Haziran sana ilk puanını verir; 28 Ağustos'ta yapılması beklenen ağustos sınavı da ABD'deki erken başvuruların son tarihlerinden önce ikinci bir deneme olur.",
      until: "2027-05-01",
    },
    centers:
      "College Board, Türkiye için Mart 2027'de 101, mayısta 95, haziranda 109 sınav merkezi listeledi. Bunların yaklaşık üçte biri İstanbul'da; Ankara ve İzmir'de her tarihte en az 10'ar merkez vardı. Liste doğuda Erzurum, Van ve Diyarbakır'a kadar uzanıyor.",
    cities: [
      "İstanbul",
      "Ankara",
      "İzmir",
      "Bursa",
      "Antalya",
      "Eskişehir",
      "Kayseri",
      "Diyarbakır",
      "Malatya",
      "Mersin",
      "Adana",
      "Gaziantep",
      "Hatay",
      "Erzurum",
      "Van",
      "Sivas",
      "Tekirdağ",
      "Balıkesir",
      "Manisa",
      "Isparta",
      "Bodrum",
      "Marmaris",
      "Söke",
      "Denizli (mart ve haziran)",
      "Muş (mart)",
      "Kocaeli (haziran)",
      "Bitlis (haziran)",
    ],
    pay: "Ücret ABD doları olarak belirlenir; liraya çevrildiğinde ne tutacağına bankan karar verir. Türkiye'deki hiçbir merkez, College Board'un 24 dolar ek ücret alan merkezler listesinde yok.",
    id: "Süresi dolmamış, fotoğraflı bir kimlik getir: kimlik kartın, pasaportun ya da şu anda okuduğun okulun öğrenci kimliği. Belgenin aslı olmalı; fotokopisi ya da telefondaki fotoğrafı kabul edilmez. Adın, sınav giriş belgendeki (admission ticket) adla birebir aynı olmalı. Sınava başka bir ülkede gireceksen pasaportunu getir.",
  },
  questions: [
    [
      "T.C. vatandaşıyım ve Türkiye'de lise okuyorum. SAT ile Koç'a ya da Boğaziçi'ne girebilir miyim?",
      "Hayır. Türkiye'deki üniversiteler seni YKS ile alır. Bu üniversitelerin SAT yolu, yabancı uyruklular ve lise öğreniminin tamamını yurt dışında tamamlayan T.C. vatandaşları içindir. SAT puanın Türkiye dışında geçerlidir: ABD üniversiteleri onu değerlendirir; bunlardan ikisi bir puanın ne kadar burs getirdiğini yayımlıyor.",
    ],
    [
      "Sabancı için 1100 yeter mi?",
      "Yurt dışından öğrenci kabulünde başvurmaya yeter, fazlasına değil. 1100, Sabancı'nın tek bir sınav tarihinden kabul ettiği en düşük toplam puandır. Kabul ettiği öğrencilerin puanlarını yayımladığı bir sayfa bulamadık; Sabancı, belirli puanların belirli bir burs düzeyini garanti etmediğini de söylüyor. Bu yüzden alt sınırın epey üstünü hedefle.",
    ],
    [
      "Aynı yıl hem YKS'ye hem SAT sınavına hazırlanabilir miyim?",
      "Takvim buna izin veriyor. 6 Mart'taki SAT, YKS'den on beş hafta; 1 Mayıs'taki SAT ise yedi hafta önce. İki sınav farklı alışkanlıkları ödüllendirir; en başta da yanlış cevaplar ve hesap makinesi konusunda. Bu yüzden SAT için ayrıca alıştırma yap.",
    ],
    [
      "Kendi bilgisayarımı mı getireceğim?",
      "Evet: Bluebook uygulaması yüklü bir Windows ya da Mac dizüstü bilgisayar veya bir iPad. Windows 11 (24H2), macOS 15 veya iPadOS 18 ya da daha yeni bir sürüm gerekir. Telefon ya da kendi Chromebook'un olmaz. Cihazın yoksa College Board'dan ödünç isteyebilirsin: önce sınava kaydol, sonra sınavdan en az 30 gün önce talepte bulun. Talebini ailenden olmayan bir yetişkinin onaylaması gerekir ve onay kesin değildir.",
    ],
  ],
  help: {
    text: "EducationUSA, Amerika Birleşik Devletleri'nde okumak isteyen öğrencilere danışmanlık verir. Türkiye'de Ankara'daki Türk Amerikan Derneğinde bir merkezi var; listesinde Adana'da bir merkez daha yer alıyor.",
    link: ["Ankara'da EducationUSA", "https://educationusa.state.gov/node/17869"],
  },
  checked: "27 Aralık 2026'da kontrol edildi.",
};
