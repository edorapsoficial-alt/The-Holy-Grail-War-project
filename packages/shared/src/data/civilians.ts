export interface CivilianAppearance {
  id: string;
  label: string;
  coatColor: number;
  trimColor: number;
  hairColor: number;
  skinColor: number;
  hatStyle: "none" | "cap" | "beret";
}

/**
 * Shared civilian sprite pool used identically by NPC civilians and disguised Masters
 * so a walking Master is visually indistinguishable from city residents.
 */
export const CIVILIAN_APPEARANCES: ReadonlyArray<CivilianAppearance> = [
  {
    id: "civ_01",
    label: "Navy Trench",
    coatColor: 0x334155,
    trimColor: 0x94a3b8,
    hairColor: 0x1e1b18,
    skinColor: 0xf1d2b6,
    hatStyle: "none",
  },
  {
    id: "civ_02",
    label: "Charcoal Suit",
    coatColor: 0x3f3f46,
    trimColor: 0xd4d4d8,
    hairColor: 0x2c221e,
    skinColor: 0xeec8a8,
    hatStyle: "none",
  },
  {
    id: "civ_03",
    label: "Olive Parka",
    coatColor: 0x3f6212,
    trimColor: 0xa3e635,
    hairColor: 0x5b3a29,
    skinColor: 0xf5d6bc,
    hatStyle: "cap",
  },
  {
    id: "civ_04",
    label: "Burgundy Coat",
    coatColor: 0x7f1d1d,
    trimColor: 0xfca5a5,
    hairColor: 0x18181b,
    skinColor: 0xf2d0b4,
    hatStyle: "beret",
  },
  {
    id: "civ_05",
    label: "Camel Blazer",
    coatColor: 0x92400e,
    trimColor: 0xfcd34d,
    hairColor: 0x451a03,
    skinColor: 0xeec7a5,
    hatStyle: "none",
  },
  {
    id: "civ_06",
    label: "Slate Hoodie",
    coatColor: 0x475569,
    trimColor: 0x38bdf8,
    hairColor: 0x292524,
    skinColor: 0xf4d7bd,
    hatStyle: "cap",
  },
  {
    id: "civ_07",
    label: "Teal Raincoat",
    coatColor: 0x115e59,
    trimColor: 0x5eead4,
    hairColor: 0x3b2f2f,
    skinColor: 0xf1cfb3,
    hatStyle: "none",
  },
  {
    id: "civ_08",
    label: "Plum Cardigan",
    coatColor: 0x581c87,
    trimColor: 0xd8b4fe,
    hairColor: 0x1c1917,
    skinColor: 0xf5d7be,
    hatStyle: "beret",
  },
  {
    id: "civ_09",
    label: "Steel Windbreaker",
    coatColor: 0x1e3a8a,
    trimColor: 0x93c5fd,
    hairColor: 0x4a3525,
    skinColor: 0xeac2a0,
    hatStyle: "cap",
  },
  {
    id: "civ_10",
    label: "Warm Espresso",
    coatColor: 0x573b26,
    trimColor: 0xd6b588,
    hairColor: 0x171717,
    skinColor: 0xf2cfb2,
    hatStyle: "none",
  },
  {
    id: "civ_11",
    label: "Pine Vest",
    coatColor: 0x14532d,
    trimColor: 0x86efac,
    hairColor: 0x6b4423,
    skinColor: 0xf3d4b8,
    hatStyle: "none",
  },
  {
    id: "civ_12",
    label: "Ash Overcoat",
    coatColor: 0x52525b,
    trimColor: 0xe4e4e7,
    hairColor: 0x36281e,
    skinColor: 0xf0cbb0,
    hatStyle: "beret",
  },
];

export function getCivilianAppearance(appearanceId: string): CivilianAppearance {
  return (
    CIVILIAN_APPEARANCES.find((a) => a.id === appearanceId) ?? CIVILIAN_APPEARANCES[0]
  );
}

export function pickRandomCivilianAppearanceId(rand = Math.random()): string {
  const index = Math.floor(Math.max(0, Math.min(0.999999, rand)) * CIVILIAN_APPEARANCES.length);
  return CIVILIAN_APPEARANCES[index].id;
}

const GIVEN_NAMES: ReadonlyArray<string> = [
  "Haruto", "Aoi", "Ren", "Hina", "Yuto", "Sakura", "Sota", "Mei", "Riku", "Yuna",
  "Kaito", "Koharu", "Asahi", "Mio", "Minato", "Akari", "Hinata", "Tsumugi", "Itsuki", "Yui",
  "Haruki", "Riko", "Hayato", "Ema", "Takumi", "honoka", "Daiki", "Sora", "Kenta", "Natsuki",
  "Tsubasa", "Ayaka", "Yusuke", "Misaki", "Naoki", "Kana", "Shota", "Haruka", "Keisuke", "Chihiro",
  "Arthur", "Claire", "Julian", "Elena", "Marcus", "Hannah", "Lucas", "Nora", "Daniel", "Sophie",
  "Kazuma", "kaede", "Ryota", "Nanami", "Taiga", "Shiori", "Koki", "nozomi", "Shohei", "Fumiko",
  "Masato", "Kyoko", "Tatsuya", "Yoko", "Shinji", "Rina", "Koji", "Tomoko", "Kenji", "Satomi",
  "Taro", "Erika", "Daisuke", "Maki", "Naoto", "Yukiko", "Hiroki", "Asami", "Yuji", "Mayumi",
];

const SURNAMES: ReadonlyArray<string> = [
  "Sato", "Suzuki", "Takahashi", "Tanaka", "Watanabe", "Ito", "Yamamoto", "Nakamura", "Kobayashi", "Kato",
  "Yoshida", "Yamada", "Sasaki", "Yamaguchi", "Matsumoto", "Inoue", "Kimura", "Hayashi", "Shimizu", "Yamazaki",
  "Ikeda", "Hashimoto", "Abe", "Ishikawa", "Ogawa", "Maeda", "Fujita", "Okada", "Goto", "Hasegawa",
  "Murakami", "Kondo", "Ishii", "Saito", "Sakamoto", "Endo", "Aoki", "Fujii", "Nishimura", "Fukuda",
  "Ota", "Miura", "Fujiwara", "Okamoto", "Matsuda", "Nakagawa", "Nakano", "Harada", "Ono", "Tamura",
  "Takeuchi", "Kaneko", "Wada", "Nakajima", "Morita", "Ueda", "Sugiyama", "Chiba", "Iwasaki", "Kojima",
  "Vance", "Mercer", "Whitmore", "kurosawa", "Hoshino", "Tsukamoto", "Kawai", "Shibata", "Morimoto", "Sugimoto",
  "Ando", "Hirano", "Kudo", "Naito", "Mori", "Matsui", "Takagi", "Noguchi", "Kurihara", "Takeda",
];

/**
 * 160 unique Fuyuki citizen full names shared across districts so obituaries print realistic names.
 */
export const CITIZEN_NAMES: ReadonlyArray<string> = Array.from({ length: 160 }, (_, i) => {
  const rawFirst = GIVEN_NAMES[i % GIVEN_NAMES.length];
  const rawLast = SURNAMES[(i * 7 + Math.floor(i / GIVEN_NAMES.length)) % SURNAMES.length];
  const first = rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1);
  const last = rawLast.charAt(0).toUpperCase() + rawLast.slice(1);
  return `${first} ${last}`;
});

export function getCitizenNameByIndex(index: number): string {
  const norm = ((Math.floor(index) % CITIZEN_NAMES.length) + CITIZEN_NAMES.length) % CITIZEN_NAMES.length;
  return CITIZEN_NAMES[norm];
}
