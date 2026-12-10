// "Novo": the latest update, in one place. The Info button (top right) shows it under "Novo" with a dot until opened
// (build.mjs pastes it into js/25-info.js at /*@novo*/), and every device signed up for notifications gets `push` once
// (announcePush in push.mjs, a batch per cron run, only within SEND_DAYS of `at` and 9:00-21:00 Belgrade time).
// A new announcement: change `id` (never reuse one), `at` (today), the texts. push: null = only the Info dot, no push.
export const NOVO = {
  id: "odbori-2026-12",
  at: "2026-12-11",
  push: { t: "Tražili ste, napravili smo", b: "Od sada možete pratiti i odbore na Skupština app.", url: "/#novo" },
  title: "Praćenje odbora",
  items: [
    ["Odbori uživo", "kad zaseda odbor, gledaj ga u Uživo; kad ih ima više, biraš koji."],
    ["Obaveštenja", "zvonce na odboru ili na najavljenoj sednici javi kad počne."],
    ["Arhiva i Sala", "snimci sednica odbora, ko je bio prisutan i ko je član kog odbora."],
  ],
};
export const SEND_DAYS = 3;
