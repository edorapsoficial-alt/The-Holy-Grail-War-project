import { isShopkeeperJobTitle, type CivilianProfile } from "./types.js";

const GIVEN_NAMES: ReadonlyArray<string> = [
  "Akira",
  "Ayaka",
  "Daichi",
  "Emi",
  "Fumiko",
  "Haruka",
  "Hayato",
  "Hinata",
  "Itsuki",
  "Jiro",
  "Kaede",
  "Kazuki",
  "Keiko",
  "Kenji",
  "Kenta",
  "Koharu",
  "Kouhei",
  "Mai",
  "Makoto",
  "Manami",
  "Masaru",
  "Mayumi",
  "Minato",
  "Misaki",
  "Naoki",
  "Natsuki",
  "Noboru",
  "Riku",
  "Rina",
  "Ryota",
  "Saki",
  "Shinji",
  "Shiori",
  "Sora",
  "Takahiro",
  "Tomoya",
  "Tsubasa",
  "Yui",
  "Yuji",
  "Yuna",
];

const SURNAMES: ReadonlyArray<string> = [
  "Akiyama",
  "Asano",
  "Baba",
  "Chikamatsu",
  "Eguchi",
  "Fukuda",
  "Furukawa",
  "Hagiwara",
  "Hamada",
  "Hattori",
  "Hayakawa",
  "Hirata",
  "Honda",
  "Hori",
  "Ichikawa",
  "Imai",
  "Iwata",
  "Kagami",
  "Kamata",
  "Kawabata",
  "Kitamura",
  "Komatsu",
  "Kurihara",
  "Kuroda",
  "Matsui",
  "Miyazaki",
  "Mizuno",
  "Mochizuki",
  "Nagai",
  "Nakahara",
  "Nakanishi",
  "Narita",
  "Nishida",
  "Nomura",
  "Ohashi",
  "Okubo",
  "Ono",
  "Ozawa",
  "Sakai",
  "Sakurai",
];

const BIRTHPLACES: ReadonlyArray<string> = [
  "Fuyuki City",
  "Shinto, Fuyuki",
  "Miyama, Fuyuki",
  "Kobe",
  "Osaka",
  "Kyoto",
  "Misaki Town",
  "Yokohama",
  "Nagoya",
  "Sapporo",
];

const NON_SHOPKEEPER_JOBS: ReadonlyArray<string> = [
  "Software Engineer",
  "Architect",
  "Journalist",
  "Pharmacist",
  "Translator",
  "University Lecturer",
  "Bank Analyst",
  "Photographer",
  "Accountant",
  "Museum Curator",
  "Civil Engineer",
  "Veterinarian",
  "Graphic Designer",
  "Structural Engineer",
  "Optometrist",
  "Acoustic Technician",
  "Urban Planner",
  "Archivist",
].filter((job) => !isShopkeeperJobTitle(job));

const HOBBIES: ReadonlyArray<string> = [
  "Landscape Photography",
  "Analog Synthesizers",
  "Indoor Bouldering",
  "Sourdough Baking",
  "Brush Calligraphy",
  "Road Cycling",
  "Speed Chess",
  "Birdwatching",
  "Model Railroading",
  "Tea Ceremony",
  "Woodworking",
  "Vinyl Collecting",
  "Urban Sketching",
  "Backyard Astronomy",
];

const SECTOR_NAMES: Readonly<Record<number, string>> = {
  1: "Commercial Center",
  2: "Industrial District",
  3: "Park & Temple",
  4: "Bohemian District",
  5: "Shopping Mall",
  6: "Church Hill",
  7: "Residential District",
  8: "Harbor / Docks",
  9: "School District",
};

function pickOne<T>(items: ReadonlyArray<T>, rng: () => number): T {
  const index = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)));
  return items[index];
}

function pickUniqueFullName(used: Set<string>, rng: () => number): string {
  for (let attempt = 0; attempt < 256; attempt++) {
    const candidate = `${pickOne(GIVEN_NAMES, rng)} ${pickOne(SURNAMES, rng)}`;
    if (!used.has(candidate)) {
      return candidate;
    }
  }

  for (const given of GIVEN_NAMES) {
    for (const surname of SURNAMES) {
      const candidate = `${given} ${surname}`;
      if (!used.has(candidate)) {
        return candidate;
      }
    }
  }

  let suffix = 2;
  while (true) {
    const candidate = `${pickOne(GIVEN_NAMES, rng)} ${pickOne(SURNAMES, rng)} ${suffix}`;
    if (!used.has(candidate)) {
      return candidate;
    }
    suffix++;
  }
}

export interface GeneratePlayerCoverProfileOptions {
  usedNames?: Iterable<string> | ReadonlySet<string>;
  appearanceId?: string;
  rng?: () => number;
}

const BRIEF_BIO_TEMPLATES: ReadonlyArray<(ctx: {
  birthplace: string;
  job: string;
  hobby: string;
  homeSectorName: string;
}) => string> = [
  ({ job, homeSectorName }) =>
    `Keeps a quiet ${job.toLowerCase()} desk near ${homeSectorName} and rarely misses the morning train.`,
  ({ birthplace, job, hobby }) =>
    `Moved from ${birthplace} for ${job.toLowerCase()} work and unwinds with ${hobby.toLowerCase()} on weekends.`,
  ({ homeSectorName, hobby }) =>
    `Known around ${homeSectorName} for carrying an old canvas bag and talking about ${hobby.toLowerCase()}.`,
  ({ job, birthplace }) =>
    `A methodical ${job.toLowerCase()} originally from ${birthplace} who prefers late-evening walks over crowds.`,
  ({ homeSectorName, job }) =>
    `Shares a narrow apartment in ${homeSectorName} and commutes downtown for ${job.toLowerCase()} shifts.`,
  ({ hobby, homeSectorName }) =>
    `Spends quiet afternoons near ${homeSectorName} reading notes and practicing ${hobby.toLowerCase()}.`,
  ({ birthplace, homeSectorName, job }) =>
    `Settled in ${homeSectorName} after leaving ${birthplace}; takes pride in tidy ${job.toLowerCase()} work.`,
  ({ job, hobby }) =>
    `Balances steady ${job.toLowerCase()} deadlines with a modest collection of ${hobby.toLowerCase()} gear.`,
  ({ homeSectorName, hobby }) =>
    `Regularly stops by local cafés in ${homeSectorName} before heading home for ${hobby.toLowerCase()}.`,
  ({ birthplace, hobby }) =>
    `Soft-spoken Fuyuki resident from ${birthplace} with a habit of sketching notes on ${hobby.toLowerCase()}.`,
  ({ job, homeSectorName }) =>
    `Works long weekdays as a ${job.toLowerCase()} and knows every shortcut through ${homeSectorName}.`,
  ({ birthplace, homeSectorName, hobby }) =>
    `Came to ${homeSectorName} from ${birthplace} years ago and still spends rainy nights on ${hobby.toLowerCase()}.`,
];

export function generatePlayerCoverProfile(
  options: GeneratePlayerCoverProfileOptions = {},
): CivilianProfile {
  const rng = options.rng ?? Math.random;
  const used = new Set<string>(options.usedNames ?? []);

  const fullName = pickUniqueFullName(used, rng);
  const age = 19 + Math.floor(rng() * (56 - 19 + 1));
  const birthplace = pickOne(BIRTHPLACES, rng);
  const job = pickOne(NON_SHOPKEEPER_JOBS, rng);
  const hobby = pickOne(HOBBIES, rng);
  const homeSectorId = 1 + Math.floor(rng() * 9);
  const homeSectorName = SECTOR_NAMES[homeSectorId] ?? "Fuyuki Ward";

  const bio = pickOne(BRIEF_BIO_TEMPLATES, rng)({
    birthplace,
    job,
    hobby,
    homeSectorName,
  });
  const routineSummary = `Commutes from ${homeSectorName}, keeps daytime hours as a ${job}, and spends free evenings on ${hobby.toLowerCase()}.`;

  return {
    fullName,
    age,
    birthplace,
    job,
    hobby,
    homeSectorId,
    homeSectorName,
    isShopkeeper: false,
    bio,
    routineSummary,
    ...(options.appearanceId !== undefined ? { appearanceId: options.appearanceId } : {}),
  };
}
