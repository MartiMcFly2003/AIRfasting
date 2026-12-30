import type { ISODate } from "@/lib/calendar";

/**
 * The traditions a person can follow, in Divya's order.
 *
 * All of them start switched on. The screen is then useful to someone who has chosen nothing,
 * and a person who follows one tradition turns the rest off rather than having to find their
 * own before the screen says anything at all.
 */
export const TRADITIONS = [
  "Hindu",
  "Muslim",
  "Christian",
  "Orthodox",
  "Jewish",
  "Buddhist",
  "Bahá\u2019í",
  "Jain",
] as const;

export type Tradition = (typeof TRADITIONS)[number];

export interface Observance {
  id: string;
  tradition: Tradition;
  name: string;
  /** The line under the name: tradition, what the fast is, how long. Divya's wording. */
  detail: string;
  /** A fixed date, as ISO. Absent on the recurring patterns, which have `cadence` instead. */
  date?: ISODate;
  /** "Mon Thu", "Fri", "Moon", "8th 14th" — what recurs, shown where a date would be. */
  cadence?: string;
}

/**
 * The year's sacred fasting days.
 *
 * Transcribed from Divya's Sacred screen rather than assembled from general knowledge: the
 * names, the descriptions and the dates are hers, including the two she marks as approximate
 * ("date by moon sighting" for Ramadan, "varies by country" for Vesak).
 *
 * THE DATED ENTRIES ARE 2027 ONLY. Ramadan moves with a sighting, Vesak with the country,
 * Easter and the dates hanging off it move every year, and the Hebrew dates follow their own
 * calendar. A fixed table is right for the launch year and wrong from January 2028, so it is
 * kept in one list that a person can check and replace rather than spread through the screen.
 * Who checks it each year, and which entries should say "date varies" instead of naming a day,
 * is an open question for Divya.
 *
 * Deliberately no fasting instructions beyond what each tradition says of itself. The app has
 * a view about fasting; it does not have a view about anybody's religion, and a screen that
 * described these days in the app's own voice would be taking one.
 */
export const OBSERVANCES: Observance[] = [
  // Dated, in the order they fall.
  { id: "ram", tradition: "Muslim", date: "2027-02-08", name: "Ramadan begins",
    detail: "Muslim · 30 days, dawn to sunset · date by moon sighting" },
  { id: "ash", tradition: "Christian", date: "2027-02-10", name: "Ash Wednesday · Lent",
    detail: "Christian · 40 days to Easter · 24h AIR" },
  { id: "mag", tradition: "Buddhist", date: "2027-02-20", name: "Magha Puja",
    detail: "Buddhist · full moon Uposatha · no food after noon" },
  { id: "bah", tradition: "Bahá\u2019í", date: "2027-03-02", name: "The Bahá\u2019í Fast",
    detail: "Bahá\u2019í · Mar 2 to 20, sunrise to sunset" },
  { id: "shiv", tradition: "Hindu", date: "2027-03-06", name: "Maha Shivaratri",
    detail: "Hindu · night of Shiva · 24h AIR" },
  { id: "cm", tradition: "Orthodox", date: "2027-03-15", name: "Clean Monday · Great Lent",
    detail: "Orthodox Christian · 48 days to Pascha" },
  { id: "est", tradition: "Jewish", date: "2027-03-22", name: "Fast of Esther",
    detail: "Jewish · dawn to dusk, eve of Purim" },
  { id: "gf", tradition: "Christian", date: "2027-03-26", name: "Good Friday",
    detail: "Christian · 24h AIR" },
  { id: "chn", tradition: "Hindu", date: "2027-04-07", name: "Chaitra Navratri",
    detail: "Hindu · nine nights of the Goddess" },
  { id: "ves", tradition: "Buddhist", date: "2027-05-20", name: "Vesak",
    detail: "Buddhist · Uposatha day · date varies by country" },
  { id: "tam", tradition: "Jewish", date: "2027-07-22", name: "Fast of Tammuz",
    detail: "Jewish · 17 Tammuz · dawn to nightfall" },
  { id: "tba", tradition: "Jewish", date: "2027-08-12", name: "Tisha B\u2019Av",
    detail: "Jewish · sunset Aug 11 to nightfall Aug 12 · 25h" },
  { id: "par", tradition: "Jain", date: "2027-08-29", name: "Paryushana",
    detail: "Jain · Aug 29 to Sep 5 · fasting and forgiveness" },
  { id: "nav", tradition: "Hindu", date: "2027-09-30", name: "Sharad Navratri",
    detail: "Hindu · nine nights of the Goddess" },
  { id: "ged", tradition: "Jewish", date: "2027-10-04", name: "Fast of Gedaliah",
    detail: "Jewish · dawn to nightfall" },
  { id: "yk", tradition: "Jewish", date: "2027-10-10", name: "Yom Kippur",
    detail: "Jewish · sunset Oct 10 to nightfall Oct 11 · 25h" },

  // Recurring patterns, which belong under the dated days rather than scattered among them.
  { id: "monthu", tradition: "Muslim", cadence: "Mon Thu", name: "Monday and Thursday fasts",
    detail: "Muslim · sunnah fast, dawn to sunset · weekly" },
  { id: "jmt", tradition: "Jewish", cadence: "Mon Thu", name: "Monday and Thursday fasts",
    detail: "Jewish · traditional voluntary fast, dawn to nightfall" },
  { id: "ykk", tradition: "Jewish", cadence: "Moon", name: "Yom Kippur Katan",
    detail: "Jewish · the day before each new moon" },
  { id: "fri", tradition: "Christian", cadence: "Fri", name: "Friday fast",
    detail: "Christian · a weekly fast or light day" },
  { id: "wf", tradition: "Orthodox", cadence: "Wed Fri", name: "Wednesday and Friday fasts",
    detail: "Orthodox Christian · weekly" },
  { id: "som", tradition: "Hindu", cadence: "Mon", name: "Somvar vrat",
    detail: "Hindu · Monday fast for Shiva · weekly" },
  { id: "tithi", tradition: "Jain", cadence: "8th 14th", name: "Ashtami and Chaturdashi",
    detail: "Jain · 8th and 14th lunar days" },
  { id: "upo", tradition: "Buddhist", cadence: "Moon", name: "Uposatha days",
    detail: "Buddhist · new and full moon · no food after noon" },
];

/** The year the dated entries above describe. Shown on the screen so the table is never
 *  silently out of date: if it says 2027 and it is 2028, that is visible rather than wrong. */
export const OBSERVANCE_YEAR = 2027;
