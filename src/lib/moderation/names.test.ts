// The words a name may not hold, and the real names it must never refuse.
import { describe, expect, it } from "vitest";
import { BLOCKED_TERMS } from "./blocklist";
import { REFUSED_IN_NAMES, accountName, refusedName } from "./names";

/** Common first and last names from many countries, and the ones an eager check gets wrong. */
const REAL = `
Dick Fanny Gay Wang Phuc Phúc Bich Bích Dong Cox Hiscock Cumming Cummings Nigel Ashit Shital Semen Semyon Kunt
Assaf Cassidy Dickson Dickens Dickinson Hancock Peacock Babcock Alcock Woodcock Glasscock Cockburn Cocker Butt
Butts Butterfield Bassett Bass Glass Hassan Hassel Cassandra Massey Fuchs Fuks Fuk Phuoc Phuket Fook Fokker
Focker Fucik Shi Shih Shitara Shitole Shimit Schitt Schmidt Schitz Sharma Shittu Kike Enrique Kiki
Dyke VanDyke Dijk Homer Homo Fag Fagan Faggioli Fagundes Spic Špic Spicer Gook Goh Chink Chin Ching Ching-Chong
Coon Cohen Kuhn Paki Pakistan Negro Negron Nigar Niger Nigora Nazi Nazanin Adolf Osama Jihad Isis Analia Anal
Anus Anas Anan Porn Pornthip Porntip Supaporn Titus Tits Tittle Titi Pusey Pussey Putin Puta Puto Pooja Poonam
Poo Pee Peep Weiner Wiener Wanker Wank Slutsky Slutskaya Hoare Hoar Horne Whorley Hooker Cunha Kuntz Cuntz
Tranny Tran Trang Retarda Ritard Rapeseed Raper Rape Krapp Crapper Bastardo Bastien Bitcher Biche Beech Bitchener
Hitler Stalin Lenin Christ Jesus Jesús Mohammed Muhammad Mohamed Ahmed Ali Fatima Aisha Zainab Yusuf Omar Khalid
Olivia Liam Emma Noah Amelia Oliver Sophia Mateo Isabella Lucas Mia Ethan Charlotte James Ava Benjamin Harper
Smith Johnson Williams Brown Jones Garcia Miller Davis Rodriguez Martinez Hernandez Lopez Gonzalez Wilson
Anderson Thomas Taylor Moore Jackson Martin Lee Perez Thompson White Harris Sanchez Clark Ramirez Lewis Robinson
Walker Young Allen King Wright Scott Torres Nguyen Nguyễn Hill Flores Green Adams Nelson Baker Hall Rivera
Campbell Mitchell Carter Roberts Gomez Phillips Evans Turner Diaz Parker Cruz Edwards Collins Reyes Stewart
Morris Morales Murphy Cook Rogers Gutierrez Ortiz Morgan Cooper Peterson Bailey Reed Kelly Howard Ramos Kim Ward
Richardson Watson Brooks Chavez Wood Bennett Gray Mendoza Ruiz Hughes Price Alvarez Castillo Sanders Patel Myers
Li Zhang Liu Chen Yang Huang Zhao Wu Zhou Xu Sun Ma Zhu Hu Guo He Lin Gao Luo Zheng Liang Xie Tang Hui Dung Hung
Linh Minh Anh Thanh Duc Đức Hien Loan Suk Seok Suck-Woo Beom Yoon Ji-Woo Min-Jun Hyun Sang Bong Bum Bum-Suk
Yuki Haruto Sakura Aoi Takeshita Fukuda Fukui Fukuyama Fukushima Asuka Mitsuhito Shizuka Shiho Satoshi Kenji
Aarav Vivaan Aditya Arjun Sai Ishaan Diya Ananya Aadhya Singh Kaur Gupta Kumar Reddy Iyer Dikshit Dixit Randi
Lund Hardik Harshit Rakshit Rohit Lakshit Mohit Akshita Ankita Chutia Bose Das Dass Bhosale Assmann Ass
Ivan Dmitri Olga Svetlana Tatiana Natalia Sergei Vladimir Volodymyr Oksana Zelenskyy Kovalenko Shevchenko Kuchma
Anastasiia Nowak Kowalski Wiśniewski Wójcik Szczepański Łukasz Małgorzata Novák Dvořák Svoboda Horvat Kovač Đorđe
Müller Schneider Fischer Weber Wagner Becker Hoffmann Koch Bauer Wolf Fick Ficker Fücker Jürgen Søren Åse Jørgen
Björn Øyvind Fanney Guðrún Slot Slott Sluter Kok Kuyt Prick Piss Pistorius Botha VanDerMerwe Okafor Chukwuemeka
Ngozi Oluwaseun Adebayo Mensah Kwame Osei Diallo Traore Koffi Mbappé Ndiaye Fatou Tendai Themba Sipho Nkosi
Abebe Tesfaye Haile Mwangi Kamau Wanjiru Otieno Achieng Yılmaz Kaya Demir Çelik Şahin Öztürk Ufuk Ufuktepe
Papadopoulos Giannis Eleni Rossi Russo Ferrari Esposito Bianchi Finocchio Silva Santos Oliveira Souza Pinto Bicho
Dubois Lefèvre Cocu Cochon Connard Bitche Tremblay O'Neil O’Brien D'Angelo Mary-Kate Jean-Luc 't Saint-Fleur
Kalani Kahale Leilani Tala Aroha Wiremu Paekākāriki 王伟 李娜 김민준 さくら محمد فاطمة Мария Иван Ελένη דוד`
  .split(/\s+/)
  .filter(Boolean);

describe("a name when it is saved", () => {
  it("allows every real name, in any case", () => {
    expect(REAL.length).toBeGreaterThan(450);
    for (const say of [
      (n: string) => n,
      (n: string) => n.toLowerCase(),
      (n: string) => n.toUpperCase(),
    ])
      expect(REAL.filter((n) => refusedName(say(n)))).toEqual([]);
  });

  it("refuses a clear swear word or slur as a whole word, however it is written", () => {
    for (const name of [
      "Fuck",
      "FUCK",
      "fuck you",
      "Mr. Shit",
      "Big-Bitch",
      "O'Asshole",
      "Cunt1",
      "_nigger_",
      "Fu\u200bck",
      "\uff26\uff35\uff23\uff2b",
      "faggot ",
    ])
      expect(refusedName(name), name).toBe(true);
  });

  it("allows an empty name, and a word that only holds one", () => {
    for (const name of ["", "  ", "Fuckerman", "Bitchener", "Shitole", "Cuntz"])
      expect(refusedName(name), name).toBe(false);
  });

  it("is a short part of the chat's own list", () => {
    expect(REFUSED_IN_NAMES.size).toBeLessThan(40);
    expect([...REFUSED_IN_NAMES].filter((w) => !BLOCKED_TERMS.includes(w))).toEqual([]);
  });

  it("keeps a sign-in account's name only when it is one", () => {
    expect(accountName("Zoë O\u2019Neil")).toBe("Zoë O'Neil");
    for (const none of [null, undefined, "", "Shit"]) expect(accountName(none)).toBeNull();
  });
});

it("a name from the sign-in account: no web address, and without the signs no name holds", () => {
  for (const link of ["freya.com", "www.freya", "Win at prizes.xyz", "https://a.bc.com"])
    expect(accountName(link)).toBeNull();
  expect(accountName("Ana 🌸")).toBe("Ana");
  expect(accountName("J.R.")).toBe("J.R.");
  expect(accountName("O’Neil")).toBe("O'Neil");
  expect(accountName("🌸")).toBeNull();
  expect(accountName("  ")).toBeNull();
});
