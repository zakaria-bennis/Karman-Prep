// Where a student from the Chinese mainland can sit the SAT: College Board's own lists for Hong Kong and Macau,
// test day by test day, read a second time on the days named here (docs/search/china-local.md). A venue's rooms
// are counted together; `full` is how many of them the search marked as having no seat on that day; `fee` says the
// venue is on College Board's list of centers that add $24 (August 2026 to June 2027). The names stay as College
// Board prints them, in every language: they are what a student looks for when registering.
export type TripPlace = "hongkong" | "macau";
export type Venue = { name: string; rooms: number; full: number; fee: boolean };
export type TripList = { read: string; venues: readonly Venue[] };
export type Trip = Readonly<Record<string, Record<TripPlace, TripList>>>;

export const TRIP_PLACES: readonly TripPlace[] = ["hongkong", "macau"];
export const CENTER_FEE = 24;
export const CENTER_FEES_URL =
  "https://satsuite.collegeboard.org/sat/registration/international-testing/fees";

const one = (name: string, fee: boolean, full = 0): Venue => ({ name, rooms: 1, full, fee });
const CITY_U = "City University of Macau (ITTC)";
const FONG_CHONG = "Macau Fong Chong School of Taipa";
const LUSO = "Escola Luso-Chinesa Técnico-Profissional";

export const CHINA_TRIP: Trip = {
  "2027-03-06": {
    hongkong: {
      read: "2026-12-26",
      venues: [
        { name: "HKEAA Hung Hom Exam Centre", rooms: 4, full: 4, fee: true },
        one("HKEAA San Po Kong Office", true, 1),
        { name: "Regal Airport Hotel", rooms: 2, full: 1, fee: true },
        { name: "Gold Coast Hotel", rooms: 2, full: 1, fee: true },
        { name: "Regala Skycity Hotel", rooms: 2, full: 0, fee: true },
      ],
    },
    macau: {
      read: "2026-12-26",
      venues: [
        one("Artyzen Grand Lapa", true),
        one(LUSO, true),
        one("Galaxy International Convention Center", true),
        one("Grand Coloane Resort", true),
        one("Macau Tower", true),
        one(FONG_CHONG, false),
        one(CITY_U, false, 1),
      ],
    },
  },
  "2027-05-01": {
    hongkong: {
      read: "2026-10-03",
      venues: [
        { name: "HKEAA Hung Hom Exam Centre", rooms: 4, full: 0, fee: true },
        { name: "HKEAA San Po Kong Office", rooms: 2, full: 1, fee: true },
      ],
    },
    macau: {
      read: "2026-12-27",
      venues: [one(CITY_U, false), one(FONG_CHONG, false)],
    },
  },
  "2027-06-05": {
    hongkong: {
      read: "2026-12-27",
      venues: [
        one("HKEAA Asia World Expo, Zone A", true),
        one("HKEAA San Po Kong Office", true, 1),
      ],
    },
    macau: {
      read: "2026-12-27",
      venues: [
        one("Artyzen Grand Lapa", true),
        one(LUSO, true),
        one("Grand Coloane Resort", true),
        one("Macau Tower", true),
        one("The Lotus Room", true),
        one(CITY_U, false),
        one(FONG_CHONG, false),
        one("Pui Ching Middle School", false),
      ],
    },
  },
};

/** How many venues and rooms a list holds, and how many rooms showed no seat. */
export const countOf = ({ venues }: TripList) => ({
  venues: venues.length,
  rooms: venues.reduce((n, v) => n + v.rooms, 0),
  full: venues.reduce((n, v) => n + v.full, 0),
  fee: venues.filter((v) => v.fee).length,
});
